import type { EconomyProfile } from '../../types/economy'

export type AgentArchetype = 'CASUAL' | 'GRINDER' | 'SOLDIER' | 'BARON' | 'POLICE'

export interface Agent {
  id: number
  archetype: AgentArchetype
  wealth: number
  dirtyMoney: number
  hoursPerDay: number
  shootoutProb: number
  isIllegal: boolean
}

/** Seeded PRNG (mulberry32) for reproducible Monte Carlo runs. */
export function makeRng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Box-Muller gaussian noise. */
export function gaussian(rng: () => number, mu = 0, sigma = 1): number {
  const u1 = Math.max(rng(), 1e-12)
  const u2 = rng()
  return mu + sigma * Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2)
}

const ARCHETYPE_WEIGHTS: [AgentArchetype, number][] = [
  ['CASUAL', 0.4],
  ['GRINDER', 0.2],
  ['SOLDIER', 0.25],
  ['BARON', 0.05],
  ['POLICE', 0.1],
]

function archetypeHours(a: AgentArchetype): number {
  switch (a) {
    case 'CASUAL':
      return 2
    case 'GRINDER':
      return 7
    case 'SOLDIER':
      return 5
    case 'BARON':
      return 4
    case 'POLICE':
      return 4
  }
}

function archetypeShootoutProb(a: AgentArchetype): number {
  switch (a) {
    case 'CASUAL':
      return 0.02
    case 'GRINDER':
      return 0.05
    case 'SOLDIER':
      return 2.5 // per-day expected confrontations (1..4)
    case 'BARON':
      return 0.3
    case 'POLICE':
      return 0.4
  }
}

function archetypeIsIllegal(a: AgentArchetype): boolean {
  return a === 'SOLDIER' || a === 'BARON'
}

/** Instantiates the heterogeneous agent population. */
export function createPopulation(agentCount: number, profile: EconomyProfile, rng: () => number): Agent[] {
  const agents: Agent[] = []
  for (let i = 0; i < agentCount; i++) {
    const roll = rng()
    let acc = 0
    let archetype: AgentArchetype = 'CASUAL'
    for (const [a, w] of ARCHETYPE_WEIGHTS) {
      acc += w
      if (roll < acc) {
        archetype = a
        break
      }
    }
    const isIllegal = archetypeIsIllegal(archetype)
    const baseWage = isIllegal ? profile.illegalGrossHourly : profile.baseHourlyWageLegal
    // initial wealth ~ 10 days of net earnings
    agents.push({
      id: i,
      archetype,
      wealth: baseWage * archetypeHours(archetype) * 10 * (0.5 + rng()),
      dirtyMoney: isIllegal ? baseWage * 2 * rng() : 0,
      hoursPerDay: archetypeHours(archetype) * (0.8 + rng() * 0.4),
      shootoutProb: archetypeShootoutProb(archetype),
      isIllegal,
    })
  }
  return agents
}
