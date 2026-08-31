import { useMemo } from 'react'
import ReactECharts from 'echarts-for-react'
import { useEconomyStore } from '@/stores/useEconomyStore'
import { useSimulationStore } from '@/stores/useSimulationStore'
import { priceLevel, cpi } from '@/core/math/economics'

export default function MacroPage() {
  const { profile, setProfile } = useEconomyStore()
  const { result } = useSimulationStore()

  const series = useMemo(() => {
    const snaps = result?.snapshots ?? []
    const days = snaps.map((s) => s.dayIndex)
    return {
      days,
      supply: snaps.map((s) => s.totalMoneySupply),
      treasury: snaps.map((s) => s.treasuryBalance),
      faucets: snaps.map((s) => s.dailyFaucets),
      sinks: snaps.map((s) => s.dailySinks),
      burn: snaps.map((s) => s.dailyCombatBurn),
      cpi: snaps.map((s, i) => {
        const base = snaps[0]?.avgPurchasingPwr ?? 1
        return cpi(s.avgPurchasingPwr, base) * (i === 0 ? 1 : 1)
      }),
    }
  }, [result])

  const hasData = series.days.length > 0

  const velocity = 2.5
  const realOutput = profile.activePlayers * profile.hoursPerDay * 10

  const darkAxis = {
    axisLine: { lineStyle: { color: '#2a3550' } },
    axisLabel: { color: '#8b95a9' },
    splitLine: { lineStyle: { color: '#161e2e' } },
  }

  return (
    <div className="space-y-5">
      <h2 className="text-xl font-semibold">Simulador Macroeconômico & Ralos (Sinks)</h2>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="fee-card p-4">
          <h3 className="mb-3 font-medium">Calibração Macroeconômica</h3>
          <div className="grid grid-cols-2 gap-3">
            {(
              [
                ['Jogadores ativos', 'activePlayers', 1, 2000, 1],
                ['Horas jogadas/dia', 'hoursPerDay', 0.5, 16, 0.5],
                ['% ilegais', 'pctIllegalWorkers', 0, 100, 1],
                ['Salário legal/h', 'baseHourlyWageLegal', 0, 50000, 100],
                ['Ilegal bruto/h', 'illegalGrossHourly', 0, 100000, 100],
                ['Taxa de lavagem %', 'washTaxPercentage', 0, 100, 1],
                ['Imposto fixo diário', 'dailyFixedTax', 0, 50000, 100],
                ['Sink por hora ativa', 'hourlyActiveSink', 0, 20000, 100],
                ['Multa do Detran', 'detranImpoundFee', 0, 50000, 100],
                ['Conta hospitalar', 'hospitalBill', 0, 30000, 100],
                ['Tiroteios/dia/cap', 'shootoutsPerDayPerCap', 0, 6, 0.1],
                ['Perda de loot na morte %', 'deathLootLossPct', 0, 100, 5],
              ] as const
            ).map(([label, key, min, max, step]) => (
              <label key={key} className="text-xs text-gray-500">
                {label}
                <input
                  type="number"
                  className="fee-input mt-1"
                  min={min}
                  max={max}
                  step={step}
                  value={profile[key] as number}
                  onChange={(e) => setProfile({ [key]: Number(e.target.value) } as never)}
                />
              </label>
            ))}
          </div>
          <div className="mt-3 rounded-lg border border-[#1e2736] bg-[#0d1320] p-3 text-xs text-gray-400">
            M·V = P·Y → nível de preços atual: <b className="text-gray-200">
              {priceLevel(profile.activePlayers * profile.baseHourlyWageLegal * 30, velocity, realOutput).toFixed(1)}
            </b>
          </div>
        </div>

        <div className="fee-card p-4">
          <h3 className="mb-3 font-medium">Massa Monetária & Tesouro (executar simulação em Monte Carlo)</h3>
          {hasData ? (
            <ReactECharts
              style={{ height: 340 }}
              option={{
                backgroundColor: 'transparent',
                tooltip: { trigger: 'axis' },
                legend: { textStyle: { color: '#8b95a9' } },
                grid: { left: 80, right: 30, top: 40, bottom: 30 },
                xAxis: { type: 'category', data: series.days, name: 'dia', ...darkAxis },
                yAxis: { type: 'value', ...darkAxis, axisLabel: { ...darkAxis.axisLabel, formatter: (v: number) => `${(v / 1e6).toFixed(1)}M` } },
                series: [
                  { name: 'Massa Monetária', type: 'line', data: series.supply, smooth: true, showSymbol: false, lineStyle: { color: '#3b82f6' } },
                  { name: 'Tesouro', type: 'line', data: series.treasury, smooth: true, showSymbol: false, lineStyle: { color: '#eab308' } },
                ],
              }}
            />
          ) : (
            <p className="py-24 text-center text-sm text-gray-500">
              Execute uma simulação em <b>Simulador Monte Carlo</b> para gerar as curvas temporais.
            </p>
          )}
        </div>
      </div>

      {hasData && (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="fee-card p-4">
            <h3 className="mb-3 font-medium">Faucets × Sinks × Queima Bélica (diário)</h3>
            <ReactECharts
              style={{ height: 300 }}
              option={{
                backgroundColor: 'transparent',
                tooltip: { trigger: 'axis' },
                legend: { textStyle: { color: '#8b95a9' } },
                grid: { left: 80, right: 30, top: 40, bottom: 30 },
                xAxis: { type: 'category', data: series.days, ...darkAxis },
                yAxis: { type: 'value', ...darkAxis, axisLabel: { ...darkAxis.axisLabel, formatter: (v: number) => `${(v / 1e6).toFixed(1)}M` } },
                series: [
                  { name: 'Faucets', type: 'line', data: series.faucets, smooth: true, showSymbol: false, areaStyle: { opacity: 0.15 }, lineStyle: { color: '#10b981' } },
                  { name: 'Sinks', type: 'line', data: series.sinks, smooth: true, showSymbol: false, areaStyle: { opacity: 0.15 }, lineStyle: { color: '#ef4444' } },
                  { name: 'Queima Bélica', type: 'bar', data: series.burn, itemStyle: { color: '#f97316' } },
                ],
              }}
            />
          </div>
          <div className="fee-card p-4">
            <h3 className="mb-3 font-medium">Índice de Preços ao Consumidor (CPI, base 100)</h3>
            <ReactECharts
              style={{ height: 300 }}
              option={{
                backgroundColor: 'transparent',
                tooltip: { trigger: 'axis' },
                grid: { left: 60, right: 30, top: 30, bottom: 30 },
                xAxis: { type: 'category', data: series.days, ...darkAxis },
                yAxis: { type: 'value', ...darkAxis },
                series: [
                  { name: 'CPI', type: 'line', data: series.cpi, smooth: true, showSymbol: false, lineStyle: { color: '#e879f9' } },
                ],
              }}
            />
          </div>
        </div>
      )}
    </div>
  )
}
