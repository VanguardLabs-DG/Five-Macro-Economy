import type { EconomyProfile, Item } from '../../types/economy'

export interface CombatKitPrices {
  rifle: number
  ammoBox: number
  vest: number
}

export type RtiZone = 'RED_ALERT_TDM' | 'COMPETITIVE_PVP' | 'BALANCED_RP' | 'HARDCORE_RP'

/** Rifle Time Index: net farming hours needed for a full combat kit. */
export function rifleTimeIndex(kit: CombatKitPrices, netWage: number): number {
  if (netWage <= 0) return Number.POSITIVE_INFINITY
  return (kit.rifle + 2 * kit.ammoBox + kit.vest) / netWage
}

export function rtiZone(rti: number): RtiZone {
  if (rti < 1) return 'RED_ALERT_TDM'
  if (rti < 3) return 'COMPETITIVE_PVP'
  if (rti < 7) return 'BALANCED_RP'
  return 'HARDCORE_RP'
}

/** Average per-capita cost of one armed confrontation. */
export function fightCost(
  ammoPrice: number,
  vestPrice: number,
  medkitPrice: number,
  deathProb: number,
  hospitalBill: number,
  weaponLossValue: number,
  lootLossPct: number,
): number {
  return (
    1.5 * ammoPrice +
    vestPrice +
    2 * medkitPrice +
    deathProb * (hospitalBill + weaponLossValue * (lootLossPct / 100))
  )
}

/** Daily expected combat burn for the whole population. */
export function dailyCombatBurn(profile: EconomyProfile, perFightCost: number): number {
  return profile.activePlayers * profile.shootoutsPerDayPerCap * perFightCost
}

/** Locates kit items among the item catalog by spawn-name conventions. */
export function resolveKitPrices(items: Item[]): CombatKitPrices {
  const find = (pred: (i: Item) => boolean, fallback: number): number => {
    const hit = items.find(pred)
    return hit ? hit.basePrice : fallback
  }
  return {
    rifle: find((i) => i.category === 'WEAPON' && /rifle|carbine|ak|mk2/i.test(i.spawnName), 25000),
    ammoBox: find((i) => i.category === 'AMMO' && /rifle|carbine|ak/i.test(i.spawnName), 2500),
    vest: find((i) => i.category === 'PROTECTION' && /vest|colete/i.test(i.spawnName), 5000),
  }
}

export const RTI_ZONE_LABELS: Record<RtiZone, string> = {
  RED_ALERT_TDM: 'ALERTA VERMELHO — TDM/Caos PvP',
  COMPETITIVE_PVP: 'PvP Competitivo — Cidade de Ação',
  BALANCED_RP: 'Equilíbrio Ideal RP/PvP',
  HARDCORE_RP: 'Hardcore RP',
}
