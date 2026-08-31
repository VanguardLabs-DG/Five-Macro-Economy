import { useState } from 'react'
import { cn } from '@/lib/utils'
import DashboardPage from '@/app/page'
import ItemsPage from '@/app/items'
import MacroPage from '@/app/macro'
import PvpMatrixPage from '@/app/pvp-matrix'
import AgentSimPage from '@/app/agent-sim'
import ExportPage from '@/app/export'

const NAV = [
  { key: 'dashboard', label: 'Painel Executivo' },
  { key: 'items', label: 'Itens & Crafting' },
  { key: 'macro', label: 'Macroeconomia' },
  { key: 'pvp-matrix', label: 'Matriz Bélica' },
  { key: 'agent-sim', label: 'Simulador Monte Carlo' },
  { key: 'export', label: 'Exportar FiveM' },
] as const

type NavKey = (typeof NAV)[number]['key']

export default function App() {
  const [route, setRoute] = useState<NavKey>('dashboard')
  return (
    <div className="flex min-h-screen">
      <aside className="w-60 shrink-0 border-r border-[#1e2736] bg-[#0c111b] p-4">
        <h1 className="mb-1 text-lg font-bold tracking-tight">FEE-OS</h1>
        <p className="mb-6 text-xs text-gray-500">FiveM Economic Engine & Simulation OS</p>
        <nav className="space-y-1">
          {NAV.map((n) => (
            <button
              key={n.key}
              onClick={() => setRoute(n.key)}
              className={cn(
                'block w-full rounded-lg px-3 py-2 text-left text-sm transition-colors',
                route === n.key ? 'bg-blue-600/20 text-blue-400' : 'text-gray-400 hover:bg-white/5 hover:text-gray-200',
              )}
            >
              {n.label}
            </button>
          ))}
        </nav>
      </aside>
      <main className="flex-1 overflow-x-auto p-6">
        {route === 'dashboard' && <DashboardPage />}
        {route === 'items' && <ItemsPage />}
        {route === 'macro' && <MacroPage />}
        {route === 'pvp-matrix' && <PvpMatrixPage />}
        {route === 'agent-sim' && <AgentSimPage />}
        {route === 'export' && <ExportPage />}
      </main>
    </div>
  )
}
