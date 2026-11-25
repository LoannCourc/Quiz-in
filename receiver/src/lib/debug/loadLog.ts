import type { DebugDownload, DebugMusicLoad, DebugPrefetch, DebugSpan } from '@shared/tvDebug'

import type { MusicLoad, MusicPrefetch } from '../sound/musicPlayer'

const MEGABYTE = 1024 * 1024
const KILOBYTE = 1024
// Les plus longs téléchargements suffisent.
const MAX_DOWNLOADS = 3

function elapsed(from: number | null, to: number | null): number | null {
  return from === null || to === null ? null : Math.round(to - from)
}

// Musiques chargées, au moins en partie, entre from et to.
export function musicLoadsWithin(loads: readonly MusicLoad[], from: number, to: number): DebugMusicLoad[] {
  return loads
    .filter((load) => load.startedAt <= to && (load.endedAt === null || load.endedAt >= from))
    .map((load) => ({
      track: load.track,
      fileKb: load.fileBytes === null ? null : Math.round(load.fileBytes / KILOBYTE),
      decodedMb: load.decodedBytes === null ? null : load.decodedBytes / MEGABYTE,
      fetchMs: elapsed(load.startedAt, load.decodeStartedAt),
      decodeMs: elapsed(load.decodeStartedAt, load.decodedAt),
      seamMs: elapsed(load.decodedAt, load.endedAt),
    }))
}

// Décodages, en cours compris.
export function decodeSpans(loads: readonly MusicLoad[]): DebugSpan[] {
  return loads.flatMap(({ decodeStartedAt, decodedAt, endedAt }) =>
    decodeStartedAt === null ? [] : [{ from: decodeStartedAt, to: decodedAt ?? endedAt ?? Infinity }],
  )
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
