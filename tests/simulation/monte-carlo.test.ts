import { describe, expect, it } from 'vitest'
import { runSimulation } from '../../src/core/simulation/engine'
import { makeRng } from '../../src/core/simulation/agents'
import { OFFICIAL_PRESETS } from '../../src/core/presets'

describe('simulação Monte Carlo', () => {
  it('reprodutível com a mesma semente', async () => {
    const params = { profile: OFFICIAL_PRESETS[1]!.profile, days: 30, agentCount: 200, seed: 7 }
    const a = await runSimulation(params)
    const b = await runSimulation(params)
    expect(a.finalMoneySupply).toBeCloseTo(b.finalMoneySupply)
    expect(a.giniCoefficient).toBeCloseTo(b.giniCoefficient)
  })

  it('converge sem massa negativa e Gini em [0,1]', async () => {
    const result = await runSimulation(
      { profile: OFFICIAL_PRESETS[0]!.profile, days: 60, agentCount: 300, seed: 99 },
      { replications: 2 },
    )
    expect(result.snapshots).toHaveLength(60)
    expect(result.giniCoefficient).toBeGreaterThanOrEqual(0)
    expect(result.giniCoefficient).toBeLessThanOrEqual(1)
    for (const s of result.snapshots) {
      expect(s.totalMoneySupply).toBeGreaterThanOrEqual(0)
      expect(s.dailyFaucets).toBeGreaterThanOrEqual(0)
    }
  })

  it('RNG determinístico e bem distribuído', () => {
    const rng = makeRng(123)
    const vals = Array.from({ length: 1000 }, () => rng())
    const mean = vals.reduce((s, v) => s + v, 0) / 1000
    expect(mean).toBeGreaterThan(0.45)
    expect(mean).toBeLessThan(0.55)
    const rng2 = makeRng(123)
    for (let i = 0; i < 1000; i++) expect(rng2()).toBe(vals[i])
  })
})
