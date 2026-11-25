import { debugAlertMs, keepDebugEntries, type DebugEntry } from '@shared/tvDebug'
import { useEffect, useSyncExternalStore } from 'react'

import { debugMonitor } from '../lib/debug/debugMonitor'
import { debugPrefetch } from '../lib/debug/loadLog'
import { musicPlayer } from '../lib/sound/musicPlayer'
import { strings } from '../strings'
import './DebugPanel.css'

const RECENT_LINES = 3
// Blocages rappelés en tête du panneau.
const MAX_ALERTS = 12

function lineClass(entry: DebugEntry, isPinned: boolean): string {
  return `debug-line${isPinned ? ' is-pinned' : ''}${debugAlertMs(entry) === null ? '' : ' is-alert'}`
}

const subscribe = (listener: () => void) => debugMonitor.subscribe(listener)
const readEntries = () => debugMonitor.snapshot
const subscribePrefetch = (listener: () => void) => musicPlayer.onPrefetch(listener)
const readPrefetches = () => musicPlayer.prefetches

// Compteur ?debug=1 : redessiné une fois par relevé, jamais avec la partie. En haut, les changements de
// jeu du relevé (1, 5, 10, 15) ; en dessous, les dernières transitions. Tout est aussi dans la console.
export function DebugPanel({ serverOffsetMs }: { serverOffsetMs: number }) {
  const entries = useSyncExternalStore(subscribe, readEntries)
  // Retenus par le lecteur : affichés aussi quand le compteur est allumé après eux.
  const prefetches = useSyncExternalStore(subscribePrefetch, readPrefetches)
  const prefetchLine = prefetches.length === 0 ? null : strings.debug.prefetch(prefetches.map(debugPrefetch))

  useEffect(() => {
    debugMonitor.start()
    return () => debugMonitor.stop()
  }, [])

  useEffect(() => debugMonitor.setServerOffset(serverOffsetMs), [serverOffsetMs])

  useEffect(() => {
    if (prefetchLine !== null) console.log(prefetchLine)
  }, [prefetchLine])

  const { pinned, recent } = keepDebugEntries(entries, RECENT_LINES)
  const alerts = entries.flatMap((entry) => {
    const ms = debugAlertMs(entry)
    return ms === null ? [] : [{ id: entry.id, ms }]
  })
  return (
    <div className="debug-panel">
      <div className="debug-title">{strings.debug.title}</div>
      {alerts.length > 0 && <div className="debug-line is-alert">{strings.debug.alerts(alerts.slice(-MAX_ALERTS))}</div>}
      {prefetchLine !== null && <div className="debug-line">{prefetchLine}</div>}
      {pinned.map((entry) => (
        <div key={`pinned-${entry.id}`} className={lineClass(entry, true)}>
          {strings.debug.line(entry)}
        </div>
      ))}
      {recent.map((entry) => (
        <div key={entry.id} className={lineClass(entry, false)}>
          {strings.debug.line(entry)}
        </div>
      ))}
    </div>
  )
}
