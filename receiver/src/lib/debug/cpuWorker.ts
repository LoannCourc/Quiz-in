import { timeCpuLoop, timeShortLoop } from './cpuLoop'

// Second fil du compteur ?debug=1 : il ne dessine rien et ne lit rien. S'il prend aussi du retard, c'est la
// page entière ou la box qui s'arrête, pas seulement le fil principal.
const BEAT_MS = 100
const LATE_MS = 100
// Boucle courte tous les 3 battements.
const SAMPLE_EVERY = 3

// Retards depuis le dernier relevé (heure absolue : chaque fil a sa propre horloge).
let late: { from: number; to: number }[] = []
let samples: { at: number; ms: number }[] = []
let beats = 0

function beat(): void {
  const expectedAt = performance.now() + BEAT_MS
  setTimeout(() => {
    const now = performance.now()
    if (now - expectedAt > LATE_MS) late.push({ from: performance.timeOrigin + expectedAt, to: performance.timeOrigin + now })
    if (++beats % SAMPLE_EVERY === 0) samples.push({ at: performance.timeOrigin + now, ms: timeShortLoop() })
    beat()
  }, BEAT_MS)
}

// Deux calculs à blanc : la première mesure ne doit pas compter la compilation de la boucle.
timeCpuLoop()
timeCpuLoop()
timeShortLoop()
beat()

self.onmessage = (event: MessageEvent<number>) => {
  const spans = late
  const taken = samples
  late = []
  samples = []
  self.postMessage({ id: event.data, passes: timeCpuLoop(), late: spans, samples: taken })
}
