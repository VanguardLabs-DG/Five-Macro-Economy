import { useMemo, useState } from 'react'
import { useEconomyStore } from '@/stores/useEconomyStore'
import { useItemStore } from '@/stores/useItemStore'
import { transpile, type TranspiledFile } from '@/core/transpilers'
import { resolveKitPrices } from '@/core/math/combat'
import type { FrameworkTarget } from '@/types/economy'
import { download } from '@/lib/utils'

const TARGETS: { id: FrameworkTarget; label: string }[] = [
  { id: 'QBCORE', label: 'QBCore' },
  { id: 'QBOX', label: 'Qbox' },
  { id: 'VRP_CREATIVE', label: 'vRP 1.5 / Creative' },
  { id: 'ESX_LEGACY', label: 'ESX Legacy' },
]

export default function ExportPage() {
  const { profile } = useEconomyStore()
  const { items } = useItemStore()
  const [target, setTarget] = useState<FrameworkTarget>('QBCORE')
  const [activeFile, setActiveFile] = useState(0)
  const [copied, setCopied] = useState(false)

  const files: TranspiledFile[] = useMemo(() => {
    const kit = resolveKitPrices(items)
    return transpile(
      {
        profile,
        items,
        kitPrices: { ...kit, pistol: Math.round(kit.rifle * 0.25) },
        exportDate: new Date().toISOString().slice(0, 10),
      },
      target,
    )
  }, [profile, items, target])

  const file = files[Math.min(activeFile, files.length - 1)]!

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold">Central de Exportação de Scripts FiveM</h2>

      <div className="flex flex-wrap gap-2">
        {TARGETS.map((t) => (
          <button
            key={t.id}
            className={`rounded-lg border px-4 py-2 text-sm ${
              target === t.id ? 'border-blue-500 bg-blue-600/20 text-blue-300' : 'border-[#1e2736] text-gray-400 hover:bg-white/5'
            }`}
            onClick={() => {
              setTarget(t.id)
              setActiveFile(0)
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {files.map((f, i) => (
          <button
            key={f.filename}
            className={`rounded-md px-3 py-1.5 font-mono text-xs ${
              i === Math.min(activeFile, files.length - 1) ? 'bg-white/10 text-gray-100' : 'text-gray-500 hover:text-gray-300'
            }`}
            onClick={() => setActiveFile(i)}
          >
            {f.filename}
          </button>
        ))}
        <div className="ml-auto flex gap-2">
          <button
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium hover:bg-blue-500"
            onClick={() => {
              void navigator.clipboard.writeText(file.content)
              setCopied(true)
              setTimeout(() => setCopied(false), 1500)
            }}
          >
            {copied ? 'Copiado!' : 'Copiar'}
          </button>
          <button
            className="rounded-lg border border-[#1e2736] px-4 py-2 text-sm hover:bg-white/5"
            onClick={() => files.forEach((f) => download(f.filename.split('/').pop() ?? f.filename, f.content))}
          >
            Baixar todos
          </button>
        </div>
      </div>

      <pre className="fee-card max-h-[65vh] overflow-auto p-4 font-mono text-xs leading-5 text-gray-300">
        {file.content}
      </pre>

      <p className="text-xs text-gray-500">
        {files.length} arquivo(s) gerados para {TARGETS.find((t) => t.id === target)?.label} · perfil “{profile.name}” ·{' '}
        {items.length} itens calibrados.
      </p>
    </div>
  )
}
