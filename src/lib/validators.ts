import { z } from 'zod'

export const itemCategorySchema = z.enum([
  'RAW_MATERIAL',
  'INTERMEDIATE',
  'WEAPON',
  'AMMO',
  'PROTECTION',
  'MEDICAL',
  'VEHICLE_PART',
  'NARCOTIC',
  'LUXURY',
  'CONSUMABLE',
])

export const frameworkTargetSchema = z.enum(['QBCORE', 'QBOX', 'VRP_CREATIVE', 'ESX_LEGACY'])

export const itemSchema = z.object({
  id: z.string().min(1),
  spawnName: z.string().regex(/^[a-z0-9_]+$/i, 'spawnName deve conter apenas letras, números e underscore'),
  label: z.string().min(1).max(80),
  category: itemCategorySchema,
  weightKg: z.number().min(0).max(1000),
  basePrice: z.number().min(0),
  blackMarketPrice: z.number().min(0).nullable().optional(),
  isDecayable: z.boolean(),
  decayRatePerDay: z.number().min(0).max(100),
  illegalItem: z.boolean(),
  gatherHours: z.number().min(0).optional(),
})

export const recipeInputSchema = z.object({
  itemId: z.string().min(1),
  quantity: z.number().int().min(1),
})

export const recipeSchema = z
  .object({
    id: z.string().min(1),
    outputItemId: z.string().min(1),
    outputQuantity: z.number().int().min(1),
    craftingTimeSec: z.number().int().min(1).max(86400),
    benchType: z.string().min(1),
    laborCost: z.number().min(0),
    workbenchFee: z.number().min(0).optional(),
    successRatePct: z.number().min(1).max(100),
    inputs: z.array(recipeInputSchema).min(1),
  })
  .refine((r) => !r.inputs.some((i) => i.itemId === r.outputItemId), {
    message: 'Receita não pode ter o próprio produto como insumo (ciclo direto)',
  })

export const economyProfileSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(80),
  description: z.string().optional(),
  targetFramework: frameworkTargetSchema,
  activePlayers: z.number().int().min(1).max(4096),
  hoursPerDay: z.number().min(0.5).max(24),
  pctIllegalWorkers: z.number().min(0).max(100),
  baseHourlyWageLegal: z.number().min(0),
  illegalGrossHourly: z.number().min(0),
  washTaxPercentage: z.number().min(0).max(100),
  dailyFixedTax: z.number().min(0),
  hourlyActiveSink: z.number().min(0),
  detranImpoundFee: z.number().min(0),
  detranFreqWeekly: z.number().min(0).max(7),
  avgDailyPoliceFines: z.number().min(0),
  hospitalBill: z.number().min(0),
  shootoutsPerDayPerCap: z.number().min(0).max(24),
  deathLootLossPct: z.number().min(0).max(100),
  factionMemberSize: z.number().int().min(1).max(200),
})

export type ItemInput = z.infer<typeof itemSchema>
export type RecipeInputData = z.infer<typeof recipeSchema>
export type EconomyProfileInput = z.infer<typeof economyProfileSchema>
