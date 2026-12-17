import {
  attributeBlocking,
  blockingWithin,
  cpuOf,
  debugChangeNumber,
  debugLeavesEnd,
  debugPhase,
  debugPhaseKey,
  debugStartsNewStep,
  debugWrittenAt,
  decodingWithin,
  samplesDuring,
  type DebugCounts,
  type DebugEntry,
  type DebugSpan,
} from '@shared/tvDebug'
import type { PublicSession } from '@shared/types'

import { strings } from '../../strings'
import { musicPlayer } from '../sound/musicPlayer'
import { subscriptionCounts } from '../subscriptions'
import { browserCounts, nativeClearTimeout, nativeSetTimeout } from './browserCounters'
import { timeCpuLoop } from './cpuLoop'
import { FrameProbe } from './frameProbe'
import { decodeSpans, decodeWork, downloadsWithin, measureImages, musicLoadsWithin } from './loadLog'
import { MainThreadWatch } from './mainThreadWatch'
import { noteWork, startWorkLog, stopWorkLog, workSpans } from './workLog'
import { WorkerWatch } from './workerWatch'

// Compteur de ressources (?debug=1) : une ligne par étape, écrite 1 s après le dernier champ reçu, quand
// l'écran est posé (étapes arrivées en rafale : une ligne chacune, écrites ensemble). Éteint : seule la dernière session reçue est retenue, aucun minuteur.
const SETTLE_MS = 1_000
// 15 changements de jeu et toutes leurs transitions tiennent largement.
const MAX_ENTRIES = 1_000
const MEGABYTE = 1024 * 1024
const BYTES_PER_PIXEL = 4
const PANEL_NODES = '.debug-panel, .debug-panel *, .perf-panel, .perf-panel *'

interface Pending {
  before: PublicSession
  after: PublicSession
  firstAt: number
  lastAt: number
  displayedAt: number | null
  renders: number
}

// Canvas de dessin affichés, pas encore remis à 0 × 0 (LiveDrawing).
let heldCanvases = 0

export function noteHeldCanvases(delta: number): void {
  heldCanvases += delta
}

// Parcourt la page : appelé une fois par transition, jamais pendant son affichage.
function readCounts(): DebugCounts {
  const { total, duplicates } = subscriptionCounts()
  const canvases = [...document.querySelectorAll('canvas')]
  const pixels = canvases.reduce((sum, canvas) => sum + canvas.width * canvas.height, 0)
  const memory = (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory
  const music = musicPlayer.stats
  const released = musicPlayer.uncollected
  return {
    subscriptions: total,
    duplicates,
    ...browserCounts(),
    animations: typeof document.getAnimations === 'function' ? document.getAnimations().length : 0,
    // Sans les panneaux de diagnostic eux-mêmes, qui gagnent des lignes.
    domNodes: document.getElementsByTagName('*').length - document.querySelectorAll(PANEL_NODES).length,
    canvases: canvases.length,
    canvasMb: (pixels * BYTES_PER_PIXEL) / MEGABYTE,
    heldCanvases,
    memoryMb: memory ? memory.usedJSHeapSize / MEGABYTE : null,
    tracks: music.decodedTracks,
    tracksMb: music.decodedBytes / MEGABYTE,
    released: released && { count: released.count, mb: released.bytes / MEGABYTE },
  }
}

class DebugMonitor {
  private isRunning = false
  private serverOffsetMs = 0
  private last: PublicSession | null = null
  // Étapes pas encore relevées, dans l'ordre reçu.
  private pending: Pending[] = []
  private timer: ReturnType<typeof nativeSetTimeout> | null = null
  private entries: readonly DebugEntry[] = []
  private nextId = 1
  private changes = 0
  // Fin du dernier relevé (horloge de la page).
  private lastReadAt = 0
  // Un relevé en attente du Worker s'abandonne quand le compteur s'éteint.
  private run = 0
  private readonly frames = new FrameProbe()
  private readonly mainThread = new MainThreadWatch(() => this.frames.wake())
  private readonly worker = new WorkerWatch()
  private readonly listeners = new Set<() => void>()

  start(): void {
    this.isRunning = true
    startWorkLog()
    this.mainThread.start()
    this.worker.start()
    // Deux calculs à blanc : la première mesure ne doit pas compter la compilation de la boucle.
    timeCpuLoop()
    timeCpuLoop()
    this.lastReadAt = performance.now()
  }

  // Compteur éteint, ou autre partie : tout repart de zéro.
  stop(): void {
    this.isRunning = false
    stopWorkLog()
    this.frames.stop()
    this.mainThread.stop()
    this.worker.stop()
    this.run += 1
    if (this.timer !== null) nativeClearTimeout(this.timer)
    this.timer = null
    this.pending = []
    this.entries = []
    this.nextId = 1
    this.changes = 0
  }

  setServerOffset(offsetMs: number): void {
    this.serverOffsetMs = offsetMs
  }

  get snapshot(): readonly DebugEntry[] {
    return this.entries
  }

  // Une transition attend d'être posée.
  get isPending(): boolean {
    return this.pending.length > 0
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  // À chaque champ reçu, avant le rendu.
  noteSession(session: PublicSession): void {
    const before = this.last
    this.last = session
    if (!this.isRunning || !before || debugPhaseKey(before) === debugPhaseKey(session)) return
    const now = performance.now()
    const current = this.pending[this.pending.length - 1] as Pending | undefined
    if (current && !debugStartsNewStep(current.before, current.after, session)) {
      Object.assign(current, { after: session, lastAt: now, displayedAt: null })
    } else {
      this.pending.push({ before, after: session, firstAt: now, lastAt: now, displayedAt: null, renders: 0 })
    }
    this.frames.wake()
    if (this.timer !== null) nativeClearTimeout(this.timer)
    this.timer = nativeSetTimeout(() => this.close(), SETTLE_MS)
  }

  renderStart(): number {
    return performance.now()
  }

  // Rendu de la partie, de son début à la fin de ses effets d'affichage.
  noteReact(from: number): void {
    noteWork('react', from, performance.now())
  }

  noteRender(): void {
    const current = this.pending[this.pending.length - 1] as Pending | undefined
    if (current) current.renders += 1
  }

  // Juste avant la première image qui suit le dernier champ.
  noteDisplayed(): void {
    const current = this.pending[this.pending.length - 1] as Pending | undefined
    if (current) current.displayedAt ??= performance.now()
  }

  private close(): void {
    this.timer = null
    const steps = this.pending
    this.pending = []
    const closedAt = performance.now()
    const counts = readCounts()
    const cpu = cpuOf(timeCpuLoop())
    const entries = steps.map((step, index) => {
      const endsAt = steps[index + 1]?.firstAt ?? closedAt
      return this.entryOf(step, endsAt, index === 0 ? this.lastReadAt : null, counts, cpu)
    })
    // Le relevé lui-même (boucle, page parcourue) n'est jamais compté comme un blocage.
    this.lastReadAt = performance.now()
    const { run } = this
    // Après la boucle du fil principal : jamais les deux en même temps.
    void this.worker.probe().then(async (passes) => {
      const images = run === this.run ? await measureImages() : null
      if (run !== this.run) return
      const workerCpu = cpuOf(passes)
      const complete = entries.map(({ entry, from, to, busy }): DebugEntry => ({
        ...entry,
        images,
        workerCpu,
        workerDuring: passes === null ? null : samplesDuring(this.worker.samples, busy, from, to),
        workerLate: passes === null ? null : blockingWithin(this.worker.late, from, to),
      }))
      this.entries = [...this.entries, ...complete].slice(-MAX_ENTRIES)
      complete.forEach((entry) => console.log(strings.debug.line(entry)))
      this.listeners.forEach((listener) => listener())
    })
  }

  // Une étape, de l'action de l'hôte à endsAt (étape suivante, ou relevé). freeFrom : fin du relevé précédent
  // (null : étape d'une rafale, la précédente la touche).
  private entryOf(step: Pending, endsAt: number, freeFrom: number | null, counts: DebugCounts, cpu: DebugEntry['cpu']): { entry: DebugEntry; from: number; to: number; busy: readonly DebugSpan[] } {
    const { before, after, firstAt, lastAt, displayedAt, renders } = step
    const from = debugPhase(before)
    const to = debugPhase(after)
    const writtenAt = debugWrittenAt(before, after)
    const firstServerAt = Date.now() - (performance.now() - firstAt) + this.serverOffsetMs
    const change = debugChangeNumber(from, to, this.changes)
    if (change !== null && debugLeavesEnd(from, to)) this.changes = change
    const networkMs = writtenAt === null ? null : Math.round(Math.max(0, firstServerAt - writtenAt))
    const startedAt = firstAt - (networkMs ?? 0)
    const { blocked, longTasks } = this.mainThread
    const { loads } = musicPlayer.stats
    const lineFrom = Math.min(freeFrom ?? startedAt, startedAt)
    const busy = [...blocked, ...(longTasks ?? [])]
    const entry: DebugEntry = {
      id: this.nextId++,
      from,
      to,
      change,
      networkMs,
      fieldsMs: Math.round(lastAt - firstAt),
      displayMs: displayedAt === null ? null : Math.round(Math.max(0, displayedAt - lastAt)),
      renders,
      isSkipped: renders === 0,
      blockedBetween: freeFrom === null ? { totalMs: 0, maxMs: 0 } : blockingWithin(blocked, freeFrom, Math.max(freeFrom, startedAt)),
      blockedBefore: blockingWithin(blocked, startedAt, firstAt),
      blockedAfter: blockingWithin(blocked, firstAt, endsAt),
      longTasks: longTasks === null ? null : blockingWithin(longTasks, startedAt, endsAt),
      workerLate: null,
      cpu,
      workerCpu: null,
      workerDuring: null,
      attribution: attributeBlocking(busy, [...workSpans(), ...decodeWork(loads)], lineFrom, endsAt),
      images: null,
      decoding: decodingWithin(decodeSpans(loads), startedAt, endsAt),
      musicLoads: musicLoadsWithin(loads, blocked, startedAt, endsAt),
      downloads: downloadsWithin(startedAt, endsAt),
      counts,
    }
    return { entry, from: lineFrom, to: endsAt, busy }
  }
}

export const debugMonitor = new DebugMonitor()
