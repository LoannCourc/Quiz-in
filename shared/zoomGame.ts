import { availableQuestionCounts, BLUFF_QUESTION_COUNTS } from './questionPool'
import { teamMembers } from './teams'
import { drawThemeQuestions, shuffled, type PoolCandidate } from './themePool'
import { TRACK_OPTION_SEPARATOR, trackOptionParts } from './trackOption'
import type {
  GameQuestion,
  ImageCredit,
  PlayerId,
  PlayerResult,
  PublicSession,
  Question,
  Session,
  SessionSettings,
  TeamId,
  TvImage,
  ZoomArea,
  ZoomImage,
} from './types'
import { ZOOM_DEFAULT_FACTOR, ZOOM_MIN_FACTOR } from './zoom'

// Jeu d'image dézoomée (spec 23) : images, points, équipes, tirage. Logique pure ; l'enchaînement des états
// est dans hostEngine.ts, le calcul du recul dans zoom.ts. Pendant la partie, c'est un choix multiple
// (answerMode « choice ») avec le réglage images : une ancienne application de joueur sait donc y jouer.

export const ZOOM_QUESTION_COUNTS = BLUFF_QUESTION_COUNTS
export const ZOOM_MAX_POINTS = 1_000
export const ZOOM_MIN_POINTS = 100
// Part des points perdue par l'équipe pour chaque mauvaise lettre différente.
export const ZOOM_TEAM_PENALTY = 0.25
// Images de réserve tirées avec la partie, pour remplacer une image annulée.
export const ZOOM_RESERVE_COUNT = 2
export const ZOOM_OPTION_MAX_LENGTH = 40
// Œuvre d'art : « Titre – Auteur », comme un morceau de blind test (l'auteur sous le titre, plus petit). Le titre est
// alors plus court : il garde une taille lisible du canapé (plan, 3.7).
export const ZOOM_TITLE_MAX_LENGTH = 28
export const ZOOM_AUTHOR_MAX_LENGTH = 18

export function zoomOption(title: string, author?: string): string {
  return author ? `${title}${TRACK_OPTION_SEPARATOR}${author}` : title
}

// Auteur sous les quatre propositions ou sous aucune (sinon la bonne réponse se repère), et textes assez courts.
export function areZoomOptionsValid(options: readonly string[]): boolean {
  const parts = options.map(trackOptionParts)
  const titles = parts.map(({ title }) => title.trim().toLocaleLowerCase('fr'))
  if (new Set(titles).size !== titles.length) return false
  if (parts.every(({ artist }) => artist === null)) return options.every((option) => option.length <= ZOOM_OPTION_MAX_LENGTH)
  return parts.every(({ title, artist }) => artist !== null && title.length <= ZOOM_TITLE_MAX_LENGTH && artist.length <= ZOOM_AUTHOR_MAX_LENGTH)
}

export function isImageGame(settings: Pick<SessionSettings, 'images'>): boolean {
  return settings.images === true
}

// Ce qu'on compte dans les annonces (« Prochaine image dans 3… »).
export type ProgressUnit = 'question' | 'round' | 'image'

export function progressUnitOf({ settings }: Pick<PublicSession, 'settings'>): ProgressUnit {
  if (isImageGame(settings)) return 'image'
  return settings.answerMode === 'draw' ? 'round' : 'question'
}

// --- Lecture des images (questions/{quizId}/…/image) ---

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isShare(value: unknown): value is number {
  return typeof value === 'number' && value >= 0 && value <= 1
}

// Fichier nommé d'après une empreinte de son contenu : son adresse ne dit jamais la réponse.
function isImageUrl(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 300 && /^https:\/\/[^\s?#]+\/[0-9a-f]{12,64}\.webp$/.test(value)
}

function isSourceUrl(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 300 && /^https:\/\/\S+$/.test(value)
}

function isShortText(value: unknown): value is string {
  return typeof value === 'string' && value.length >= 1 && value.length <= 140
}

function parseArea(value: unknown): ZoomArea | null {
  if (!isRecord(value)) return null
  const { x, y, width, height } = value
  if (!isShare(x) || !isShare(y) || !isShare(width) || !isShare(height)) return null
  // Petite marge : parts arrondies par le script d'import.
  if (width === 0 || height === 0 || x + width > 1.001 || y + height > 1.001) return null
  return { x, y, width, height }
}

function parseCredit(value: unknown): ImageCredit | null {
  if (!isRecord(value)) return null
  const { title, shortTitle, author, license, licenseUrl, sourceName, sourceUrl, modified } = value
  if (!isShortText(title) || !isShortText(author) || !isShortText(license) || !isShortText(sourceName)) return null
  if (!isSourceUrl(licenseUrl) || !isSourceUrl(sourceUrl)) return null
  if (shortTitle !== undefined && !isShortText(shortTitle)) return null
  if (modified !== undefined && typeof modified !== 'boolean') return null
  return { title, ...(shortTitle !== undefined && { shortTitle }), author, license, licenseUrl, sourceName, sourceUrl, ...(modified === true && { modified }) }
}

// Ce que la TV affiche d'une image, ou null si elle est mal formée. zoom absent : × 6.
function parseTvImage(value: unknown): TvImage | null {
  if (!isRecord(value)) return null
  const { full, detail, focusX, focusY, zoom = ZOOM_DEFAULT_FACTOR } = value
  if (!isImageUrl(full) || !isImageUrl(detail) || !isShare(focusX) || !isShare(focusY)) return null
  if (typeof zoom !== 'number' || !(zoom >= ZOOM_MIN_FACTOR && zoom <= ZOOM_DEFAULT_FACTOR)) return null
  const detailArea = parseArea(value.detailArea)
  return detailArea && { full, detail, focusX, focusY, detailArea, zoom }
}

// Image d'une question, ou null si elle est mal formée (la question est alors écartée).
export function parseZoomImage(value: unknown): ZoomImage | null {
  const image = parseTvImage(value)
  const credit = isRecord(value) ? parseCredit(value.credit) : null
  return image && credit ? { ...image, credit } : null
}

// tvImages lu par la TV : images bien formées, par numéro. La base peut rendre ce nœud sous forme de tableau, avec
// des trous. null : aucune.
export function parseTvImages(value: unknown): Record<number, TvImage> | null {
  if (typeof value !== 'object' || value === null) return null
  const images = Object.entries(value).flatMap(([index, item]): [number, TvImage][] => {
    const image = parseTvImage(item)
    return image ? [[Number(index), image]] : []
  })
  return images.length > 0 ? Object.fromEntries(images) : null
}

// Question jouable : une image, et quatre propositions valables.
export function isZoomQuestion(question: GameQuestion): question is Question & { image: ZoomImage } {
  return 'image' in question && question.image !== undefined && areZoomOptionsValid(question.options)
}

// --- Points d'un joueur ---

// elapsedMs : temps depuis le début de la question (heure du serveur). Réponse arrivée juste après la fin
// du chrono (marge du réseau) : le minimum.
export function zoomPoints(elapsedMs: number, durationMs: number): number {
  const share = durationMs <= 0 ? 1 : Math.min(1, Math.max(0, elapsedMs / durationMs))
  return Math.round(ZOOM_MAX_POINTS - (ZOOM_MAX_POINTS - ZOOM_MIN_POINTS) * share)
}

// Points d'une bonne réponse donnée à cette heure, d'après les heures actuelles de la question.
function pointsAt(session: Pick<Session, 'phaseStartedAt' | 'phaseEndsAt'>, submittedAt: number): number {
  return zoomPoints(submittedAt - session.phaseStartedAt, session.phaseEndsAt - session.phaseStartedAt)
}

// Résultat de chaque joueur ayant répondu à l'image en cours. fullPoints : points figés par une pause.
export function zoomResults(question: Question, session: Session): Record<PlayerId, PlayerResult> {
  const results: Record<PlayerId, PlayerResult> = {}
  for (const [playerId, answer] of Object.entries(session.answers?.[session.currentIndex] ?? {})) {
    if (!session.players[playerId]) continue
    const correct = answer.value === question.correctIndex
    results[playerId] = { correct, points: correct ? (answer.fullPoints ?? pointsAt(session, answer.submittedAt)) : 0 }
  }
  return results
}

// Reprise après une pause : elle décale le début de la question, ce qui rajeunirait les réponses déjà données.
// Leurs points sont donc figés juste avant, avec les heures d'avant la pause. Fait à la reprise et non à la
// pause : une réponse arrivée au moment même de la pause est comprise (aucune n'est acceptée pendant).
export function frozenPointsPaths(session: Session): Record<string, number> {
  if (!isImageGame(session.settings) || session.pausedFrom !== 'question') return {}
  const index = session.currentIndex
  const unfrozen = Object.entries(session.answers?.[index] ?? {}).filter(([, answer]) => answer.fullPoints === undefined)
  return Object.fromEntries(unfrozen.map(([id, answer]) => [`answers/${index}/${id}/fullPoints`, pointsAt(session, answer.submittedAt)]))
}

// --- Points d'une équipe ---

function isLetter(value: unknown): boolean {
  return value === 0 || value === 1 || value === 2 || value === 3
}

export interface ZoomTeamResult {
  points: number
  // Mauvaises lettres différentes touchées par l'équipe (0 à 3).
  wrongLetters: number
}

// L'équipe garde sa meilleure bonne réponse, moins 25 % par mauvaise lettre différente. Toute réponse envoyée
// compte, même si son auteur s'est déconnecté ensuite ; ne pas répondre n'est pas une erreur.
export function zoomTeamResults(
  session: Pick<Session, 'players' | 'answers' | 'currentIndex'>,
  results: Readonly<Record<PlayerId, PlayerResult>>,
  teams: readonly TeamId[],
): Partial<Record<TeamId, ZoomTeamResult>> {
  const answers = session.answers?.[session.currentIndex] ?? {}
  return Object.fromEntries(
    teams.map((team): [TeamId, ZoomTeamResult] => {
      const answered = teamMembers(session.players, team).filter((id) => results[id] && answers[id])
      // Lettres seulement : un texte envoyé hors de l’application ne compte pas, sinon les points seraient négatifs.
      const wrongLetters = new Set(answered.filter((id) => !results[id].correct).map((id) => answers[id].value).filter(isLetter)).size
      const best = Math.max(0, ...answered.map((id) => results[id].points))
      return [team, { points: Math.round(best * (1 - ZOOM_TEAM_PENALTY * wrongLetters)), wrongLetters }]
    }),
  )
}

// --- Images annulées ---

type CountedSession = Pick<PublicSession, 'currentIndex' | 'questionCount' | 'cancelledImages'>

// La base peut rendre ce nœud sous forme de tableau, avec des trous : seules les valeurs true comptent.
function cancelledIndexes(session: Pick<PublicSession, 'cancelledImages'>): number[] {
  return Object.entries(session.cancelledImages ?? {}).flatMap(([index, value]) => (value === true ? [Number(index)] : []))
}

export function isImageCancelled(session: CountedSession): boolean {
  return cancelledIndexes(session).includes(session.currentIndex)
}

// « 3/10 » : les images annulées ne comptent ni dans le numéro ni dans le total.
export function imageProgress(session: CountedSession): { number: number; total: number } {
  const cancelled = cancelledIndexes(session)
  const total = Math.max(0, (session.questionCount ?? 0) - cancelled.length)
  const number = session.currentIndex + 1 - cancelled.filter((index) => index < session.currentIndex).length
  // Dernière image annulée sans réserve : jamais « 10/9 ».
  return { number: Math.min(number, Math.max(1, total)), total }
}

// Même compte pour l'image suivante, annoncée pendant le classement.
export function nextImageProgress(session: CountedSession): { number: number; total: number } {
  return imageProgress({ ...session, currentIndex: session.currentIndex + 1 })
}

// --- Images envoyées à la TV ---

// Réservé à l'hôte et à la TV ; sans le crédit, qui donnerait la réponse.
function toTvImage({ full, detail, focusX, focusY, detailArea, zoom }: ZoomImage): TvImage {
  return { full, detail, focusX, focusY, detailArea, zoom }
}

// Contenu de tvImages : seulement les images de ces numéros (celle en cours, et la suivante à préparer).
// questionCount : au-delà, ce sont des images de réserve, jamais envoyées tant qu'elles ne servent pas.
export function tvImagesFor(questions: readonly GameQuestion[], indexes: readonly number[], questionCount: number): Record<number, TvImage> {
  return Object.fromEntries(
    indexes.flatMap((index) => {
      const question = index < questionCount ? questions[index] : undefined
      return question && 'image' in question && question.image ? [[index, toTvImage(question.image)]] : []
    }),
  )
}

// Salon : première image envoyée d'avance à la TV ; null si elle y est déjà, ou si c'est un autre jeu.
export function firstTvImageUpdate(
  session: Pick<PublicSession, 'status' | 'settings'> & Pick<Session, 'tvImages'>,
  questions: readonly GameQuestion[],
): Record<string, unknown> | null {
  if (session.status !== 'lobby' || !isImageGame(session.settings)) return null
  const images = tvImagesFor(questions, [0], 1)
  if (!images[0] || session.tvImages?.[0]?.full === images[0].full) return null
  return { tvImages: images }
}

// --- Nombre d'images et tirage ---

// Nombre d'images après un changement de thèmes : celui choisi s'il reste possible, sinon le plus grand possible ;
// null si même le plus petit ne l'est pas. À montrer à l'écran avant de créer la partie.
export function imageCountFor(requested: number, total: number): number | null {
  const available = availableQuestionCounts(ZOOM_QUESTION_COUNTS, total)
  if (available.includes(requested)) return requested
  return available.length > 0 ? Math.max(...available) : null
}

export interface ZoomDraw {
  // Images de la partie, puis images de réserve, dans l'ordre à écrire dans questionRefs.
  refs: string[]
  // Nombre d'images de la partie (settings.questionCount), sans la réserve.
  questionCount: number
}

// Tirage : parts égales entre les thèmes, jamais jouées d'abord, jamais deux fois la même image. L'ordre des thèmes est
// mélangé avant le partage : sinon, les images en trop iraient toujours aux premiers par ordre alphabétique, et avec
// plus de thèmes que d'images les derniers ne sortiraient jamais. La réserve prend
// dans ce qui reste (2 au plus, parfois rien). null : pas assez d'images, jamais de partie raccourcie en silence.
export function drawZoomGame(
  candidates: readonly PoolCandidate[],
  themes: readonly string[],
  count: number,
  playedAt: Readonly<Record<string, number>>,
  random: () => number = Math.random,
): ZoomDraw | null {
  const unique = [...new Map(candidates.map((candidate) => [candidate.ref, candidate])).values()]
  const order = shuffled(themes, random)
  const game = drawThemeQuestions(unique, order, 'all', count, playedAt, random)
  if (count <= 0 || game.length < count) return null
  const left = unique.filter((candidate) => !game.includes(candidate.ref))
  const reserve = drawThemeQuestions(left, order, 'all', ZOOM_RESERVE_COUNT, playedAt, random)
  return { refs: [...game, ...reserve], questionCount: count }
}
