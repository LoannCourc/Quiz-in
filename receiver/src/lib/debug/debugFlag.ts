import { debugEnabledFromUrl } from '@shared/tvDebug'

import { isPerfEnabled, onPerfChange } from '../perf/perfFlag'
import { installCounters, uninstallCounters } from './browserCounters'

// Compteur de ressources de la TV : éteint par défaut. Allumé pour la page en cours par ?debug=1, par le
// message Cast { "debug": true } (cast-sender.html), ou avec le panneau de mesures (?perf=1). Jamais mémorisé.
// Les fonctions du navigateur ne sont remplacées que pendant qu'il est allumé. Importé en premier par
// main.tsx : avec ?debug=1, tout est compté depuis le démarrage.
const listeners = new Set<() => void>()
let isRequested = debugEnabledFromUrl(window.location.search)
let wasEnabled = false

export function isDebugEnabled(): boolean {
  return isRequested || isPerfEnabled()
}

function refresh(): void {
  const isEnabled = isDebugEnabled()
  if (isEnabled === wasEnabled) return
  wasEnabled = isEnabled
  if (isEnabled) installCounters()
  else uninstallCounters()
  listeners.forEach((listener) => listener())
}

export function setDebugEnabled(value: boolean): void {
  isRequested = value
  refresh()
}

export function onDebugChange(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

onPerfChange(refresh)
refresh()
