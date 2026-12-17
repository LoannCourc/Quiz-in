import type { GameStatus, PublicSession } from './types'

// Compteur de ressources de la TV (?debug=1) : logique pure, testée. Sert à vérifier que rien ne s'accumule
// quand les jeux s'enchaînent dans le même salon.

// Changements de jeu dont les lignes restent affichées (relevé de validation : 1, 5, 10 et 15).
export const DEBUG_PINNED_CHANGES: readonly number[] = [1, 5, 10, 15]

// « 1 » allume le compteur pour cette page ; tout le reste le laisse éteint. Jamais mémorisé.
export function debugEnabledFromUrl(search: string): boolean {
  return new URLSearchParams(search).get('debug') === '1'
}

type SessionView = Pick<PublicSession, 'status' | 'currentIndex' | 'phaseStartedAt' | 'nextGameAt'>

// Les champs d'une transition arrivent un par un : ceux qui la définissent.
export function debugPhaseKey(session: SessionView): string {
  return `${session.status}|${session.currentIndex}|${session.phaseStartedAt}|${session.nextGameAt ?? ''}`
}

export type DebugPhase = GameStatus | 'choosing'

export function debugPhase(session: SessionView): DebugPhase {
  return session.status === 'ended' && session.nextGameAt != null ? 'choosing' : session.status
}

// Heure du serveur notée par l'hôte au moment de l'action (avant sa relecture de la partie) ; null : inconnue.
export function debugWrittenAt(before: SessionView, after: SessionView): number | null {
  if (after.nextGameAt != null && after.nextGameAt !== before.nextGameAt) return after.nextGameAt
  return after.phaseStartedAt !== before.phaseStartedAt ? after.phaseStartedAt : null
}

const STEP_FIELDS = ['status', 'currentIndex', 'phaseStartedAt', 'nextGameAt'] as const

// Les champs d'une étape arrivent un par un, et plusieurs étapes d'un coup après un blocage. Un champ déjà
// changé (before → after) qui change encore (next) : une autre étape commence. Le choix du prochain jeu ne
// change que nextGameAt : ensuite, un autre état est aussi une autre étape.
export function debugStartsNewStep(before: SessionView, after: SessionView, next: SessionView): boolean {
  const differs = (a: SessionView, b: SessionView, field: (typeof STEP_FIELDS)[number]) => (a[field] ?? null) !== (b[field] ?? null)
  const isChoice = before.nextGameAt == null && after.nextGameAt != null
  if (isChoice && after.status !== next.status) return true
  return STEP_FIELDS.some((field) => differs(before, after, field) && differs(after, next, field))
}

// Numéro du changement de jeu en cours : le clic (fin → choix) et le retour au salon portent le même numéro.
// changes : changements déjà terminés. null : la transition n'en fait pas partie.
export function debugChangeNumber(before: DebugPhase, after: DebugPhase, changes: number): number | null {
  const isClick = before === 'ended' && after === 'choosing'
  // Salon d'habitude ; étape jamais reçue (connexion perdue) : la suivante compte à sa place.
  return isClick || debugLeavesEnd(before, after) ? changes + 1 : null
}

export function debugLeavesEnd(before: DebugPhase, after: DebugPhase): boolean {
  const isEnd = (phase: DebugPhase) => phase === 'ended' || phase === 'choosing'
  return isEnd(before) && !isEnd(after)
}

export interface DebugCounts {
  subscriptions: number
  // Abonnements en trop sur un même nœud.
  duplicates: number
  // Écouteurs posés sur window, document et document.fonts depuis l'allumage du compteur.
  listeners: number
  timeouts: number
  intervals: number
  frames: number
  animations: number
  domNodes: number
  canvases: number
  canvasMb: number
  // Canvas de dessin pas encore remis à 0 × 0.
  heldCanvases: number
  memoryMb: number | null
  tracks: number
  tracksMb: number
  // Musiques décodées plus retenues, pas encore récupérées par le navigateur ; null : pas mesurable.
  released: { count: number; mb: number } | null
}

// Boucle fixe chronométrée : passage le plus court (vitesse) et le plus long (interruptions).
export interface DebugCpu {
  minMs: number
  maxMs: number
}

export function cpuOf(passes: readonly number[] | null): DebugCpu | null {
  if (!passes || passes.length === 0) return null
  const round = (ms: number) => Math.round(ms * 10) / 10
  return { minMs: round(Math.min(...passes)), maxMs: round(Math.max(...passes)) }
}

// Décodages en même temps : à l'instant « to », et au plus depuis « from ».
export function decodingWithin(spans: readonly DebugSpan[], from: number, to: number): { now: number; max: number } {
  const at = (time: number) => spans.filter((span) => span.from <= time && span.to > time).length
  const starts = spans.map((span) => span.from).filter((time) => time > from && time <= to)
  return { now: at(to), max: Math.max(...[from, to, ...starts].map(at)) }
}

// Blocage signalé en rouge.
export const DEBUG_ALERT_MS = 1_000

type AlertView = Pick<DebugEntry, 'blockedBetween' | 'blockedBefore' | 'blockedAfter'>

// Plus long blocage d'une ligne, s'il mérite l'alerte.
export function debugAlertMs({ blockedBetween, blockedBefore, blockedAfter }: AlertView): number | null {
  const maxMs = Math.max(blockedBetween.maxMs, blockedBefore.maxMs, blockedAfter.maxMs)
  return maxMs >= DEBUG_ALERT_MS ? maxMs : null
}

// Moment où le fil principal n'a pas tourné, ou tâche longue (ms, horloge de la page).
export interface DebugSpan {
  from: number
  to: number
}

export interface DebugBlocking {
  totalMs: number
  maxMs: number
}

// Part des moments bloqués comprise entre from et to (ms).
export function blockingWithin(spans: readonly DebugSpan[], from: number, to: number): DebugBlocking {
  const parts = spans.map((span) => Math.max(0, Math.min(span.to, to) - Math.max(span.from, from)))
  return { totalMs: Math.round(parts.reduce((sum, ms) => sum + ms, 0)), maxMs: Math.round(Math.max(0, ...parts)) }
}

// Travail noté du fil principal. timer, frame, network : rappels ; react : rendu de la partie jusqu'à la fin de ses
// effets ; fit : ajustement des textes ; decode : suite d'un décodage ; display : mise en page et peinture.
export type DebugWorkKind = 'fit' | 'decode' | 'frame' | 'timer' | 'network' | 'react' | 'display'

// Du plus précis au plus large : un travail contenu dans un autre n'est compté qu'une fois.
export const DEBUG_WORK_KINDS: readonly DebugWorkKind[] = ['fit', 'decode', 'frame', 'timer', 'network', 'react', 'display']

export interface DebugWork extends DebugSpan {
  kind: DebugWorkKind
}

export interface DebugAttribution {
  // Temps occupé ou bloqué ; parts + rest = busy.
  busy: DebugBlocking
  parts: { kind: DebugWorkKind; totalMs: number; maxMs: number }[]
  // Aucun travail noté : attente du système, ramasse-miettes, code non mesuré.
  rest: DebugBlocking
}

function mergeSpans(spans: readonly DebugSpan[]): DebugSpan[] {
  const merged: DebugSpan[] = []
  for (const span of [...spans].sort((a, b) => a.from - b.from)) {
    const last = merged[merged.length - 1]
    if (last && span.from <= last.to) last.to = Math.max(last.to, span.to)
    else merged.push({ from: span.from, to: span.to })
  }
  return merged
}

// Partage les moments de `spans` (disjoints) selon qu'ils sont couverts ou non.
function splitSpans(spans: readonly DebugSpan[], cover: readonly DebugSpan[]): { covered: DebugSpan[]; free: DebugSpan[] } {
  const covered: DebugSpan[] = []
  const free: DebugSpan[] = []
  const merged = mergeSpans(cover)
  for (const span of spans) {
    let start = span.from
    for (const part of merged) {
      if (part.to <= start || part.from >= span.to) continue
      if (part.from > start) free.push({ from: start, to: part.from })
      const from = Math.max(start, part.from)
      const to = Math.min(span.to, part.to)
      covered.push({ from, to })
      start = to
    }
    if (start < span.to) free.push({ from: start, to: span.to })
  }
  return { covered, free }
}

// À quoi le fil principal a passé ses moments bloqués ou occupés, entre from et to.
export function attributeBlocking(busySpans: readonly DebugSpan[], work: readonly DebugWork[], from: number, to: number): DebugAttribution {
  const clipped = busySpans
    .map((span) => ({ from: Math.max(span.from, from), to: Math.min(span.to, to) }))
    .filter((span) => span.to > span.from)
  const busy = mergeSpans(clipped)
  let free = busy
  const parts: DebugAttribution['parts'] = []
  for (const kind of DEBUG_WORK_KINDS) {
    const split = splitSpans(free, work.filter((span) => span.kind === kind))
    free = split.free
    const part = blockingWithin(split.covered, from, to)
    if (part.totalMs > 0) parts.push({ kind, ...part })
  }
  return { busy: blockingWithin(busy, from, to), parts, rest: blockingWithin(free, from, to) }
}

// Boucle courte répétée dans le Worker : plus courte et plus longue, pendant les blocages et en dehors.
export interface DebugSample {
  at: number
  ms: number
}

export function samplesDuring(samples: readonly DebugSample[], busySpans: readonly DebugSpan[], from: number, to: number): { during: DebugCpu | null; outside: DebugCpu | null } {
  const window = samples.filter(({ at }) => at >= from && at <= to)
  const isBusy = ({ at }: DebugSample) => busySpans.some((span) => at >= span.from && at <= span.to)
  const of = (kept: DebugSample[]) => cpuOf(kept.map(({ ms }) => ms))
  return { during: of(window.filter(isBusy)), outside: of(window.filter((sample) => !isBusy(sample))) }
}

// Blocage qui finit juste avant la fin annoncée d'un décodage : elle attendait le fil principal.
const DECODE_AFTER_BLOCK_MS = 100

export function blockedBeforeMs(spans: readonly DebugSpan[], at: number): number {
  const block = spans.filter((span) => span.from < at && at - span.to <= DECODE_AFTER_BLOCK_MS).pop()
  return block ? Math.round(Math.min(block.to, at) - block.from) : 0
}

// Images de la page au moment du relevé ; decodeMs null : pas mesuré à temps.
export interface DebugImages {
  count: number
  loading: number
  decodeMs: number | null
}

// Chargement d'une musique ; null : étape pas encore finie. decodeMs : vu du fil principal, dont les blocages
// retardent aussi la fin annoncée.
export interface DebugMusicLoad {
  track: string
  fileKb: number | null
  decodedMb: number | null
  // Lecture du fichier (0 : déjà en mémoire).
  fetchMs: number | null
  decodeMs: number | null
  // Raccord de boucle, calculé sur le fil principal.
  seamMs: number | null
  // Blocage qui finit juste avant la fin annoncée : il a pu retarder cette annonce (0 : aucun).
  afterBlockMs: number
}

// Fichier de musique téléchargé d'avance au salon ; isCached : lu dans le cache du navigateur (null : inconnu).
export interface DebugPrefetch {
  track: string
  fileKb: number | null
  ms: number
  isCached: boolean | null
}

export interface DebugDownload {
  name: string
  ms: number
}

export interface DebugEntry {
  id: number
  from: DebugPhase
  to: DebugPhase
  change: number | null
  // Action de l'hôte → premier champ reçu (relecture et écriture de l'hôte comprises).
  networkMs: number | null
  // Premier → dernier champ reçu.
  fieldsMs: number
  // Dernier champ reçu → première image.
  displayMs: number | null
  renders: number
  // Arrivée en rafale avec la suivante : elle n'a jamais été affichée.
  isSkipped: boolean
  // Fil principal bloqué depuis la ligne précédente, avant l'action de l'hôte.
  blockedBetween: DebugBlocking
  // Fil principal bloqué entre l'action de l'hôte et le premier champ reçu (gonfle « réseau »), puis après.
  blockedBefore: DebugBlocking
  blockedAfter: DebugBlocking
  // Tâches longues (50 ms et plus) sur toute la transition ; null : pas mesurées par ce navigateur.
  longTasks: DebugBlocking | null
  // Retards du Worker sur toute la ligne ; null : pas de Worker, ou pas de réponse.
  workerLate: DebugBlocking | null
  // Boucle fixe au moment du relevé, fil principal puis Worker.
  cpu: DebugCpu | null
  workerCpu: DebugCpu | null
  // Boucle courte du Worker pendant les blocages de la ligne, et en dehors.
  workerDuring: { during: DebugCpu | null; outside: DebugCpu | null } | null
  attribution: DebugAttribution
  images: DebugImages | null
  decoding: { now: number; max: number }
  musicLoads: readonly DebugMusicLoad[]
  downloads: readonly DebugDownload[]
  counts: DebugCounts
}

// Lignes gardées à l'écran : les changements de jeu du relevé, et les dernières transitions.
export function keepDebugEntries(entries: readonly DebugEntry[], recentCount: number): { pinned: DebugEntry[]; recent: DebugEntry[] } {
  const pinned = entries.filter((entry) => entry.change !== null && DEBUG_PINNED_CHANGES.includes(entry.change))
  return { pinned, recent: entries.slice(-recentCount) }
}
