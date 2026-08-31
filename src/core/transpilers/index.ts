import type { EconomyProfile, FrameworkTarget, Item } from '../../types/economy'

export interface TranspileContext {
  profile: EconomyProfile
  items: Item[]
  kitPrices: { rifle: number; ammoBox: number; vest: number; pistol: number }
  exportDate: string
}

export interface TranspiledFile {
  filename: string
  language: 'lua' | 'json'
  content: string
}

const HEADER = (ctx: TranspileContext, framework: string): string => `-- =========================================================================
-- ARQUIVO GERADO AUTOMATICAMENTE POR: FEE-OS (FiveM Economic Engine & Simulation OS)
-- DATA DE EXPORTAÇÃO: ${ctx.exportDate}
-- PERFIL: ${ctx.profile.name} | FRAMEWORK: ${framework}
-- =========================================================================

`

export function transpile(ctx: TranspileContext, target: FrameworkTarget): TranspiledFile[] {
  switch (target) {
    case 'QBCORE':
      return [qbcoreItems(ctx), qbcoreConfig(ctx)]
    case 'QBOX':
      return [qboxItems(ctx), qboxConfig(ctx)]
    case 'VRP_CREATIVE':
      return [vrpConfig(ctx), vrpSalarios(ctx)]
    case 'ESX_LEGACY':
      return [esxItems(ctx), esxConfig(ctx)]
  }
}

const luaBool = (b: boolean): string => (b ? 'true' : 'false')

/** Escapes a string for safe inclusion inside quoted Lua literals. */
const luaStr = (s: string): string =>
  s.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/"/g, '\\"').replace(/\r?\n/g, '\\n').replace(/\t/g, '\\t')

function qbcoreItems(ctx: TranspileContext): TranspiledFile {
  const body = ctx.items
    .map(
      (i) => `QBShared.Items['${luaStr(i.spawnName)}'] = {
    name = '${luaStr(i.spawnName)}',
    label = '${luaStr(i.label)}',
    weight = ${Math.round(i.weightKg * 1000)},
    type = 'item',
    image = '${luaStr(i.spawnName)}.png',
    unique = ${luaBool(i.category === 'WEAPON')},
    useable = ${luaBool(i.category === 'CONSUMABLE' || i.category === 'MEDICAL')},
    shouldClose = true,
    combinable = nil,
    description = '${luaStr(i.label)} - Preço Sugerido: $${i.basePrice.toFixed(2)}'
}`,
    )
    .join('\n\n')
  return {
    filename: 'qb-core/shared/items.lua',
    language: 'lua',
    content:
      HEADER(ctx, 'QBCore') +
      `QBShared = QBShared or {}\nQBShared.Items = QBShared.Items or {}\n\n` +
      body +
      '\n',
  }
}

function qbcoreConfig(ctx: TranspileContext): TranspiledFile {
  const p = ctx.profile
  return {
    filename: 'fee-os/config.lua',
    language: 'lua',
    content:
      HEADER(ctx, 'QBCore / Qbox') +
      `Config = Config or {}

Config.MacroEconomy = {
    DailyTaxes = {
        PropertyTax = ${p.dailyFixedTax.toFixed(2)},
        VehicleImpoundFee = ${p.detranImpoundFee.toFixed(2)},
        HospitalReviveCost = ${p.hospitalBill.toFixed(2)}
    },
    CombatMatrix = {
        AmmoBoxCost = ${ctx.kitPrices.ammoBox.toFixed(2)},
        RifleBaseCost = ${ctx.kitPrices.rifle.toFixed(2)},
        VestCost = ${ctx.kitPrices.vest.toFixed(2)}
    },
    Wages = {
        BaseHourlyLegal = ${p.baseHourlyWageLegal.toFixed(2)},
        IllegalGrossHourly = ${p.illegalGrossHourly.toFixed(2)},
        WashTaxPercentage = ${p.washTaxPercentage.toFixed(2)}
    }
}
`,
  }
}

function qboxItems(ctx: TranspileContext): TranspiledFile {
  const body = ctx.items
    .map(
      (i) => `    ['${luaStr(i.spawnName)}'] = {
        label = '${luaStr(i.label)}',
        weight = ${Math.round(i.weightKg * 1000)},
        type = 'item',
        image = '${luaStr(i.spawnName)}.png',
        unique = ${luaBool(i.category === 'WEAPON')},
        useable = ${luaBool(i.category === 'CONSUMABLE' || i.category === 'MEDICAL')},
        description = '${luaStr(i.label)} - Preço Sugerido: $${i.basePrice.toFixed(2)}'
    },`,
    )
    .join('\n')
  return {
    filename: 'ox_inventory/data/items.lua',
    language: 'lua',
    content:
      HEADER(ctx, 'Qbox (ox_inventory)') +
      `return {\n` +
      body +
      `\n}\n`,
  }
}

function qboxConfig(ctx: TranspileContext): TranspiledFile {
  return qbcoreConfig(ctx)
}

function vrpConfig(ctx: TranspileContext): TranspiledFile {
  const p = ctx.profile
  const weapons = ctx.items.filter((i) => i.category === 'WEAPON' || i.category === 'AMMO' || i.category === 'PROTECTION')
  const values = weapons
    .map(
      (i) =>
        `    ["${i.category === 'PROTECTION' ? 'colete' : luaStr(i.spawnName)}"] = ${i.basePrice.toFixed(2)},`,
    )
    .join('\n')
  return {
    filename: 'fee-os/economia.lua',
    language: 'lua',
    content:
      HEADER(ctx, 'vRP 1.5 / Creative Network v5.0') +
      `local Config = {}

Config.Economia = {
    ["salario_base"] = ${p.baseHourlyWageLegal.toFixed(2)},
    ["ilegal_bruto"] = ${p.illegalGrossHourly.toFixed(2)},
    ["taxa_lavagem"] = ${p.washTaxPercentage.toFixed(2)},
    ["patio_detran"] = ${p.detranImpoundFee.toFixed(2)},
    ["hospital_custo"] = ${p.hospitalBill.toFixed(2)}
}

Config.ValoresArmamento = {
${values}
}

return Config
`,
  }
}

function vrpSalarios(ctx: TranspileContext): TranspiledFile {
  const p = ctx.profile
  return {
    filename: 'fee-os/salarios.lua',
    language: 'lua',
    content:
      HEADER(ctx, 'vRP 1.5 / Creative Network v5.0') +
      `local Salarios = {}

Salarios.Lista = {
    ["policia"] = ${p.baseHourlyWageLegal.toFixed(2)},
    ["medico"] = ${(p.baseHourlyWageLegal * 1.2).toFixed(2)},
    ["mecanico"] = ${(p.baseHourlyWageLegal * 0.9).toFixed(2)},
    ["civil"] = ${(p.baseHourlyWageLegal * 0.8).toFixed(2)},
    ["ilegal"] = ${p.illegalGrossHourly.toFixed(2)}
}

return Salarios
`,
  }
}

function esxItems(ctx: TranspileContext): TranspiledFile {
  const items = ctx.items.map((i) => ({
    name: i.spawnName,
    label: i.label,
    weight: Math.round(i.weightKg * 1000),
    rare: i.category === 'LUXURY',
    can_remove: true,
    price: Math.round(i.basePrice),
  }))
  return {
    filename: 'esx_extended/shared/items.lua',
    language: 'lua',
    content:
      HEADER(ctx, 'ESX Legacy') +
      `Items = {\n` +
      items.map((i) => `    ['${luaStr(i.name)}'] = { label = '${luaStr(i.label)}', weight = ${i.weight}, rare = ${luaBool(i.rare)}, can_remove = true, price = ${i.price} },`).join('\n') +
      '\n}\n',
  }
}

function esxConfig(ctx: TranspileContext): TranspiledFile {
  const p = ctx.profile
  return {
    filename: 'fee-os/config.json',
    language: 'json',
    content: JSON.stringify(
      {
        _generator: 'FEE-OS (FiveM Economic Engine & Simulation OS)',
        exportDate: ctx.exportDate,
        profile: p.name,
        framework: 'ESX Legacy',
        macroEconomy: {
          dailyTaxes: {
            propertyTax: p.dailyFixedTax,
            vehicleImpoundFee: p.detranImpoundFee,
            hospitalReviveCost: p.hospitalBill,
          },
          combatMatrix: {
            ammoBoxCost: ctx.kitPrices.ammoBox,
            rifleBaseCost: ctx.kitPrices.rifle,
            vestCost: ctx.kitPrices.vest,
          },
          wages: {
            baseHourlyLegal: p.baseHourlyWageLegal,
            illegalGrossHourly: p.illegalGrossHourly,
            washTaxPercentage: p.washTaxPercentage,
          },
        },
      },
      null,
      2,
    ) + '\n',
  }
}
