import { useLayoutEffect, useSyncExternalStore } from 'react'

import { nativeCancelFrame, nativeRequestFrame } from '../lib/debug/browserCounters'
import { isDebugEnabled, onDebugChange } from '../lib/debug/debugFlag'
import { debugMonitor } from '../lib/debug/debugMonitor'

// Compteur de ressources allumé (?debug=1, ?perf=1 ou message Cast).
export function useDebugEnabled(): boolean {
  return useSyncExternalStore(onDebugChange, isDebugEnabled)
}

// Première image après chaque transition ; sans effet hors d'une transition mesurée.
export function useDebugDisplayed(): void {
  const renderedFrom = debugMonitor.renderStart()
  useLayoutEffect(() => {
    debugMonitor.noteReact(renderedFrom)
    if (!debugMonitor.isPending) return
    debugMonitor.noteRender()
    const frameId = nativeRequestFrame(() => debugMonitor.noteDisplayed())
    return () => nativeCancelFrame(frameId)
  })
}
