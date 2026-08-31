import { useMemo, useState } from 'react'
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  flexRender,
  createColumnHelper,
  type SortingState,
} from '@tanstack/react-table'
import {
  ReactFlow,
  Background,
  Controls,
  type Node,
  type Edge,
  MarkerType,
} from '@xyflow/react'
import { useItemStore } from '@/stores/useItemStore'
import { useEconomyStore } from '@/stores/useEconomyStore'
import { resolveCost, suggestedMargin, flattenGraph } from '@/core/math/crafting'
import type { ItemCategory, Item } from '@/types/economy'
import { formatCurrency } from '@/lib/utils'

const CATEGORIES: ItemCategory[] = [
  'RAW_MATERIAL', 'INTERMEDIATE', 'WEAPON', 'AMMO', 'PROTECTION',
  'MEDICAL', 'VEHICLE_PART', 'NARCOTIC', 'LUXURY', 'CONSUMABLE',
]

const NODE_COLORS = {
  raw: '#10b981',
  intermediate: '#eab308',
  final: '#a855f7',
} as const

const columnHelper = createColumnHelper<Item>()

export default function ItemsPage() {
  const { items, recipes, addItem, removeItem } = useItemStore()
  const { profile } = useEconomyStore()
  const [sorting, setSorting] = useState<SortingState>([])
  const [filter, setFilter] = useState('')
  const [category, setCategory] = useState<ItemCategory | 'ALL'>('ALL')
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const filtered = useMemo(
    () =>
      items.filter(
        (i) =>
          (category === 'ALL' || i.category === category) &&
          (filter === '' ||
            i.label.toLowerCase().includes(filter.toLowerCase()) ||
            i.spawnName.toLowerCase().includes(filter.toLowerCase())),
      ),
    [items, filter, category],
  )

  const ctx = useMemo(
    () => ({ items, recipes, baseHourlyWage: profile.baseHourlyWageLegal, workbenchFee: 2000 }),
    [items, recipes, profile.baseHourlyWageLegal],
  )

  const columns = useMemo(
    () => [
      columnHelper.accessor('spawnName', { header: 'Spawn Name', cell: (c) => <code className="text-xs">{c.getValue()}</code> }),
      columnHelper.accessor('label', { header: 'Item' }),
      columnHelper.accessor('category', { header: 'Categoria' }),
      columnHelper.accessor('basePrice', {
        header: 'Preço Base',
        cell: (c) => formatCurrency(c.getValue()),
      }),
      columnHelper.display({
        id: 'cost',
        header: 'Custo de Produção',
        cell: (c) => {
          const b = resolveCost(c.row.original.id, ctx)
          return formatCurrency(b.unitCost)
        },
      }),
      columnHelper.display({
        id: 'margin',
        header: 'Margem Sugerida',
        cell: (c) => {
          const b = resolveCost(c.row.original.id, ctx)
          const m = suggestedMargin(b.unitCost, c.row.original.basePrice)
          const pct = Number.isFinite(m) ? (m * 100).toFixed(0) : '∞'
          const tone = Number.isFinite(m) && m < 0.1 ? 'text-red-400' : 'text-emerald-400'
          return <span className={tone}>{pct}%</span>
        },
      }),
      columnHelper.accessor('illegalItem', { header: 'Ilegal', cell: (c) => (c.getValue() ? 'Sim' : '—') }),
      columnHelper.display({
        id: 'actions',
        header: '',
        cell: (c) => (
          <button
            className="text-xs text-red-400 hover:underline"
            onClick={() => removeItem(c.row.original.id)}
          >
            excluir
          </button>
        ),
      }),
    ],
    [ctx, removeItem],
  )

  const table = useReactTable({
    data: filtered,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
  })

  const graph = useMemo(() => {
    if (!selectedId) return null
    const breakdown = resolveCost(selectedId, ctx)
    const { nodes, edges } = flattenGraph(breakdown, ctx)
    const flowNodes: Node[] = nodes.map((n, idx) => ({
      id: n.id,
      position: { x: (idx % 4) * 220, y: Math.floor(idx / 4) * 110 },
      style: { background: '#111722', border: `1px solid ${NODE_COLORS[n.kind]}`, borderRadius: 8, color: '#e5e7eb', fontSize: 12, padding: 8 },
      data: { label: n.label },
    }))
    const flowEdges: Edge[] = edges.map((e, i) => ({
      id: `e${i}`,
      source: e.source,
      target: e.target,
      animated: true,
      markerEnd: { type: MarkerType.ArrowClosed },
      style: { stroke: '#3b4a63' },
    }))
    return { flowNodes, flowEdges }
  }, [selectedId, ctx])

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">Gerenciador de Itens & Matriz de Insumos</h2>
        <div className="flex gap-2">
          <input
            className="fee-input w-56"
            placeholder="Buscar item..."
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
          <select className="fee-input w-48" value={category} onChange={(e) => setCategory(e.target.value as ItemCategory | 'ALL')}>
            <option value="ALL">Todas as categorias</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <button
            className="rounded-lg bg-blue-600 px-3 py-1.5 text-sm font-medium hover:bg-blue-500"
            onClick={() =>
              setSelectedId(
                addItem({
                  spawnName: `custom_item_${Math.floor(Math.random() * 1000)}`,
                  label: 'Novo Item',
                  category: 'CONSUMABLE',
                  weightKg: 0.5,
                  basePrice: 1000,
                  isDecayable: false,
                  decayRatePerDay: 0,
                  illegalItem: false,
                }),
              )
            }
          >
            + Novo Item
          </button>
        </div>
      </header>

      <div className="fee-card overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id} className="border-b border-[#1e2736] text-left text-xs text-gray-500">
                {hg.headers.map((h) => (
                  <th
                    key={h.id}
                    className="cursor-pointer px-3 py-2 select-none hover:text-gray-300"
                    onClick={h.column.getToggleSortingHandler()}
                  >
                    {flexRender(h.column.columnDef.header, h.getContext())}
                    {{ asc: ' ↑', desc: ' ↓' }[h.column.getIsSorted() as string] ?? ''}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.map((row) => (
              <tr
                key={row.id}
                className={`cursor-pointer border-b border-[#141b28] hover:bg-white/5 ${selectedId === row.original.id ? 'bg-blue-600/10' : ''}`}
                onClick={() => setSelectedId(row.original.id)}
              >
                {row.getVisibleCells().map((cell) => (
                  <td key={cell.id} className="px-3 py-2">{flexRender(cell.column.columnDef.cell, cell.getContext())}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {selectedId && graph && (
        <div className="fee-card p-4">
          <h3 className="mb-3 font-medium">Grafo de Produção</h3>
          <div className="h-96">
            <ReactFlow nodes={graph.flowNodes} edges={graph.flowEdges} fitView>
              <Background color="#1a2333" />
              <Controls />
            </ReactFlow>
          </div>
          <p className="mt-2 text-xs text-gray-500">
            Verde = matéria-prima · Amarelo = intermediário · Roxo = produto final. Clique nas linhas da tabela para trocar o item analisado.
          </p>
        </div>
      )}
    </div>
  )
}
