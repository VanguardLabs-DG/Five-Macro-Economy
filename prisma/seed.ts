import { PrismaClient } from '@prisma/client'
import { OFFICIAL_PRESETS } from '../src/core/presets'

const prisma = new PrismaClient()

async function main(): Promise<void> {
  for (const preset of OFFICIAL_PRESETS) {
    const p = preset.profile
    const profile = await prisma.economyProfile.upsert({
      where: { id: p.id },
      update: {},
      create: {
        id: p.id,
        name: p.name,
        description: p.description,
        targetFramework: p.targetFramework,
        activePlayers: p.activePlayers,
        hoursPerDay: p.hoursPerDay,
        pctIllegalWorkers: p.pctIllegalWorkers,
        baseHourlyWageLegal: p.baseHourlyWageLegal,
        illegalGrossHourly: p.illegalGrossHourly,
        washTaxPercentage: p.washTaxPercentage,
        dailyFixedTax: p.dailyFixedTax,
        hourlyActiveSink: p.hourlyActiveSink,
        detranImpoundFee: p.detranImpoundFee,
        detranFreqWeekly: p.detranFreqWeekly,
        avgDailyPoliceFines: p.avgDailyPoliceFines,
        hospitalBill: p.hospitalBill,
        shootoutsPerDayPerCap: p.shootoutsPerDayPerCap,
        deathLootLossPct: p.deathLootLossPct,
        factionMemberSize: p.factionMemberSize,
      },
    })

    for (const item of preset.items) {
      await prisma.item.upsert({
        where: { profileId_spawnName: { profileId: profile.id, spawnName: item.spawnName } },
        update: {},
        create: {
          profileId: profile.id,
          spawnName: item.spawnName,
          label: item.label,
          category: item.category,
          weightKg: item.weightKg,
          basePrice: item.basePrice,
          isDecayable: item.isDecayable,
          decayRatePerDay: item.decayRatePerDay,
          illegalItem: item.illegalItem,
        },
      })
    }

    const dbItems = await prisma.item.findMany({ where: { profileId: profile.id } })
    const dbIdBySpawn = new Map(dbItems.map((i) => [i.spawnName, i.id]))
    // preset recipes reference preset item ids ("it-steel"); map them to db ids via spawnName
    const idBySpawn = new Map(preset.items.map((i) => [i.id, dbIdBySpawn.get(i.spawnName) ?? '']))

    for (const recipe of preset.recipes) {
      const exists = await prisma.recipe.findFirst({
        where: { profileId: profile.id, outputItemId: idBySpawn.get(recipe.outputItemId) ?? '' },
      })
      if (exists) continue
      await prisma.recipe.create({
        data: {
          profileId: profile.id,
          outputItemId: idBySpawn.get(recipe.outputItemId) ?? '',
          outputQuantity: recipe.outputQuantity,
          craftingTimeSec: recipe.craftingTimeSec,
          benchType: recipe.benchType,
          laborCost: recipe.laborCost,
          workbenchFee: recipe.workbenchFee ?? 0,
          successRatePct: recipe.successRatePct,
          inputs: {
            create: recipe.inputs.map((i) => ({
              itemId: idBySpawn.get(i.itemId) ?? '',
              quantity: i.quantity,
            })),
          },
        },
      })
    }
  }
  console.log('Seed concluído: 4 presets oficiais (Hardcore, Equilibrado, PvP, Hiperinflação).')
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(() => void prisma.$disconnect())
