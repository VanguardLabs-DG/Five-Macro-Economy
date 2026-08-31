import { describe, expect, it } from 'vitest'
import {
  sinkFaucetRatio,
  sfrZone,
  moneySupplyDelta,
  giniCoefficient,
  netHourlyWage,
  expectedIllegalProfit,
  lorenzCurve,
} from '../../src/core/math/economics'
import { rifleTimeIndex, rtiZone, fightCost, resolveKitPrices } from '../../src/core/math/combat'
import { resolveCost, suggestedMargin } from '../../src/core/math/crafting'
import { OFFICIAL_PRESETS } from '../../src/core/presets'
import type { Item } from '../../src/types/economy'

describe('economics', () => {
  it('SFR: sinks/faucets e zonas corretas', () => {
    expect(sinkFaucetRatio(90, 100)).toBeCloseTo(0.9)
    expect(sfrZone(0.8)).toBe('HYPERINFLATION')
    expect(sfrZone(0.9)).toBe('INFLATION_RISK')
    expect(sfrZone(1.0)).toBe('HEALTHY')
    expect(sfrZone(1.1)).toBe('RECESSION_RISK')
    expect(sfrZone(1.2)).toBe('RECESSION')
  })

  it('ΔM = faucets - sinks - tesouro', () => {
    expect(moneySupplyDelta(1000, 400, 100)).toBe(500)
  })

  it('Gini: igualdade perfeita e concentração', () => {
    expect(giniCoefficient([100, 100, 100, 100])).toBeCloseTo(0)
    expect(giniCoefficient([0, 0, 0, 400])).toBeCloseTo(0.75)
  })

  it('Curva de Lorenz normalizada entre 0 e 1', () => {
    const lc = lorenzCurve([10, 20, 30, 40])
    expect(lc[0]).toEqual({ p: 0, l: 0 })
    expect(lc[lc.length - 1]).toEqual({ p: 1, l: 1 })
  })

  it('Renda líquida pondera legal × ilegal com taxa de lavagem', () => {
    const profile = OFFICIAL_PRESETS[1]!.profile
    const expected =
      0.7 * profile.baseHourlyWageLegal +
      0.3 * profile.illegalGrossHourly * (1 - profile.washTaxPercentage / 100)
    expect(netHourlyWage(profile)).toBeCloseTo(expected)
  })

  it('VaR criminal penaliza apreensão', () => {
    const profit = expectedIllegalProfit(1000, 0.2, 0.3, 500, 200, 300)
    expect(profit).toBeCloseTo(0.8 * 700 - 0.2 * 1000)
  })
})

describe('combat / RTI', () => {
  const kit = { rifle: 1000, ammoBox: 500, vest: 500 }

  it('RTI = custo do kit / renda líquida', () => {
    expect(rifleTimeIndex(kit, 1000)).toBeCloseTo(2.5)
    expect(rifleTimeIndex(kit, 0)).toBe(Number.POSITIVE_INFINITY)
    expect(rtiZone(0.5)).toBe('RED_ALERT_TDM')
    expect(rtiZone(2)).toBe('COMPETITIVE_PVP')
    expect(rtiZone(5)).toBe('BALANCED_RP')
    expect(rtiZone(10)).toBe('HARDCORE_RP')
  })

  it('Custo por confronto inclui hospital e perda de loot', () => {
    const cost = fightCost(100, 200, 50, 0.5, 1000, 800, 50)
    expect(cost).toBeCloseTo(150 + 200 + 100 + 0.5 * (1000 + 400))
  })

  it('resolveKitPrices localiza fuzil/munição/colete nos presets', () => {
    const kit2 = resolveKitPrices(OFFICIAL_PRESETS[0]!.items)
    expect(kit2.rifle).toBe(145000)
    expect(kit2.ammoBox).toBe(8500)
    expect(kit2.vest).toBe(22000)
  })
})

describe('crafting recursivo', () => {
  const items: Item[] = [
    { id: 'raw', spawnName: 'raw', label: 'Raw', category: 'RAW_MATERIAL', weightKg: 1, basePrice: 0, isDecayable: false, decayRatePerDay: 0, illegalItem: false, gatherHours: 0.5 },
    { id: 'mid', spawnName: 'mid', label: 'Mid', category: 'INTERMEDIATE', weightKg: 1, basePrice: 0, isDecayable: false, decayRatePerDay: 0, illegalItem: false },
    { id: 'fin', spawnName: 'fin', label: 'Fin', category: 'WEAPON', weightKg: 1, basePrice: 5000, isDecayable: false, decayRatePerDay: 0, illegalItem: false },
  ]
  const ctx = {
    items,
    recipes: [
      { id: 'r1', outputItemId: 'mid', outputQuantity: 1, craftingTimeSec: 60, benchType: 'smelter', laborCost: 600, successRatePct: 100, inputs: [{ itemId: 'raw', quantity: 2 }] },
      { id: 'r2', outputItemId: 'fin', outputQuantity: 1, craftingTimeSec: 60, benchType: 'armory', laborCost: 0, workbenchFee: 100, successRatePct: 100, inputs: [{ itemId: 'mid', quantity: 2 }] },
    ],
    baseHourlyWage: 1000,
    workbenchFee: 0,
  }

  it('matéria-prima = tempo de coleta × salário', () => {
    expect(resolveCost('raw', ctx).unitCost).toBe(500)
  })

  it('custo composto soma insumos + mão de obra + taxa', () => {
    const mid = resolveCost('mid', ctx)
    expect(mid.unitCost).toBe(2 * 500 + 600 * 1) // labor cost × minutes? laborCost * (sec/60) = 600 * 1
    const fin = resolveCost('fin', ctx)
    expect(fin.unitCost).toBeCloseTo(2 * mid.unitCost + 100)
  })

  it('margem sugerida e detecção de ciclo', () => {
    expect(suggestedMargin(100, 150)).toBeCloseTo(0.5)
    const cyclic = { ...ctx, recipes: [{ ...ctx.recipes[1]!, inputs: [{ itemId: 'fin', quantity: 1 }] }] }
    expect(resolveCost('fin', cyclic).error).toBe('cycle detected')
  })
})
