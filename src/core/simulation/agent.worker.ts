/// <reference lib="webworker" />
import { runSimulationAsync } from './engine'
import type { SimParams } from '../../types/economy'

export type WorkerRequest =
  | { type: 'RUN'; params: SimParams; chunkDays?: number }
  | { type: 'CANCEL' }

export type WorkerResponse =
  | { type: 'PROGRESS'; day: number; totalDays: number }
  | { type: 'DONE'; result: import('../../types/economy').SimulationRunResult }
  | { type: 'ERROR'; message: string }

let cancelled = false

self.addEventListener('message', (e: MessageEvent<WorkerRequest>) => {
  const msg = e.data
  if (msg.type === 'CANCEL') {
    cancelled = true
    return
  }
  if (msg.type === 'RUN') {
    cancelled = false
    void (async () => {
      try {
        const result = await runSimulationAsync(msg.params, {
          isCancelled: () => cancelled,
          onDayProgress: (day, totalDays) => {
            if (day % Math.max(1, Math.floor(totalDays / 20)) === 0 || day === totalDays) {
              ;(self as unknown as Worker).postMessage({ type: 'PROGRESS', day, totalDays } satisfies WorkerResponse)
            }
          },
        })
        if (cancelled || !result) return
        const done: WorkerResponse = { type: 'DONE', result }
        ;(self as unknown as Worker).postMessage(done)
      } catch (err) {
        const error: WorkerResponse = { type: 'ERROR', message: err instanceof Error ? err.message : String(err) }
        ;(self as unknown as Worker).postMessage(error)
      }
    })()
  }
})
