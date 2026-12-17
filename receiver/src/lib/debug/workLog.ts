import type { DebugWork, DebugWorkKind } from '@shared/tvDebug'

// Compteur ?debug=1 : à quoi le fil principal a travaillé (rappels réseau, minuteurs, images, React…). Éteint,
// rien n'est noté ni remplacé. Ce qui n'est noté nulle part pendant un blocage est le « reste » : attente du
// système, ramasse-miettes, ou code d'avant l'allumage.
const MIN_MS = 1
const MAX_SPANS = 3_000

let isOn = false
let spans: DebugWork[] = []

export function noteWork(kind: DebugWorkKind, from: number, to: number): void {
  if (!isOn || to - from < MIN_MS) return
  spans.push({ kind, from, to })
  if (spans.length > MAX_SPANS) spans = spans.slice(-MAX_SPANS / 2)
}

export function timeWork<T>(kind: DebugWorkKind, work: () => T): T {
  if (!isOn) return work()
  const from = performance.now()
  try {
    return work()
  } finally {
    noteWork(kind, from, performance.now())
  }
}

export function workSpans(): readonly DebugWork[] {
  return spans
}

// Messages reçus par WebSocket (base Firebase, Cast), même ouverts avant l'allumage : la lecture du message
// marque le début du rappel, la microtâche qui suit en marque la fin.
const nativeData = Object.getOwnPropertyDescriptor(MessageEvent.prototype, 'data')

function installNetwork(): void {
  const get = nativeData?.get
  if (!get) return
  Object.defineProperty(MessageEvent.prototype, 'data', {
    ...nativeData,
    get(this: MessageEvent) {
      if (this.target instanceof WebSocket) {
        const from = performance.now()
        queueMicrotask(() => noteWork('network', from, performance.now()))
      }
      return get.call(this)
    },
  })
}

export function startWorkLog(): void {
  stopWorkLog()
  isOn = true
  installNetwork()
}

export function stopWorkLog(): void {
  isOn = false
  spans = []
  if (nativeData) Object.defineProperty(MessageEvent.prototype, 'data', nativeData)
}
