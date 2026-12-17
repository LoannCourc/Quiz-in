import type { DebugSpan } from '@shared/tvDebug'

import { nativeClearTimeout, nativeSetTimeout } from './browserCounters'

// Compteur ?debug=1 : moments où le fil principal n'a pas tourné. Deux mesures qui se complètent :
// - battement attendu toutes les 50 ms : tout retard, quelle qu'en soit la cause ;
// - tâches longues du navigateur : une tâche occupait le fil. Retard sans tâche longue : page suspendue.
const BEAT_MS = 50
// Retard normal d'un minuteur sur une petite box : pas un blocage.
const LATE_MS = 50
const MAX_SPANS = 500

export class MainThreadWatch {
  blocked: readonly DebugSpan[] = []
  longTasks: readonly DebugSpan[] | null = null
  private timer: ReturnType<typeof nativeSetTimeout> | null = null
  private observer: PerformanceObserver | null = null

  // Après chaque retard du battement.
  private readonly onLate: () => void

  constructor(onLate: () => void) {
    this.onLate = onLate
  }

  start(): void {
    this.stop()
    this.beat()
    if (typeof PerformanceObserver === 'undefined' || !(PerformanceObserver.supportedEntryTypes ?? []).includes('longtask')) return
    this.longTasks = []
    this.observer = new PerformanceObserver((list) => {
      const tasks = list.getEntries().map((entry) => ({ from: entry.startTime, to: entry.startTime + entry.duration }))
      this.longTasks = [...(this.longTasks ?? []), ...tasks].slice(-MAX_SPANS)
    })
    this.observer.observe({ entryTypes: ['longtask'] })
  }

  stop(): void {
    if (this.timer !== null) nativeClearTimeout(this.timer)
    this.observer?.disconnect()
    this.timer = null
    this.observer = null
    this.blocked = []
    this.longTasks = null
  }

  private beat(): void {
    const expectedAt = performance.now() + BEAT_MS
    this.timer = nativeSetTimeout(() => {
      const now = performance.now()
      if (now - expectedAt > LATE_MS) {
        this.blocked = [...this.blocked, { from: expectedAt, to: now }].slice(-MAX_SPANS)
        this.onLate()
      }
      this.beat()
    }, BEAT_MS)
  }
}
