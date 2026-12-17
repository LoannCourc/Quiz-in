import { blockedBeforeMs, type DebugDownload, type DebugImages, type DebugMusicLoad, type DebugPrefetch, type DebugSpan, type DebugWork } from '@shared/tvDebug'

import { nativeSetTimeout } from './browserCounters'
import type { MusicLoad, MusicPrefetch } from '../sound/musicPlayer'

const MEGABYTE = 1024 * 1024
const KILOBYTE = 1024
// Les plus longs téléchargements suffisent.
const MAX_DOWNLOADS = 3

function elapsed(from: number | null, to: number | null): number | null {
  return from === null || to === null ? null : Math.round(to - from)
}

// Musiques chargées, au moins en partie, entre from et to.
export function musicLoadsWithin(loads: readonly MusicLoad[], blocked: readonly DebugSpan[], from: number, to: number): DebugMusicLoad[] {
  return loads
    .filter((load) => load.startedAt <= to && (load.endedAt === null || load.endedAt >= from))
    .map((load) => ({
      track: load.track,
      fileKb: load.fileBytes === null ? null : Math.round(load.fileBytes / KILOBYTE),
      decodedMb: load.decodedBytes === null ? null : load.decodedBytes / MEGABYTE,
      fetchMs: elapsed(load.startedAt, load.decodeStartedAt),
      decodeMs: elapsed(load.decodeStartedAt, load.decodedAt),
      seamMs: elapsed(load.decodedAt, load.endedAt),
      afterBlockMs: load.decodedAt === null ? 0 : blockedBeforeMs(blocked, load.decodedAt),
    }))
}

// Décodages, en cours compris.
export function decodeSpans(loads: readonly MusicLoad[]): DebugSpan[] {
  return loads.flatMap(({ decodeStartedAt, decodedAt, endedAt }) =>
    decodeStartedAt === null ? [] : [{ from: decodeStartedAt, to: decodedAt ?? endedAt ?? Infinity }],
  )
}

// Suite de chaque décodage sur le fil principal (raccord, rangement).
export function decodeWork(loads: readonly MusicLoad[]): DebugWork[] {
  return loads.flatMap(({ decodedAt, endedAt }) => (decodedAt === null || endedAt === null ? [] : [{ kind: 'decode' as const, from: decodedAt, to: endedAt }]))
}

const IMAGES_TIMEOUT_MS = 1_000

// Images affichées : encore en chargement, et temps pour les avoir toutes décodées.
export async function measureImages(): Promise<DebugImages> {
  const images = [...document.images]
  const loading = images.filter((image) => !image.complete).length
  const startedAt = performance.now()
  const decoded = Promise.all(images.filter((image) => image.complete).map((image) => image.decode().catch(() => undefined))).then(() => Math.round(performance.now() - startedAt))
  const timeout = new Promise<null>((resolve) => nativeSetTimeout(() => resolve(null), IMAGES_TIMEOUT_MS))
  return { count: images.length, loading, decodeMs: await Promise.race([decoded, timeout]) }
}

// Durée donnée par le navigateur si connue (hors du fil principal), sinon vue du fil principal.
export function debugPrefetch({ track, url, ms, fileBytes }: MusicPrefetch): DebugPrefetch {
  const entry = performance.getEntriesByName(new URL(url, location.href).href, 'resource').pop() as PerformanceResourceTiming | undefined
  return {
    track,
    fileKb: fileBytes === null ? null : Math.round(fileBytes / KILOBYTE),
    ms: entry ? Math.round(entry.duration) : ms,
    isCached: entry ? entry.transferSize === 0 : null,
  }
}

// Téléchargements finis (polices, images, musiques…) entre from et to, mesurés par le navigateur hors du
// fil principal : les plus longs d'abord.
export function downloadsWithin(from: number, to: number): DebugDownload[] {
  return performance
    .getEntriesByType('resource')
    .filter((entry) => entry.startTime <= to && entry.startTime + entry.duration >= from)
    .map((entry) => ({ name: entry.name.split('?')[0].split('/').pop() || entry.name, ms: Math.round(entry.duration) }))
    .sort((a, b) => b.ms - a.ms)
    .slice(0, MAX_DOWNLOADS)
}
