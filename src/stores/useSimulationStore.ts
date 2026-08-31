import { create } from 'zustand'
import type { SimulationRunResult, SimParams } from '@/types/economy'

type WorkerHandle = Worker | null

interface SimulationState {
  running: boolean
  progress: number
  params: SimParams | null
  result: SimulationRunResult | null
  error: string | null
  run: (params: SimParams) => void
  cancel: () => void
}

let worker: WorkerHandle = null

function getWorker(onMessage: (data: unknown) => void): Worker {
  if (!worker) {
    worker = new Worker(new URL('@/core/simulation/agent.worker.ts', import.meta.url), { type: 'module' })
    worker.addEventListener('message', (e) => onMessage(e.data))
  } else {
    worker.addEventListener('message', (e) => onMessage(e.data))
  }
  return worker
}

export const useSimulationStore = create<SimulationState>()((set) => {
  const handleMessage = (data: unknown) => {
    const msg = data as
      | { type: 'PROGRESS'; day: number; totalDays: number }
      | { type: 'DONE'; result: SimulationRunResult }
      | { type: 'ERROR'; message: string }
    if (msg.type === 'PROGRESS') {
      set({ progress: msg.day / msg.totalDays })
    } else if (msg.type === 'DONE') {
      set({ running: false, progress: 1, result: msg.result })
    } else if (msg.type === 'ERROR') {
      set({ running: false, error: msg.message })
    }
  }

  return {
    running: false,
    progress: 0,
    params: null,
    result: null,
    error: null,
    run: (params) => {
      set({ running: true, progress: 0, error: null, params })
      const w = getWorker(handleMessage)
      w.postMessage({ type: 'RUN', params })
    },
    cancel: () => {
      worker?.postMessage({ type: 'CANCEL' })
      set({ running: false })
    },
  }
})
