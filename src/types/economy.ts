export type ItemCategory =
  | 'RAW_MATERIAL'
  | 'INTERMEDIATE'
  | 'WEAPON'
  | 'AMMO'
  | 'PROTECTION'
  | 'MEDICAL'
  | 'VEHICLE_PART'
  | 'NARCOTIC'
  | 'LUXURY'
  | 'CONSUMABLE'

export type FrameworkTarget = 'QBCORE' | 'QBOX' | 'VRP_CREATIVE' | 'ESX_LEGACY'

export interface Item {
  id: string
  spawnName: string
  label: string
  category: ItemCategory
  weightKg: number
  basePrice: number
  blackMarketPrice?: number | null
  isDecayable: boolean
  decayRatePerDay: number
  illegalItem: boolean
  /** hours to gather one unit for raw materials without a recipe */
  gatherHours?: number
}

export interface RecipeInputRef {
  itemId: string
  quantity: number
}

export interface Recipe {
  id: string
  outputItemId: string
  outputQuantity: number
  craftingTimeSec: number
  benchType: 'workbench' | 'armory' | 'lab' | 'smelter' | string
  laborCost: number
  workbenchFee?: number
  successRatePct: number
  inputs: RecipeInputRef[]
}

export interface EconomyProfile {
  id: string
  name: string
  description?: string
  targetFramework: FrameworkTarget

  activePlayers: number
  hoursPerDay: number
  pctIllegalWorkers: number

  baseHourlyWageLegal: number
  illegalGrossHourly: number
  washTaxPercentage: number

  dailyFixedTax: number
  hourlyActiveSink: number
  detranImpoundFee: number
  detranFreqWeekly: number
  avgDailyPoliceFines: number
  hospitalBill: number

  shootoutsPerDayPerCap: number
  deathLootLossPct: number
  factionMemberSize: number
}

export interface DailySnapshot {
  dayIndex: number
  totalMoneySupply: number
  treasuryBalance: number
  avgPurchasingPwr: number
  dailyFaucets: number
  dailySinks: number
  dailyCombatBurn: number
  gini?: number
}

export interface SimulationRunResult {
  daysSimulated: number
  agentCount: number
  finalMoneySupply: number
  finalTreasury: number
  accumulatedCpi: number
  giniCoefficient: number
  statusDiagnostic: string
  snapshots: DailySnapshot[]
  lorenzCurve: { p: number; l: number }[]
}

export interface SimParams {
  profile: EconomyProfile
  days: number
  agentCount: number
  seed: number
}
