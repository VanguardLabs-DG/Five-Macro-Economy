
import type { EconomyProfile } from '../../types/economy'

/**
 * Sink-to-Faucet Ratio: sustainability of the money supply.
 * < 0.85 hyperinflation risk; 0.95..1.05 healthy; > 1.15 recession.
 */
export function sinkFaucetRatio(sinks: number, faucets: number): number {
  if (faucets <= 0) return Number.POSITIVE_INFINITY
  return sinks / faucets
}

export type SfrZone = 'HYPERINFLATION' | 'INFLATION_RISK' | 'HEALTHY' | 'RECESSION_RISK' | 'RECESSION'

export function sfrZone(sfr: number): SfrZone {
  if (sfr < 0.85) return 'HYPERINFLATION'
  if (sfr < 0.95) return 'INFLATION_RISK'
  if (sfr <= 1.05) return 'HEALTHY'
  if (sfr <= 1.15) return 'RECESSION_RISK'
  return 'RECESSION'
}

/** Net money supply delta: faucets - sinks - treasury delta. */
export function moneySupplyDelta(faucets: number, sinks: number, treasuryDelta: number): number {
  return faucets - sinks - treasuryDelta
}

/** Quantity equation M * V = P * Y solved for P. */
export function priceLevel(moneySupply: number, velocity: number, realOutput: number): number {
  if (realOutput <= 0) return Number.POSITIVE_INFINITY
  return (moneySupply * velocity) / realOutput
}

/** Consumer Price Index vs a base price level (base = 100). */
export function cpi(currentPriceLevel: number, basePriceLevel: number): number {
  if (basePriceLevel <= 0) return 100
  return (currentPriceLevel / basePriceLevel) * 100
}

/**
 * Gini coefficient from a list of wealths (0 = perfect equality, 1 = maximal inequality).
 */
export function giniCoefficient(wealths: number[]): number {
  const n = wealths.length
  if (n === 0) return 0
  const sorted = [...wealths].sort((a, b) => a - b)
  const total = sorted.reduce((s, w) => s + w, 0)
  if (total <= 0) return 0
  let cum = 0
  for (let i = 0; i < n; i++) cum += (i + 1) * sorted[i]!
  return (2 * cum) / (n * total) - (n + 1) / n
}

/** Lorenz curve points (cumulative population share vs wealth share). */
export function lorenzCurve(wealths: number[], points = 20): { p: number; l: number }[] {
  const sorted = [...wealths].sort((a, b) => a - b)
  const total = sorted.reduce((s, w) => s + w, 0)
  const out: { p: number; l: number }[] = [{ p: 0, l: 0 }]
  for (let k = 1; k <= points; k++) {
    const idx = Math.floor((k / points) * sorted.length)
    const cum = sorted.slice(0, idx).reduce((s, w) => s + w, 0)
    out.push({ p: k / points, l: total > 0 ? cum / total : 0 })
  }
  return out
}

/** Net hourly wage mixing legal and illegal sectors with laundering tax. */
export function netHourlyWage(profile: EconomyProfile): number {
  const pctLegal = 1 - profile.pctIllegalWorkers / 100
  const pctIllegal = profile.pctIllegalWorkers / 100
  return (
    pctLegal * profile.baseHourlyWageLegal +
    pctIllegal * profile.illegalGrossHourly * (1 - profile.washTaxPercentage / 100)
  )
}

/** Expected illegal profit after seizure risk (criminal VaR building block). */
export function expectedIllegalProfit(
  grossRevenue: number,
  seizureProb: number,
  washTax: number,
  fine: number,
  equipmentLoss: number,
  bail: number,
): number {
  const clean = grossRevenue * (1 - washTax)
  return (1 - seizureProb) * clean - seizureProb * (fine + equipmentLoss + bail)
}

export interface TreasuryFlows {
  fines: number
  impoundFees: number
  hospitalBills: number
  policeWages: number
}

export function treasuryDelta(flows: TreasuryFlows): number {
  return flows.fines + flows.impoundFees + flows.hospitalBills - flows.policeWages
}
