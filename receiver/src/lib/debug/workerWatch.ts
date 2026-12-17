import type { DebugSample, DebugSpan } from '@shared/tvDebug'

import { nativeClearTimeout, nativeSetTimeout } from './browserCounters'

const MAX_SPANS = 500
const MAX_SAMPLES = 2_000
// Au-delà, le relevé part sans le Worker.
const REPLY_TIMEOUT_MS = 1_000

interface Reply {
  id: number
  passes: number[]
  late: DebugSpan[]
  samples: DebugSample[]
}

// Battement du Worker du compteur ?debug=1 ; éteint avec lui.
export class WorkerWatch {
  late: readonly DebugSpan[] = []
  samples: readonly DebugSample[] = []
  private worker: Worker | null = null
  private nextId = 1
  private readonly waiting = new Map<number, (passes: number[] | null) => void>()

  start(): void {
    this.stop()
    try {
      this.worker = new Worker(new URL('./cpuWorker.ts', import.meta.url), { type: 'module' })
    } catch (error) {
      console.warn('[debug] Worker indisponible', error)
      return
    }
    this.worker.onmessage = (event: MessageEvent<Reply>) => {
      const { id, passes, late, samples } = event.data
      const spans = late.map(({ from, to }) => ({ from: from - performance.timeOrigin, to: to - performance.timeOrigin }))
      this.late = [...this.late, ...spans].slice(-MAX_SPANS)
      this.samples = [...this.samples, ...samples.map(({ at, ms }) => ({ at: at - performance.timeOrigin, ms }))].slice(-MAX_SAMPLES)
      this.waiting.get(id)?.(passes)
    }
    this.worker.onerror = (event) => console.warn('[debug] Worker en erreur', event.message)
  }

  stop(): void {
    this.worker?.terminate()
    this.worker = null
    this.late = []
    this.samples = []
    for (const resolve of [...this.waiting.values()]) resolve(null)
  }

  // Retards reçus et boucle chronométrée dans le Worker ; null : pas de Worker, ou pas de réponse à temps.
  probe(): Promise<number[] | null> {
    const { worker } = this
    if (!worker) return Promise.resolve(null)
    const id = this.nextId++
    return new Promise((resolve) => {
      const timer = nativeSetTimeout(() => this.waiting.get(id)?.(null), REPLY_TIMEOUT_MS)
      this.waiting.set(id, (passes) => {
        nativeClearTimeout(timer)
        this.waiting.delete(id)
        resolve(passes)
      })
      worker.postMessage(id)
    })
  }
}
