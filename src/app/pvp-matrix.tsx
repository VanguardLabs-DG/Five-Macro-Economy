import { useMemo } from 'react'
import ReactECharts from 'echarts-for-react'
import { useEconomyStore } from '@/stores/useEconomyStore'
import { useItemStore } from '@/stores/useItemStore'
import { netHourlyWage } from '@/core/math/economics'
import { resolveKitPrices, rifleTimeIndex, rtiZone, fightCost, RTI_ZONE_LABELS } from '@/core/math/combat'
import { formatCurrency, formatNumber } from '@/lib/utils'

const RANGES = [
  { label: 'RTI < 1h — Alerta Vermelho (TDM)', min: 0, max: 1, color: '#ef4444' },
  { label: '1h–3h — PvP Competitivo', min: 1, max: 3, color: '#f97316' },
  { label: '3h–7h — Equilíbrio Ideal RP/PvP', min: 3, max: 7, color: '#10b981' },
  { label: '≥ 7h — Hardcore RP', min: 7, max: 12, color: '#3b82f6' },
]

export default function PvpMatrixPage() {
  const { profile, setProfile } = useEconomyStore()
  const { items } = useItemStore()

  const data = useMemo(() => {
    const kit = resolveKitPrices(items)
    const wage = netHourlyWage(profile)
    const rti = rifleTimeIndex(kit, wage)
    const perFight = fightCost(kit.ammoBox, kit.vest, 750, 0.35, profile.hospitalBill, kit.rifle, profile.deathLootLossPct)
    const warCostPerFaction = perFight * profile.factionMemberSize * 2
    return { kit, wage, rti, zone: rtiZone(rti), perFight, warCostPerFaction }
  }, [items, profile])

  const radarOption = useMemo(
    () => ({
      backgroundColor: 'transparent',
      tooltip: {},
      radar: {
        indicator: [
          { name: 'Tempo p/ Fuzil (h)', max: 12 },
          { name: 'Renda líq./h (k$)', max: 15 },
          { name: 'Custo tiroteio (k$)', max: 60 },
          { name: 'Custo guerra facção (M$)', max: 3 },
          { name: 'Tiroteios/dia', max: 6 },
        ],
        axisName: { color: '#8b95a9' },
        splitLine: { lineStyle: { color: '#1e2736' } },
        splitArea: { areaStyle: { color: ['#0d1320', '#101827'] } },
      },
      series: [
        {
          type: 'radar',
          data: [
            {
              value: [
                Math.min(12, data.rti),
                data.wage / 1000,
                data.perFight / 1000,
                data.warCostPerFaction / 1e6,
                profile.shootoutsPerDayPerCap,
              ],
              areaStyle: { opacity: 0.25 },
              itemStyle: { color: '#3b82f6' },
            },
          ],
        },
      ],
    }),
    [data, profile.shootoutsPerDayPerCap],
  )

  const rtiGauge = data.rti

  return (
    <div className="space-y-5">
      <h2 className="text-xl font-semibold">Monitor Bélico & Risco de TDM</h2>

      <div className={`fee-card border p-5 ${data.rti < 1 ? 'border-red-500/40 bg-red-500/10' : data.rti < 3 ? 'border-amber-500/40 bg-amber-500/10' : 'border-emerald-500/40 bg-emerald-500/10'}`}>
        <p className="text-xs uppercase tracking-wide text-gray-400">Rifle Time Index</p>
        <p className="mt-1 text-3xl font-bold">{formatNumber(rtiGauge, 2)} h</p>
        <p className="text-sm text-gray-300">{RTI_ZONE_LABELS[data.zone]}</p>
        <p className="mt-1 text-xs text-gray-500">
          Kit completo: fuzil {formatCurrency(data.kit.rifle)} + 2× munição {formatCurrency(data.kit.ammoBox)} + colete {formatCurrency(data.kit.vest)} ÷ renda líquida {formatCurrency(data.wage)}/h
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="fee-card p-4">
          <h3 className="mb-3 font-medium">Faixas de Segurança</h3>
          <div className="space-y-2">
            {RANGES.map((r) => {
              const inside = rtiGauge >= r.min && rtiGauge < r.max
              return (
                <div key={r.label} className={`flex items-center gap-3 rounded-lg border p-2 text-sm ${inside ? 'border-current' : 'border-[#1e2736]'}`} style={inside ? { color: r.color } : undefined}>
                  <span className="h-3 w-3 rounded-full" style={{ background: r.color }} />
                  <span className={inside ? 'font-semibold' : 'text-gray-500'}>{r.label}</span>
                  {inside && <span className="ml-auto text-xs">← ATUAL</span>}
                </div>
              )
            })}
          </div>
          <div className="mt-4 space-y-3">
            <label className="block text-xs text-gray-500">
              Tiroteios por dia per capita: <b className="text-gray-300">{profile.shootoutsPerDayPerCap}</b>
              <input
                type="range"
                min={0}
                max={6}
                step={0.1}
                value={profile.shootoutsPerDayPerCap}
                onChange={(e) => setProfile({ shootoutsPerDayPerCap: Number(e.target.value) })}
                className="mt-1 w-full"
              />
            </label>
            <label className="block text-xs text-gray-500">
              Perda de loot na morte: <b className="text-gray-300">{profile.deathLootLossPct}%</b>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={profile.deathLootLossPct}
                onChange={(e) => setProfile({ deathLootLossPct: Number(e.target.value) })}
                className="mt-1 w-full"
              />
            </label>
          </div>
        </div>

        <div className="fee-card p-4">
          <h3 className="mb-3 font-medium">Radar Bélico</h3>
          <ReactECharts option={radarOption} style={{ height: 340 }} />
        </div>
      </div>

      <div className="fee-card p-4">
        <h3 className="mb-3 font-medium">Decomposição do Custo de um Confronto</h3>
        <div className="grid grid-cols-2 gap-3 text-sm md:grid-cols-5">
          {[
            ['Munição (1.5×)', 1.5 * data.kit.ammoBox],
            ['Colete', data.kit.vest],
            ['Medkits (2×)', 1500],
            ['Hospital (P=0.35)', 0.35 * profile.hospitalBill],
            ['Perda de arma (P morte×loot)', 0.35 * data.kit.rifle * (profile.deathLootLossPct / 100)],
          ].map(([label, value]) => (
            <div key={label as string} className="rounded-lg border border-[#1e2736] bg-[#0d1320] p-3">
              <p className="text-xs text-gray-500">{label}</p>
              <p className="mt-1 font-semibold">{formatCurrency(value as number)}</p>
            </div>
          ))}
        </div>
        <p className="mt-3 text-sm">
          Custo total per capita: <b>{formatCurrency(data.perFight)}</b> · Guerra de facção (15v15, ida e volta):{' '}
          <b>{formatCurrency(data.warCostPerFaction)}</b>
        </p>
      </div>
    </div>
  )
}
