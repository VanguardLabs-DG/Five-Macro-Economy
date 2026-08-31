import { useState } from 'react'
import ReactECharts from 'echarts-for-react'
import { useEconomyStore } from '@/stores/useEconomyStore'
import { useSimulationStore } from '@/stores/useSimulationStore'
import { formatCurrency, formatNumber } from '@/lib/utils'

export default function AgentSimPage() {
  const { profile } = useEconomyStore()
  const { running, progress, result, error, run, cancel } = useSimulationStore()
  const [days, setDays] = useState(90)
  const [agentCount, setAgentCount] = useState(500)
  const [seed, setSeed] = useState(42)

  const darkAxis = {
    axisLine: { lineStyle: { color: '#2a3550' } },
    axisLabel: { color: '#8b95a9' },
    splitLine: { lineStyle: { color: '#161e2e' } },
  }

  return (
    <div className="space-y-5">
      <h2 className="text-xl font-semibold">Simulador Estocástico Monte Carlo (ABM)</h2>

      <div className="fee-card flex flex-wrap items-end gap-4 p-4">
        <label className="text-xs text-gray-500">
          Dias simulados (30–365)
          <input type="number" className="fee-input mt-1 w-28" min={30} max={365} value={days} onChange={(e) => setDays(Math.min(365, Math.max(30, Number(e.target.value))))} />
        </label>
        <label className="text-xs text-gray-500">
          Agentes (100–5000)
          <input type="number" className="fee-input mt-1 w-28" min={100} max={5000} step={100} value={agentCount} onChange={(e) => setAgentCount(Math.min(5000, Math.max(100, Number(e.target.value))))} />
        </label>
        <label className="text-xs text-gray-500">
          Semente
          <input type="number" className="fee-input mt-1 w-28" value={seed} onChange={(e) => setSeed(Number(e.target.value))} />
        </label>
        <button
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium hover:bg-blue-500 disabled:opacity-50"
          disabled={running}
          onClick={() => run({ profile, days, agentCount, seed })}
        >
          {running ? `Executando... ${(progress * 100).toFixed(0)}%` : 'Executar Simulação'}
        </button>
        {running && (
          <button className="rounded-lg border border-[#1e2736] px-4 py-2 text-sm hover:bg-white/5" onClick={cancel}>
            Cancelar
          </button>
        )}
        {running && (
          <div className="h-2 w-48 overflow-hidden rounded-full bg-[#1e2736]">
            <div className="h-full bg-blue-500 transition-all" style={{ width: `${progress * 100}%` }} />
          </div>
        )}
      </div>

      {error && <p className="text-sm text-red-400">Erro: {error}</p>}

      {result && (
        <>
          <div className="fee-card p-4">
            <p className="text-xs uppercase text-gray-500">Diagnóstico</p>
            <p className="mt-1 text-lg font-semibold text-gray-100">{result.statusDiagnostic}</p>
            <div className="mt-3 grid grid-cols-2 gap-3 text-sm md:grid-cols-4">
              <div><p className="text-xs text-gray-500">Massa final</p><p className="font-semibold">{formatCurrency(result.finalMoneySupply)}</p></div>
              <div><p className="text-xs text-gray-500">Tesouro final</p><p className="font-semibold">{formatCurrency(result.finalTreasury)}</p></div>
              <div><p className="text-xs text-gray-500">CPI acumulado</p><p className="font-semibold">{formatNumber(result.accumulatedCpi, 1)}</p></div>
              <div><p className="text-xs text-gray-500">Gini</p><p className="font-semibold">{formatNumber(result.giniCoefficient, 3)}</p></div>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="fee-card p-4">
              <h3 className="mb-3 font-medium">Curva de Massa Monetária</h3>
              <ReactECharts
                style={{ height: 300 }}
                option={{
                  backgroundColor: 'transparent',
                  tooltip: { trigger: 'axis' },
                  grid: { left: 90, right: 30, top: 30, bottom: 40 },
                  xAxis: { type: 'category', data: result.snapshots.map((s) => s.dayIndex), ...darkAxis },
                  yAxis: { type: 'value', ...darkAxis, axisLabel: { ...darkAxis.axisLabel, formatter: (v: number) => `${(v / 1e6).toFixed(1)}M` } },
                  dataZoom: [{ type: 'inside' }],
                  series: [{ type: 'line', data: result.snapshots.map((s) => s.totalMoneySupply), smooth: true, showSymbol: false, lineStyle: { color: '#3b82f6' }, areaStyle: { opacity: 0.12 } }],
                }}
              />
            </div>
            <div className="fee-card p-4">
              <h3 className="mb-3 font-medium">Curva de Lorenz (desigualdade)</h3>
              <ReactECharts
                style={{ height: 300 }}
                option={{
                  backgroundColor: 'transparent',
                  tooltip: { trigger: 'axis' },
                  grid: { left: 60, right: 30, top: 30, bottom: 40 },
                  xAxis: { type: 'value', max: 1, name: 'pop. acumulada', ...darkAxis },
                  yAxis: { type: 'value', max: 1, name: 'riqueza acum.', ...darkAxis },
                  series: [
                    { type: 'line', data: result.lorenzCurve.map((p) => [p.p, p.l]), showSymbol: false, lineStyle: { color: '#e879f9' }, areaStyle: { opacity: 0.15 } },
                    { type: 'line', data: [[0, 0], [1, 1]], showSymbol: false, lineStyle: { color: '#374151', type: 'dashed' } },
                  ],
                }}
              />
            </div>
          </div>

          <div className="fee-card p-4">
            <h3 className="mb-3 font-medium">Queima Bélica Diária</h3>
            <ReactECharts
              style={{ height: 260 }}
              option={{
                backgroundColor: 'transparent',
                tooltip: { trigger: 'axis' },
                grid: { left: 90, right: 30, top: 30, bottom: 40 },
                xAxis: { type: 'category', data: result.snapshots.map((s) => s.dayIndex), ...darkAxis },
                yAxis: { type: 'value', ...darkAxis },
                series: [{ type: 'bar', data: result.snapshots.map((s) => s.dailyCombatBurn), itemStyle: { color: '#f97316' } }],
              }}
            />
          </div>
        </>
      )}

      {!result && !running && (
        <p className="fee-card py-16 text-center text-sm text-gray-500">
          Configure os parâmetros e execute a simulação — 5 arquétipos de agentes (Civil, Grinder, Soldado, Barão, Policial)
          interagem por ticks diários com eventos estocásticos (operações policiais, guerras de facção, choques de mercado).
        </p>
      )}
    </div>
  )
}
