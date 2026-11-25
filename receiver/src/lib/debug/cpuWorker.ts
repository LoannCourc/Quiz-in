import { timeCpuLoop } from './cpuLoop'

// Second fil du compteur ?debug=1 : il ne dessine rien et ne lit rien. S'il prend aussi du retard, c'est la
// page entière ou la box qui s'arrête, pas seulement le fil principal.
const BEAT_MS = 100
const LATE_MS = 100

// Retards depuis le dernier relevé (heure absolue : chaque fil a sa propre horloge).
let late: { from: number; to: number }[] = []

function beat(): void {
  const expectedAt = performance.now() + BEAT_MS
  setTimeout(() => {
    const now = performance.now()
    if (now - expectedAt > LATE_MS) late.push({ from: performance.timeOrigin + expectedAt, to: performance.timeOrigin + now })
    beat()
  }, BEAT_MS)
}

// Deux calculs à blanc : la première mesure ne doit pas compter la compilation de la boucle.
timeCpuLoop()
timeCpuLoop()
beat()

self.onmessage = (event: MessageEvent<number>) => {
  const spans = late
  late = []
  self.postMessage({ id: event.data, passes: timeCpuLoop(), late: spans })
}
