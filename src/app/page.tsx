import { useMemo } from 'react'
import { useEconomyStore } from '@/stores/useEconomyStore'
import { useItemStore } from '@/stores/useItemStore'
import { OFFICIAL_PRESETS } from '@/core/presets'
import { sinkFaucetRatio, sfrZone, netHourlyWage, type SfrZone } from '@/core/math/economics'
import { resolveKitPrices, rifleTimeIndex, rtiZone, fightCost, RTI_ZONE_LABELS } from '@/core/math/combat'
import { formatCurrency, formatNumber } from '@/lib/utils'

const ZONE_COLORS: Record<SfrZone, string> = {
  HYPERINFLATION: 'bg-red-500/20 text-red-400 border-red-500/40',
  INFLATION_RISK: 'bg-amber-500/20 text-amber-400 border-amber-500/40',
  HEALTHY: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40',
  RECESSION_RISK: 'bg-amber-500/20 text-amber-400 border-amber-500/40',
  RECESSION: 'bg-red-500/20 text-red-400 border-red-500/40',
}

const ZONE_LABELS: Record<SfrZone, string> = {
  HYPERINFLATION: 'RISCO DE HIPERINFLAÇÃO',
  INFLATION_RISK: 'TENDÊNCIA INFLACIONÁRIA',
  HEALTHY: 'EQUILÍBRIO SAUDÁVEL',
  RECESSION_RISK: 'TENDÊNCIA RECESSIVA',
  RECESSION: 'RECESSÃO / ASFIXIA',
}

function Kpi({ label, value, hint, tone }: { label: string; value: string; hint?: string; tone?: 'good' | 'warn' | 'bad' }) {
  const color = tone === 'good' ? 'text-emerald-400' : tone === 'warn' ? 'text-amber-400' : tone === 'bad' ? 'text-red-400' : 'text-gray-100'
  return (
    <div className="fee-card p-4">
      <p className="text-xs text-gray-500">{label}</p>
      <p className={`mt-1 text-2xl font-semibold ${color}`}>{value}</p>
      {hint && <p className="mt-1 text-xs text-gray-500">{hint}</p>}
    </div>
  )
}

export default function DashboardPage() {
  const { profile, selectedPresetId, loadPreset, setProfile } = useEconomyStore()
  const { items, recipes, loadPreset: loadItemPreset } = useItemStore()

  const metrics = useMemo(() => {
    const dailyFaucets =
      profile.activePlayers *
      (profile.hoursPerDay *
        ((1 - profile.pctIllegalWorkers / 100) * profile.baseHourlyWageLegal +
          (profile.pctIllegalWorkers / 100) * profile.illegalGrossHourly * (1 - profile.washTaxPercentage / 100)))
    const dailySinks =
      profile.activePlayers *
      (profile.dailyFixedTax + profile.hoursPerDay * profile.hourlyActiveSink + profile.shootoutsPerDayPerCap * 9000)
    const sfr = sinkFaucetRatio(dailySinks, dailyFaucets)
    const kit = resolveKitPrices(items)
    const wage = netHourlyWage(profile)
    const rti = rifleTimeIndex(kit, wage)
    const perFight = fightCost(kit.ammoBox, kit.vest, 750, 0.35, profile.hospitalBill, kit.rifle, profile.deathLootLossPct)
    const burn = profile.activePlayers * profile.shootoutsPerDayPerCap * perFight
    return {
      dailyFaucets,
      dailySinks,
      sfr,
      zone: sfrZone(sfr),
      kit,
      rti,
      rtiZone: rtiZone(rti),
      burn,
      deltaM: dailyFaucets - dailySinks,
      treasury: profile.activePlayers * profile.avgDailyPoliceFines,
      recipeCount: recipes.length,
    }
  }, [profile, items, recipes])

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold">Painel Executivo</h2>
          <p className="text-sm text-gray-500">{profile.name} — {profile.description}</p>
        </div>
        <select
          className="fee-input w-64"
          value={selectedPresetId}
          onChange={(e) => {
            loadPreset(e.target.value)
            loadItemPreset(e.target.value)
            setProfile({})
          }}
        >
          {OFFICIAL_PRESETS.map((p) => (
            <option key={p.profile.id} value={p.profile.id}>
              {p.profile.name}
            </option>
          ))}
        </select>
      </header>

      <div className={`fee-card border p-5 ${ZONE_COLORS[metrics.zone]}`}>
        <p className="text-xs uppercase tracking-wide opacity-80">Diagnóstico Econômico — Semáforo</p>
        <p className="mt-1 text-lg font-bold">{ZONE_LABELS[metrics.zone]}</p>
        <p className="text-sm opacity-80">SFR = {formatNumber(metrics.sfr, 3)} · alvo saudável entre 0.95 e 1.05</p>
      </div>

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-6">
        <Kpi label="Massa Monetária Projetada" value={formatCurrency(metrics.dailyFaucets * 30)} hint="30 dias de faucets" />
        <Kpi
          label="Inflação Acumulada (30d)"
          value={`${formatNumber((metrics.dailyFaucets - metrics.dailySinks > 0 ? ((metrics.dailyFaucets - metrics.dailySinks) / Math.max(1, metrics.dailySinks)) * 100 : 0), 1)}%`}
          tone={metrics.deltaM > 0 ? 'bad' : 'good'}
        />
        <Kpi
          label="RTI (horas p/ fuzil)"
          value={`${formatNumber(metrics.rti, 1)} h`}
          hint={RTI_ZONE_LABELS[metrics.rtiZone]}
          tone={metrics.rti < 1 ? 'bad' : metrics.rti < 3 ? 'warn' : 'good'}
        />
        <Kpi label="Queima Bélica Diária" value={formatCurrency(metrics.burn)} tone="warn" />
        <Kpi
          label="Balanço Líquido Diário (ΔM)"
          value={formatCurrency(metrics.deltaM)}
          tone={metrics.deltaM > 0 ? 'bad' : 'good'}
        />
        <Kpi label="Tesouro Municipal" value={formatCurrency(metrics.treasury)} hint="multas diárias recolhidas" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="fee-card p-4">
          <h3 className="mb-3 font-medium">Fluxos Diários</h3>
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between"><dt className="text-gray-500">Faucets (geração)</dt><dd className="text-emerald-400">{formatCurrency(metrics.dailyFaucets)}</dd></div>
            <div className="flex justify-between"><dt className="text-gray-500">Sinks (destruição)</dt><dd className="text-red-400">{formatCurrency(metrics.dailySinks)}</dd></div>
            <div className="flex justify-between"><dt className="text-gray-500">Kit de combate (fuzil+2×munição+colete)</dt><dd>{formatCurrency(metrics.kit.rifle + 2 * metrics.kit.ammoBox + metrics.kit.vest)}</dd></div>
            <div className="flex justify-between"><dt className="text-gray-500">Custo médio por tiroteio</dt><dd>{formatCurrency(perFightApprox(metrics, profile))}</dd></div>
            <div className="flex justify-between"><dt className="text-gray-500">Receitas cadastradas</dt><dd>{metrics.recipeCount}</dd></div>
          </dl>
        </div>
        <div className="fee-card p-4">
          <h3 className="mb-3 font-medium">Parâmetros Ativos</h3>
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between"><dt className="text-gray-500">Jogadores ativos</dt><dd>{profile.activePlayers}</dd></div>
            <div className="flex justify-between"><dt className="text-gray-500">Horas/dia média</dt><dd>{profile.hoursPerDay} h</dd></div>
            <div className="flex justify-between"><dt className="text-gray-500">% trabalhadores ilegais</dt><dd>{profile.pctIllegalWorkers}%</dd></div>
            <div className="flex justify-between"><dt className="text-gray-500">Salário legal/hora</dt><dd>{formatCurrency(profile.baseHourlyWageLegal)}</dd></div>
            <div className="flex justify-between"><dt className="text-gray-500">Ilegal bruto/hora</dt><dd>{formatCurrency(profile.illegalGrossHourly)}</dd></div>
            <div className="flex justify-between"><dt className="text-gray-500">Framework alvo</dt><dd>{profile.targetFramework}</dd></div>
          </dl>
        </div>
      </div>
    </div>
  )
}

function perFightApprox(
  m: { kit: { ammoBox: number; vest: number; rifle: number } },
  profile: ReturnType<typeof useEconomyStore.getState>['profile'],
): number {
  return fightCost(m.kit.ammoBox, m.kit.vest, 750, 0.35, profile.hospitalBill, m.kit.rifle, profile.deathLootLossPct)
}
