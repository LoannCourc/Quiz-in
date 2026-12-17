import {
  AUDIO_PREVIEW_S,
  AUDIO_SOURCES,
  BLUFF_MAX_DECOYS,
  BLUFF_MAX_LENGTH,
  BLUFF_MIN_DECOYS,
  CHOICE_COUNT,
  FEATURED_QUIZ_COUNT,
  POSTER_PALETTES,
  QUIZ_AUDIENCES,
  QUIZ_DESCRIPTION_MAX_LENGTH,
} from './constants'
import { nbspFr } from './typography'
import { isValidQuizId } from './quizCatalog'
import { extractOf } from './audioPlayback'
import { isValidPreviewUrl } from './audioResolution'
import { questionDurationS } from './gameFlow'
import { isBlindTestDecade, isBlindTestGenre } from './blindTestCatalog'
import { isImageThemeColor, isImageThemeIcon } from './imageThemes'
import { isQuizIconName } from './themeIcons'
import { isZoomQuestion, parseZoomImage } from './zoomGame'
import type {
  AudioSourceId,
  BlindTestAsk,
  BluffQuestion,
  ChoiceOptions,
  Difficulty,
  DifficultyLevel,
  MusicTrack,
  PosterPalette,
  Question,
  QuizAudience,
  QuizGameType,
  QuizSummary,
  QuestionLevelCounts,
} from './types'

// Validation des lectures de quizzes/ et questions/ : la base peut contenir des données mal formées
// (import manuel, ancien format). Les entrées invalides sont ignorées au lieu de faire planter l'écran.

export interface ParsedList<T> {
  valid: T[]
  ignoredCount: number
}

export type QuizEntry = QuizSummary & { id: string }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0
}

function isStringList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(isNonEmptyString)
}

const BLIND_TEST_ASKS: readonly BlindTestAsk[] = ['title', 'artist', 'both']

export function isBlindTestAsk(value: unknown): value is BlindTestAsk {
  return BLIND_TEST_ASKS.includes(value as BlindTestAsk)
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function isDifficulty(value: unknown): value is Difficulty {
  return value === 1 || value === 2 || value === 3 || value === 4
}

export function isQuizGameType(value: unknown): value is QuizGameType {
  return value === 'quiz' || value === 'blindTest' || value === 'bluff' || value === 'zoom'
}

function isAudioSource(value: unknown): value is AudioSourceId {
  return AUDIO_SOURCES.includes(value as AudioSourceId)
}

// Morceau d'une question de blind test, ou null s'il est mal formé. Le début de l'extrait doit être
// dans la preview ; la durée (celle du timer) est vérifiée avec la question (fitsBlindTestTimer).
export function parseMusicTrack(value: unknown): MusicTrack | null {
  if (!isRecord(value)) return null
  const { source, id, title, artist, startS, titleAliases, artistAliases, previewUrl } = value
  if (!isAudioSource(source) || !isNonEmptyString(id) || !isNonEmptyString(title) || !isNonEmptyString(artist)) return null
  if (startS !== undefined && !(isFiniteNumber(startS) && startS >= 0 && startS < AUDIO_PREVIEW_S)) return null
  if (titleAliases !== undefined && !isStringList(titleAliases)) return null
  if (artistAliases !== undefined && !isStringList(artistAliases)) return null

  const track: MusicTrack = { source, id, title, artist }
  if (startS !== undefined) track.startS = startS as number
  if (titleAliases !== undefined) track.titleAliases = titleAliases
  if (artistAliases !== undefined) track.artistAliases = artistAliases
  // Adresse gardée invalide : ignorée, le morceau reste jouable par sa source.
  if (isValidPreviewUrl(previewUrl)) track.previewUrl = previewUrl
  return track
}

// L'extrait doit couvrir tout le timer de la question (Choix multiples, seul mode des blind tests) :
// début + timer ≤ 30 s.
export function fitsBlindTestTimer(track: Pick<MusicTrack, 'startS'>, timeLimit?: number): boolean {
  const timerS = questionDurationS('choice', timeLimit)
  return extractOf(track, timerS).durationS === timerS
}

function isChoiceOptions(value: unknown): value is ChoiceOptions {
  return Array.isArray(value) && value.length === CHOICE_COUNT && value.every(isNonEmptyString)
}

// Entrées d'un nœud lu dans la base. Un nœud vide (null) n'a aucune entrée ; une valeur qui n'est
// pas un objet (texte, nombre) compte pour une entrée invalide.
function nodeEntries(value: unknown): { entries: [string, unknown][]; invalidRoot: boolean } {
  if (value === null || value === undefined) return { entries: [], invalidRoot: false }
  if (!isRecord(value)) return { entries: [], invalidRoot: true }
  return { entries: Object.entries(value), invalidRoot: false }
}

function isQuizAudience(value: unknown): value is QuizAudience {
  return QUIZ_AUDIENCES.includes(value as QuizAudience)
}

function isPosterPalette(value: unknown): value is PosterPalette {
  return POSTER_PALETTES.includes(value as PosterPalette)
}

export function isQuizDate(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
}

export function isFeaturedRank(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) >= 1 && (value as number) <= FEATURED_QUIZ_COUNT
}

// Champs d'affichage du catalogue : facultatifs à la lecture (fiches importées avant leur ajout).
// Une valeur absente ou mal formée prend la valeur par défaut au lieu d'écarter la fiche.
function catalogDisplayFields(value: Record<string, unknown>): Pick<
  QuizSummary,
  'description' | 'audience' | 'poster' | 'addedAt' | 'featuredRank' | 'icon' | 'level' | 'genre' | 'decade' | 'levelCounts' | 'featuredTheme' | 'explicitLyrics' | 'themeIcon' | 'themeColor'
> {
  const { description, audience, poster, addedAt, featuredRank, icon, level, genre, decade, levelCounts, featuredTheme, explicitLyrics, themeIcon, themeColor } = value
  return {
    description:
      typeof description === 'string' && description.length <= QUIZ_DESCRIPTION_MAX_LENGTH ? nbspFr(description) : '',
    audience: isQuizAudience(audience) ? audience : 'all',
    poster: isPosterPalette(poster) ? poster : 'violet',
    addedAt: isQuizDate(addedAt) ? addedAt : '',
    ...(isFeaturedRank(featuredRank) && { featuredRank }),
    ...(isQuizIconName(icon) && { icon }),
    ...(isDifficultyLevel(level) && { level }),
    ...(isBlindTestGenre(genre) && { genre }),
    ...(isBlindTestDecade(decade) && { decade }),
    ...(isLevelCounts(levelCounts) && { levelCounts }),
    ...(featuredTheme === true && { featuredTheme }),
    ...(explicitLyrics === true && { explicitLyrics }),
    ...(isImageThemeIcon(themeIcon) && { themeIcon }),
    ...(isImageThemeColor(themeColor) && { themeColor }),
  }
}

function isLevelCounts(value: unknown): value is QuestionLevelCounts {
  if (!isRecord(value)) return false
  return (['easy', 'medium', 'hard'] as const).every((level) => Number.isInteger(value[level]) && (value[level] as number) >= 0)
}

function isDifficultyLevel(value: unknown): value is DifficultyLevel {
  return value === 'easy' || value === 'medium' || value === 'hard' || value === 'impossible' || value === 'mixed'
}

// Fiche d'un quiz (quizzes/{quizId}), ou null si elle est absente ou mal formée.
export function parseQuizSummary(value: unknown): QuizSummary | null {
  if (!isRecord(value)) return null
  const { title, theme, gameType, language, difficulty, difficultyLabel, questionCount, estimatedMinutes } = value
  if (!isNonEmptyString(title) || !isNonEmptyString(theme) || !isNonEmptyString(difficultyLabel)) return null
  if (!isQuizGameType(gameType) || language !== 'fr') return null
  if (!isFiniteNumber(difficulty) || !isFiniteNumber(questionCount) || !isFiniteNumber(estimatedMinutes)) return null
  return {
    title: nbspFr(title),
    theme,
    gameType,
    language,
    difficulty,
    difficultyLabel,
    questionCount,
    estimatedMinutes,
    ...catalogDisplayFields(value),
  }
}

// Catalogue complet (nœud quizzes) : fiches valides et nombre d'entrées ignorées.
export function parseQuizCatalog(value: unknown): ParsedList<QuizEntry> {
  const { entries, invalidRoot } = nodeEntries(value)
  const valid: QuizEntry[] = []
  for (const [id, raw] of entries) {
    const summary = isValidQuizId(id) ? parseQuizSummary(raw) : null
    if (summary) valid.push({ id, ...summary })
  }
  const ignoredCount = (invalidRoot ? 1 : 0) + entries.length - valid.length
  return { valid, ignoredCount }
}

// Question complète (spec 8), ou null si elle est mal formée.
export function parseQuestion(value: unknown): Question | null {
  if (!isRecord(value)) return null
  const { id, text, options, correctIndex, acceptedAnswers, difficulty, explanation, timeLimit, music, ask, image } = value
  if (!isNonEmptyString(id) || !isNonEmptyString(text) || !isChoiceOptions(options) || !isDifficulty(difficulty)) {
    return null
  }
  if (!Number.isInteger(correctIndex) || (correctIndex as number) < 0 || (correctIndex as number) >= CHOICE_COUNT) {
    return null
  }
  if (!Array.isArray(acceptedAnswers) || acceptedAnswers.length === 0 || !acceptedAnswers.every(isNonEmptyString)) {
    return null
  }
  if (explanation !== undefined && typeof explanation !== 'string') return null
  if (timeLimit !== undefined && !(isFiniteNumber(timeLimit) && timeLimit > 0)) return null
  const track = music === undefined ? undefined : parseMusicTrack(music)
  if (track === null) return null
  if (track && !fitsBlindTestTimer(track, timeLimit as number | undefined)) return null
  // ask n'a de sens que pour un blind test ; une valeur inconnue écarte la question.
  if (ask !== undefined && !(track && isBlindTestAsk(ask))) return null

  const zoomImage = image === undefined ? undefined : parseZoomImage(image)
  if (zoomImage === null) return null

  const question: Question = { id, text, options, correctIndex: correctIndex as number, acceptedAnswers, difficulty }
  if (explanation !== undefined) question.explanation = explanation
  if (timeLimit !== undefined) question.timeLimit = timeLimit
  if (track) question.music = track
  if (ask !== undefined) question.ask = ask
  if (zoomImage) question.image = zoomImage
  return question
}

function isTextList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(isNonEmptyString)
}

// Question de Bluff (spec 8 et 16), ou null si elle est mal formée.
export function parseBluffQuestion(value: unknown): BluffQuestion | null {
  if (!isRecord(value)) return null
  const { id, text, answer, acceptedAnswers, decoys, difficulty, explanation, timeLimit, example } = value
  if (!isNonEmptyString(id) || !isNonEmptyString(text) || !isNonEmptyString(answer) || !isDifficulty(difficulty)) return null
  if (answer.length > BLUFF_MAX_LENGTH) return null
  // La base ne garde pas une liste vide : acceptedAnswers peut manquer.
  const accepted = acceptedAnswers ?? []
  if (!isTextList(accepted)) return null
  if (!isTextList(decoys) || decoys.length < BLUFF_MIN_DECOYS || decoys.length > BLUFF_MAX_DECOYS) return null
  if (decoys.some((decoy) => decoy.length > BLUFF_MAX_LENGTH)) return null
  if (explanation !== undefined && typeof explanation !== 'string') return null
  if (timeLimit !== undefined && !(isFiniteNumber(timeLimit) && timeLimit > 0)) return null
  const question: BluffQuestion = { id, text, answer, acceptedAnswers: accepted, decoys, difficulty }
  if (explanation !== undefined) question.explanation = explanation
  if (timeLimit !== undefined) question.timeLimit = timeLimit
  // Exemple mal formé : ignoré, la question reste jouable (rien n'est affiché).
  if (isNonEmptyString(example) && example.length <= BLUFF_MAX_LENGTH) question.example = example
  return question
}

// Questions d'un quiz (questions/{quizId}). La base renvoie un tableau, ou un objet à clés
// numériques s'il a des trous : les questions sont remises dans l'ordre des index.
function parseQuestionList<T>(value: unknown, parse: (raw: unknown) => T | null): ParsedList<T> {
  const { entries, invalidRoot } = nodeEntries(value)
  const ordered = entries
    .filter(([key]) => /^\d+$/.test(key))
    .sort(([a], [b]) => Number(a) - Number(b))
  const valid = ordered.map(([, raw]) => parse(raw)).filter((question) => question !== null)
  const ignoredCount = (invalidRoot ? 1 : 0) + entries.length - valid.length
  return { valid, ignoredCount }
}

export function parseQuestions(value: unknown): ParsedList<Question> {
  return parseQuestionList(value, parseQuestion)
}

// Images du jeu d'image dézoomée (spec 23) : une question sans image, ou dont les propositions sont trop longues
// ou en double, est ignorée. Durée toujours fixe : timeLimit n'est pas gardé.
export function parseZoomQuestions(value: unknown): ParsedList<Question> {
  return parseQuestionList(value, (raw) => {
    const question = parseQuestion(raw)
    if (!question || !isZoomQuestion(question)) return null
    delete question.timeLimit
    return question
  })
}

// Questions d'un quiz Bluff.
export function parseBluffQuestions(value: unknown): ParsedList<BluffQuestion> {
  return parseQuestionList(value, parseBluffQuestion)
}
