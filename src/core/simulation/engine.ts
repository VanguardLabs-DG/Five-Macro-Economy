import type { DailySnapshot, SimulationRunResult, SimParams } from '../../types/economy'
import { giniCoefficient, lorenzCurve, sfrZone } from '../math/economics'
import { fightCost } from '../math/combat'
import { createPopulation, gaussian, makeRng } from './agents'
import { rollEvents, type EventOdds } from './events'

export interface EngineOptions {
  odds?: EventOdds
  /** number of independent Monte Carlo replications to average */
  replications?: number
  /** called after each simulated day (progress reporting) */
  onDayProgress?: (day: number, totalDays: number) => void
  /** cancellation probe checked between days */
  isCancelled?: () => boolean
}

export const DEFAULT_MEDKIT_PRICE = 750

function aggregateDaily(snapshots: DailySnapshot[][]): DailySnapshot[] {
  if (snapshots.length === 0) return []
  const days = snapshots[0]!.length
  const out: DailySnapshot[] = []
  for (let d = 0; d < days; d++) {
    let supply = 0
    let treasury = 0
    let purch = 0
    let faucets = 0
    let sinks = 0
    let burn = 0
    for (const run of snapshots) {
      const s = run[d]
      if (!s) continue
      supply += s.totalMoneySupply
      treasury += s.treasuryBalance
      purch += s.avgPurchasingPwr
      faucets += s.dailyFaucets
      sinks += s.dailySinks
      burn += s.dailyCombatBurn
    }
    const n = snapshots.length
    out.push({
      dayIndex: d + 1,
      totalMoneySupply: supply / n,
      treasuryBalance: treasury / n,
      avgPurchasingPwr: purch / n,
      dailyFaucets: faucets / n,
      dailySinks: sinks / n,
      dailyCombatBurn: burn / n,
    })
  }
  return out
}

/** Escapes and yields periodically; fully async so workers can cancel mid-run. */
async function runOnce(
  params: SimParams,
  rng: () => number,
  onDayProgress?: (day: number, totalDays: number) => void,
  isCancelled?: () => boolean,
): Promise<{ snapshots: DailySnapshot[]; finalWealths: number[]; cancelled: boolean }> {
  const { profile, days } = params
  const agents = createPopulation(params.agentCount, profile, rng)
  const snapshots: DailySnapshot[] = []

  const perFight = fightCost(
    2500, 5000, DEFAULT_MEDKIT_PRICE, 0.35,
    profile.hospitalBill, 25000, profile.deathLootLossPct,
  )

  let treasury = 0

    for (let day = 1; day <= days; day++) {
      if (isCancelled?.()) return { snapshots, finalWealths: [], cancelled: true }
    let faucets = 0
    let sinks = 0
    let combatBurn = 0
    let policeWages = 0
    let finesCollected = 0

    const events = rollEvents(day, rng)
    let eventFaucet = 0
    let eventSink = 0
    for (const ev of events) {
      eventFaucet += ev.faucetDelta
      eventSink += ev.sinkDelta
    }

    for (const agent of agents) {
      // Phase 1: faucet — earnings with gaussian noise
      const wage = agent.isIllegal
        ? profile.illegalGrossHourly * (1 - profile.washTaxPercentage / 100)
        : profile.baseHourlyWageLegal
      const gross = Math.max(0, agent.hoursPerDay * wage * (1 + gaussian(rng, 0, 0.15)))
      faucets += gross
      agent.wealth += gross

      // Phase 2: operational consumption — fixed + hourly sinks
      const fixed = profile.dailyFixedTax / 30
      const dynamic = agent.hoursPerDay * profile.hourlyActiveSink
      let spend = fixed + dynamic
      sinks += spend
      agent.wealth -= spend

      // Phase 3: combat occurrences
      let confrontations = 0
      let r = agent.shootoutProb
      while (r > 0) {
        if (rng() < Math.min(r, 1)) confrontations++
        r -= 1
      }
      if (confrontations > 0) {
        const cost = confrontations * perFight
        combatBurn += cost
        spend += cost
        sinks += cost
        agent.wealth -= cost
        // death roll per confrontation: hospital + possible weapon loss
        for (let c = 0; c < confrontations; c++) {
          if (rng() < 0.35) {
            const hospital = profile.hospitalBill
            const lootLoss = rng() < profile.deathLootLossPct / 100 ? 25000 : 0
            sinks += hospital + lootLoss
            agent.wealth -= hospital + lootLoss
          }
        }
      }

      // Phase 4: police enforcement — fines and impounds
      const illegalPressure = agent.isIllegal ? 3 : 0.3
      if (rng() < 0.05 * illegalPressure) {
        const fine = profile.avgDailyPoliceFines
        finesCollected += fine
        agent.wealth -= fine
        treasury += fine
        if (rng() < profile.detranFreqWeekly / 7) {
          treasury += profile.detranImpoundFee
          agent.wealth -= profile.detranImpoundFee
          sinks += profile.detranImpoundFee
        }
      }

      // keep agents solvent (poverty floor prevents runaway negatives)
      if (agent.wealth < 0) {
        sinks -= agent.wealth // social assistance faucet
        faucets += -agent.wealth
        agent.wealth = 0
      }
    }

    // police wages paid from treasury (sink from treasury, faucet to agents)
    const policeCount = agents.filter((a) => a.archetype === 'POLICE').length
    policeWages = policeCount * profile.baseHourlyWageLegal * profile.hoursPerDay
    treasury -= policeWages
    faucets += policeWages

    treasury += eventSink === 0 ? 0 : eventSink * 0.3

    const supply = agents.reduce((s, a) => s + a.wealth + a.dirtyMoney, 0)
    snapshots.push({
      dayIndex: day,
      totalMoneySupply: supply,
      treasuryBalance: treasury,
      avgPurchasingPwr: supply / agents.length,
      dailyFaucets: faucets + eventFaucet,
      dailySinks: sinks + eventSink,
      dailyCombatBurn: combatBurn,
    })
    onDayProgress?.(day, days)
    // yield to the event loop periodically so CANCEL messages can arrive
    if (day % 10 === 0) {
      await new Promise((resolve) => setTimeout(resolve, 0))
      if (isCancelled?.()) return { snapshots, finalWealths: [], cancelled: true }
    }
  }

  return { snapshots, finalWealths: agents.map((a) => a.wealth + a.dirtyMoney), cancelled: false }
}

/** Runs the full Monte Carlo simulation (possibly multiple replications). */
export async function runSimulation(params: SimParams, options: EngineOptions = {}): Promise<SimulationRunResult> {
  const replications = options.replications ?? 1
  const allSnapshots: DailySnapshot[][] = []
  const allWealths: number[][] = []

  for (let r = 0; r < replications; r++) {
    const rng = makeRng(params.seed + r * 7919)
    const res = await runOnce(params, rng)
    allSnapshots.push(res.snapshots)
    allWealths.push(res.finalWealths)
  }

  return summarize(params, allSnapshots, allWealths)
}

/**
 * Cancellable, progress-reporting variant: yields to the event loop between
 * day chunks so a worker can receive CANCEL messages and report real progress.
 */
export async function runSimulationAsync(params: SimParams, options: EngineOptions = {}): Promise<SimulationRunResult | null> {
  const replications = options.replications ?? 1
  const allSnapshots: DailySnapshot[][] = []
  const allWealths: number[][] = []

  for (let r = 0; r < replications; r++) {
    const rng = makeRng(params.seed + r * 7919)
    const res = await runOnce(params, rng, options.onDayProgress, options.isCancelled)
    if (res.cancelled || options.isCancelled?.()) return null
    allSnapshots.push(res.snapshots)
    allWealths.push(res.finalWealths)
  }

  return summarize(params, allSnapshots, allWealths)
}

function summarize(params: SimParams, allSnapshots: DailySnapshot[][], allWealths: number[][]): SimulationRunResult {
  const snapshots = aggregateDaily(allSnapshots)
  const wealths = allWealths.flat()
  const gini = giniCoefficient(wealths)
  const final = snapshots[snapshots.length - 1]
  const first = snapshots[0]
  const finalSupply = final?.totalMoneySupply ?? 0
  const startSupply = first?.totalMoneySupply ?? 1
  const inflation = startSupply > 0 ? (finalSupply / startSupply - 1) * 100 : 0
  const avgFaucets = snapshots.reduce((s, x) => s + x.dailyFaucets, 0) / Math.max(1, snapshots.length)
  const avgSinks = snapshots.reduce((s, x) => s + x.dailySinks, 0) / Math.max(1, snapshots.length)
  const sfr = avgFaucets > 0 ? avgSinks / avgFaucets : 0
  const zone = sfrZone(sfr)
  const diagnostic = `SFR ${sfr.toFixed(2)} — ${zone} | Inflação acumulada ${inflation.toFixed(1)}% | Gini ${gini.toFixed(3)}`

  return {
    daysSimulated: params.days,
    agentCount: params.agentCount,
    finalMoneySupply: finalSupply,
    finalTreasury: final?.treasuryBalance ?? 0,
    accumulatedCpi: 100 + inflation,
    giniCoefficient: gini,
    statusDiagnostic: diagnostic,
    snapshots,
    lorenzCurve: lorenzCurve(wealths),
  }
}
