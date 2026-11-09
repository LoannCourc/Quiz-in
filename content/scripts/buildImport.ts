// Génère les fichiers à importer dans la console Firebase à partir de content/quizzes/*.json :
//   import/quizzes.json   → à importer sur le nœud quizzes
//   import/questions.json → à importer sur le nœud questions
// Usage (depuis content/) : npm run build
// Blind test : les identifiants des morceaux viennent de music-check/<quizId>.json, seulement s'ils sont vérifiés.
// Bluff : questions sans propositions (vraie réponse et leurres), contrôlées par bluffContent.ts.
import { BLIND_TEST_DECADES, BLIND_TEST_GENRES, isBlindTestDecade, isBlindTestGenre } from '../../shared/blindTestCatalog'
import { isValidQuestionId } from '../../shared/questionPool'
import { TRACK_OPTION_SEPARATOR, trackOptionAnswer, trackOptionParts } from '../../shared/trackOption'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { isAnswerCorrect, normalizeAnswer } from '../../shared/answerMatching'
import { extractOf } from '../../shared/audioPlayback'
import {
  CHOICE_COUNT,
  EXPLANATION_MAX_LENGTH,
  FREE_ANSWER_MAX_LENGTH,
  OPTION_TEXT_MAX_LENGTH,
  POSTER_PALETTES,
  QUESTION_DURATION_S,
  QUESTION_TEXT_MAX_LENGTH,
  QUESTION_TIME_LIMIT_MAX_S,
  QUESTIONS_PER_GAME,
  QUIZ_AUDIENCES,
  QUIZ_DESCRIPTION_MAX_LENGTH,
} from '../../shared/constants'
import { answerTargets } from '../../shared/freeAnswers'
import { averageDifficulty, difficultyLevel, estimateQuizMinutes, isValidQuizId } from '../../shared/quizCatalog'
import { fitsBlindTestTimer, isBlindTestAsk, isFeaturedRank, isQuizDate, parseMusicTrack } from '../../shared/quizValidation'
import { countLevels } from '../../shared/themeCatalog'
import { isQuizIconName } from '../../shared/themeIcons'
import type {
  BlindTestAsk,
  BluffQuestion,
  DifficultyLevel,
  MusicTrack,
  PosterPalette,
  Question,
  QuizAudience,
  QuizGameType,
  QuizSummary,
} from '../../shared/types'
import { bluffQuestionErrors, bluffQuestionWarnings, toBluffQuestion } from './bluffContent'
import { frozenHash } from './frozenHash.mjs'
import { GAME_TYPE_DIRS, listQuizFiles } from './quizFiles.mjs'
import { displayedFonts, displayedTexts, missingGlyphs } from './fontCoverage'
import { allowsExplicit, contentDir, readMusicCheck, realTracks, sameQuery, type SourceMusic } from './musicCheck'

// Question du fichier source : un blind test donne l'artiste et le titre, pas l'identifiant du morceau.
// Blind test à œuvres : decoyTracks donne le vrai morceau (« Titre – Artiste ») de chaque mauvaise proposition, jamais importé.
type SourceQuestion = Omit<Question, 'music'> & { music?: SourceMusic; decoyTracks?: Record<string, string> }

// Fichier source d'un quiz (spec 8). reviewStatus n'est pas importé dans la base.
interface QuizFileBase {
  id: string
  title: string
  theme: string
  description: string
  audience: QuizAudience
  poster: PosterPalette
  addedAt: string
  featuredRank?: number
  // Niveau du quiz choisi par l'auteur (tri « Plus faciles ») ; absent : déduit de ses questions.
  level?: DifficultyLevel
  genre?: unknown
  decade?: unknown
  // Icône propre au quiz (identifiant de shared/themeIcons.ts) ; absente : celle du thème.
  icon?: string
  reviewStatus?: string
}

// Quiz classique ou blind test (gameType absent : quiz classique).
interface ClassicQuizFile extends QuizFileBase {
  gameType?: Exclude<QuizGameType, 'bluff'>
  questions: SourceQuestion[]
}

// Bluff (spec 16) : vraie réponse et leurres, pas de propositions.
interface BluffQuizFile extends QuizFileBase {
  gameType: 'bluff'
  questions: BluffQuestion[]
}

type QuizFile = ClassicQuizFile | BluffQuizFile

const DIFFICULTY_LABELS: Record<DifficultyLevel, string> = { easy: 'Facile', medium: 'Moyen', hard: 'Difficile', impossible: 'Impossible', mixed: 'Tous niveaux' }

const outputDir = join(contentDir, 'import')

function questionErrors(question: SourceQuestion): string[] {
  const errors: string[] = []
  const { text, options, correctIndex, acceptedAnswers, difficulty, explanation, timeLimit } = question
  if (!question.id) errors.push('id manquant')
  if (!text || text.length > QUESTION_TEXT_MAX_LENGTH) errors.push(`énoncé vide ou > ${QUESTION_TEXT_MAX_LENGTH} caractères`)
  if (options?.length !== CHOICE_COUNT) errors.push(`il faut exactement ${CHOICE_COUNT} propositions`)
  if (options?.some((option) => !option || option.length > OPTION_TEXT_MAX_LENGTH)) {
    errors.push(`proposition vide ou > ${OPTION_TEXT_MAX_LENGTH} caractères`)
  }
  if (!Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex >= CHOICE_COUNT) {
    errors.push('correctIndex hors de 0 à 3')
  }
  if (!acceptedAnswers?.length) errors.push('acceptedAnswers vide')
  if (![1, 2, 3, 4].includes(difficulty)) errors.push('difficulty doit valoir 1, 2, 3 ou 4 (4 : blind tests seulement)')
  if (explanation !== undefined && explanation.length > EXPLANATION_MAX_LENGTH) {
    errors.push(`explication > ${EXPLANATION_MAX_LENGTH} caractères`)
  }
  if (timeLimit !== undefined && !(timeLimit > 0 && timeLimit <= QUESTION_TIME_LIMIT_MAX_S)) {
    errors.push(`timeLimit hors de 1 à ${QUESTION_TIME_LIMIT_MAX_S} s`)
  }
  if (errors.length > 0) return errors

  // La question doit fonctionner dans les deux modes (spec 8). Blind test : ce que demande la question dans
  // la proposition « Titre – Artiste » (le titre, l'artiste, ou les deux).
  options.forEach((option, index) => {
    const asked = isBlindTestAsk(question.ask) ? trackOptionAnswer(option, question.ask) : option
    const accepted = isAnswerCorrect(asked, acceptedAnswers)
    if (index === correctIndex && !accepted) errors.push(`la bonne proposition « ${option} » n'est pas acceptée en réponse libre`)
    if (index !== correctIndex && accepted) errors.push(`la mauvaise proposition « ${option} » serait acceptée en réponse libre`)
  })
  return errors
}

function quizErrors(quiz: QuizFile, fileName: string): string[] {
  const errors: string[] = []
  if (`${quiz.id}.json` !== fileName) errors.push(`l'id « ${quiz.id} » doit correspondre au nom du fichier`)
  if (!isValidQuizId(quiz.id)) errors.push('id : minuscules, chiffres et tirets uniquement')
  if (!quiz.title || !quiz.theme) errors.push('title et theme obligatoires')
  if (!quiz.description || quiz.description.length > QUIZ_DESCRIPTION_MAX_LENGTH) {
    errors.push(`description vide ou > ${QUIZ_DESCRIPTION_MAX_LENGTH} caractères`)
  }
  if (!QUIZ_AUDIENCES.includes(quiz.audience)) errors.push(`audience : ${QUIZ_AUDIENCES.join(', ')}`)
  if (!POSTER_PALETTES.includes(quiz.poster)) errors.push(`poster : ${POSTER_PALETTES.join(', ')}`)
  if (!isQuizDate(quiz.addedAt)) errors.push('addedAt : date AAAA-MM-JJ')
  if ((quiz.level === 'impossible' || quiz.level === 'mixed') && quiz.gameType !== 'blindTest') errors.push(`level « ${quiz.level} » : blind tests seulement`)
  if (quiz.level !== undefined && !['easy', 'medium', 'hard', 'impossible', 'mixed'].includes(quiz.level)) errors.push('level : easy, medium, hard, impossible ou mixed')
  if (quiz.gameType !== 'blindTest' && quiz.questions.some((question) => question.difficulty === 4)) errors.push('difficulty 4 (Impossible) : blind tests seulement')
  if (quiz.gameType === 'blindTest') {
    if (!isBlindTestGenre(quiz.genre)) errors.push(`genre obligatoire pour un blind test : ${BLIND_TEST_GENRES.join(', ')}`)
    if (!isBlindTestDecade(quiz.decade)) errors.push(`decade obligatoire pour un blind test : ${BLIND_TEST_DECADES.join(', ')}`)
  } else if (quiz.genre !== undefined || quiz.decade !== undefined) {
    errors.push('genre et decade : blind tests seulement')
  }
  if (quiz.featuredRank !== undefined && !isFeaturedRank(quiz.featuredRank)) errors.push('featuredRank : entier de 1 à 10')
  if (quiz.icon !== undefined && !isQuizIconName(quiz.icon)) errors.push(`icon « ${quiz.icon} » inconnue (shared/themeIcons.ts)`)
  if (quiz.questions.length < QUESTIONS_PER_GAME) errors.push(`au moins ${QUESTIONS_PER_GAME} questions`)
  const ids = quiz.questions.map((question) => question.id)
  if (new Set(ids).size !== ids.length) errors.push('ids de questions en double')
  const badIds = ids.filter((id) => !isValidQuestionId(id))
  if (badIds.length > 0) errors.push(`ids de questions : minuscules, chiffres et tirets, 32 caractères au plus (${badIds.join(', ')})`)
  if (quiz.gameType === 'bluff') {
    quiz.questions.forEach((question, index) => {
      bluffQuestionErrors(question).forEach((error) => errors.push(`question ${index + 1} (${question.id}) : ${error}`))
    })
    return errors
  }
  quiz.questions.forEach((question, index) => {
    const prefix = `question ${index + 1} (${question.id}) : `
    questionErrors(question).forEach((error) => errors.push(prefix + error))
    if (quiz.gameType !== 'blindTest' && question.music) errors.push(`${prefix}music réservé aux blind tests`)
    if (quiz.gameType !== 'blindTest' && question.ask !== undefined) errors.push(`${prefix}ask réservé aux blind tests`)
    errors.push(...trackOptionErrors(question, quiz.gameType === 'blindTest').map((error) => prefix + error))
    if (quiz.gameType === 'blindTest') {
      askErrors(question).forEach((error) => errors.push(prefix + error))
      displayErrors(question.music).forEach((error) => errors.push(prefix + error))
      freeAnswerTargetErrors(question).forEach((error) => errors.push(prefix + error))
    }
    workErrors(question).forEach((error) => errors.push(prefix + error))
  })
  errors.push(...workRepeatErrors(quiz))
  if (quiz.gameType === 'blindTest') errors.push(...musicErrors(quiz))
  return errors
}

// Morceau d'une question de blind test, pris dans le fichier de contrôle : vérifié, même artiste et même
// titre que dans la source, avec un extrait disponible.
// pending : vérification à faire (le quiz est exclu de l'import, les autres quiz restent importables).
// error : contenu invalide (bloque la génération, comme toute autre erreur de format).
type TrackCheck = { kind: 'track'; track: MusicTrack } | { kind: 'pending' | 'error'; reason: string }

// Énoncé de chaque type de question de blind test (spec 15) : « Quel est ce titre ? » (propositions :
// titres), « Quel artiste ? » (propositions : artistes), « Quel est ce morceau ? » (propositions
// « Titre – Artiste » ; en Réponse libre, deux champs).
const ASK_PROMPTS: Record<BlindTestAsk, string> = {
  title: 'Quel est ce titre ?',
  artist: 'Quel artiste ?',
  both: 'Quel est ce morceau ?',
}

function aliasErrors(aliases: unknown, field: string): string[] {
  if (aliases === undefined) return []
  const isValid =
    Array.isArray(aliases) &&
    aliases.every((alias) => typeof alias === 'string' && alias.trim() !== '' && alias.length <= FREE_ANSWER_MAX_LENGTH)
  return isValid ? [] : [`${field} : liste de textes de 1 à ${FREE_ANSWER_MAX_LENGTH} caractères`]
}

// Blind test à œuvres (music.work) : on demande l'œuvre, jamais le titre du morceau ni l'artiste.
const WORK_PROMPTS = ['De quel Disney ?', 'De quel film ou de quelle série ?']

// Énoncé, ask et alias d'une question de blind test.
function askErrors(question: SourceQuestion): string[] {
  if (!isBlindTestAsk(question.ask)) return [`ask obligatoire pour un blind test : ${Object.keys(ASK_PROMPTS).join(', ')}`]
  const errors: string[] = []
  if (question.music?.work !== undefined) {
    if (question.ask !== 'title') errors.push('music.work : ask « title » attendu (on demande l’œuvre)')
    if (!WORK_PROMPTS.includes(question.text)) errors.push(`music.work : l'énoncé doit être ${WORK_PROMPTS.map((prompt) => `« ${prompt} »`).join(' ou ')}`)
  } else if (question.text !== ASK_PROMPTS[question.ask]) {
    errors.push(`ask « ${question.ask} » : l'énoncé doit être « ${ASK_PROMPTS[question.ask]} »`)
  }
  errors.push(...aliasErrors(question.music?.titleAliases, 'music.titleAliases'))
  errors.push(...aliasErrors(question.music?.artistAliases, 'music.artistAliases'))
  return errors
}

// Blind test à œuvres, par question : la bonne proposition affiche l'œuvre, acceptée en Réponse libre ; chaque mauvaise
// proposition a son vrai morceau dans decoyTracks (« Titre – Artiste », même artiste que la proposition), et rien d'autre.
function workErrors(question: SourceQuestion): string[] {
  const work = question.music?.work
  if (work === undefined) return question.decoyTracks === undefined ? [] : ['decoyTracks : réservé aux blind tests à œuvres (music.work)']
  if (typeof work !== 'string' || work.trim() === '') return ['music.work : texte non vide attendu']
  const errors: string[] = []
  const correct = trackOptionParts(question.options[question.correctIndex] ?? '').title
  if (compact(correct) !== compact(work)) errors.push(`la bonne proposition doit afficher l'œuvre « ${work} »`)
  if (!question.acceptedAnswers.some((answer) => compact(answer) === compact(work))) errors.push(`acceptedAnswers doit contenir l'œuvre « ${work} »`)
  const decoys = question.options.filter((_, index) => index !== question.correctIndex)
  const keys = Object.keys(question.decoyTracks ?? {})
  for (const key of keys.filter((key) => !decoys.includes(key))) errors.push(`decoyTracks : « ${key} » n'est pas une mauvaise proposition`)
  for (const option of decoys) {
    const track = question.decoyTracks?.[option]
    const artist = trackOptionParts(option).artist ?? ''
    if (track === undefined) errors.push(`decoyTracks : morceau de « ${option} » manquant`)
    else if (compact(trackOptionParts(track).artist ?? '') !== compact(artist)) errors.push(`decoyTracks : « ${track} » n'est pas de ${artist}`)
  }
  return errors
}

// Blind test à œuvres, sur tout le test : jamais deux fois la même œuvre dans une question (deux propositions qui
// s'éliminent ensemble, ou dont l'une serait vraie aussi), et une œuvre dans 2 questions au plus.
const MAX_QUESTIONS_PER_WORK = 2

function workRepeatErrors(quiz: QuizFile): string[] {
  if (quiz.gameType !== 'blindTest' || !quiz.questions.some((question) => question.music?.work !== undefined)) return []
  const errors: string[] = []
  // Par œuvre (sans casse, accents ni ponctuation) : son nom affiché et les questions où elle apparaît.
  const questionsOf = new Map<string, { work: string; ids: Set<string> }>()
  for (const question of quiz.questions) {
    if (question.music?.work === undefined) errors.push(`${question.id} : music.work manquant (toutes les questions d'un blind test à œuvres)`)
    const works = question.options.map((option) => trackOptionParts(option).title)
    for (const key of repeated(works.map(compact))) errors.push(`${question.id} : œuvre « ${works.find((work) => compact(work) === key)} » dans deux propositions`)
    for (const work of works) {
      const entry = questionsOf.get(compact(work)) ?? { work, ids: new Set<string>() }
      questionsOf.set(compact(work), { ...entry, ids: entry.ids.add(question.id) })
    }
  }
  for (const { work, ids } of questionsOf.values()) {
    if (ids.size > MAX_QUESTIONS_PER_WORK) errors.push(`œuvre « ${work} » dans ${ids.size} questions (${[...ids].join(', ')}), ${MAX_QUESTIONS_PER_WORK} au plus`)
  }
  return errors
}

// Choix multiples : un blind test propose « Titre – Artiste » (affichés sur deux lignes) ; ailleurs, le séparateur
// est interdit (il serait coupé à l'affichage).
function trackOptionErrors(question: SourceQuestion, isBlindTest: boolean): string[] {
  return question.options.flatMap((option) => {
    const hasArtist = trackOptionParts(option).artist !== null
    if (isBlindTest && !hasArtist) return [`« ${option} » : proposition « Titre – Artiste » attendue`]
    if (!isBlindTest && option.includes(TRACK_OPTION_SEPARATOR)) return [`« ${option} » : le séparateur « – » est réservé aux blind tests`]
    return []
  })
}

// Morceau tel qu'il s'affiche et se corrige : l'orthographe d'affichage (displayTitle, displayArtist) remplace
// celle de Deezer, qui ne sert qu'à la vérification (music-check).
function shownMusic(music: SourceMusic): Omit<SourceMusic, 'displayTitle' | 'displayArtist'> {
  const { displayTitle, displayArtist, ...rest } = music
  return { ...rest, title: displayTitle ?? music.title, artist: displayArtist ?? music.artist }
}

// Texte comparé sans accents, casse, article initial, ponctuation ni espaces (« Y.M.C.A. » = « YMCA »).
function compact(text: string): string {
  return normalizeAnswer(text).replace(/ /g, '')
}

// Orthographe d'affichage : un texte non vide, identique à celui de Deezer une fois normalisé (accents, casse,
// ponctuation) : elle corrige l'écriture, jamais le morceau.
function displayErrors(music: SourceMusic | undefined): string[] {
  if (!music) return []
  return (['Title', 'Artist'] as const).flatMap((part) => {
    const shown = music[`display${part}`]
    if (shown === undefined) return []
    const verified = part === 'Title' ? music.title : music.artist
    return typeof shown === 'string' && shown.trim() !== '' && compact(shown) === compact(verified)
      ? []
      : [`music.display${part} « ${String(shown)} » : même texte que « ${verified} » une fois normalisé`]
  })
}

// Question telle qu'elle sera corrigée en Réponse libre (identifiant du morceau inutile ici).
function asQuestion(question: SourceQuestion): Question {
  const { music, ...rest } = question
  return music ? { ...rest, music: { source: 'deezer', id: '', ...shownMusic(music) } } : rest
}

// Blind test « titre » ou « artiste » : en Réponse libre, la question accepte aussi le titre, l'artiste
// et leurs alias ; ils ne doivent jamais faire accepter une mauvaise proposition.
function freeAnswerTargetErrors(question: SourceQuestion): string[] {
  if (question.ask !== 'title' && question.ask !== 'artist') return []
  const { main } = answerTargets(asQuestion(question))
  return question.options.flatMap((option, index) => {
    const accepted = isAnswerCorrect(trackOptionAnswer(option, question.ask as 'title' | 'artist'), main)
    if (index === question.correctIndex && !accepted) return [`réponse libre : « ${option} » ne serait pas acceptée`]
    if (index !== question.correctIndex && accepted) return [`réponse libre : la mauvaise proposition « ${option} » serait acceptée`]
    return []
  })
}

// Formulations qui supposent des propositions sous les yeux : à reformuler pour la Réponse libre.
const CHOICE_ONLY_WORDING = /\b(parmi|ci-dessous|lequel de ces|laquelle de ces|lesquels de ces|lesquelles de ces)\b/i

function freeAnswerWarnings(quiz: QuizFile): string[] {
  if (quiz.gameType === 'bluff') return []
  return quiz.questions.flatMap((question) => {
    const warnings: string[] = []
    if (CHOICE_ONLY_WORDING.test(question.text)) warnings.push(`${question.id} : énoncé à reformuler pour la Réponse libre`)
    const music = question.music ? { source: 'deezer' as const, id: '', ...question.music } : undefined
    if (music && extractOf(music, QUESTION_DURATION_S.free).durationS < QUESTION_DURATION_S.free) {
      warnings.push(`${question.id} : en Réponse libre, l'extrait (startS ${music.startS}) s'arrête avant la fin du chrono`)
    }
    return warnings
  })
}

function checkTrack(quizId: string, question: SourceQuestion, genre?: unknown): TrackCheck {
  if (!question.music) return { kind: 'error', reason: 'champ music (artist, title) manquant' }
  const { title, artist, startS, titleAliases, artistAliases } = shownMusic(question.music)
  // La bonne proposition doit citer le titre (ou l'artiste) du morceau : évite d'associer le mauvais extrait. Blind
  // test à œuvres : l'œuvre (le titre du morceau, lui, est vérifié chez Deezer par music-check).
  const cited = question.music.work ?? (question.ask === 'artist' ? artist : title)
  const correct = normalizeAnswer(question.options[question.correctIndex] ?? '')
  if (!correct.includes(normalizeAnswer(cited))) {
    return { kind: 'error', reason: `la bonne proposition ne cite pas « ${cited} »` }
  }
  const entry = readMusicCheck(quizId)?.tracks.find((track) => track.questionId === question.id)
  if (!entry) return { kind: 'pending', reason: `jamais recherché : npm run music:lookup -- ${quizId}` }
  if (!sameQuery(entry, question.music)) return { kind: 'pending', reason: 'artiste ou titre modifié : relancer music:lookup' }
  if (!entry.found?.previewAvailable) return { kind: 'pending', reason: 'aucun morceau avec extrait trouvé' }
  // Public familial : jamais de version marquée explicite par Deezer.
  if (entry.found.explicit && !allowsExplicit(genre)) return { kind: 'pending', reason: 'version marquée explicite : choisir une autre version ou un autre morceau' }
  if (!entry.verified) return { kind: 'pending', reason: 'non vérifié (verified: false)' }
  const track = parseMusicTrack({ source: 'deezer', id: entry.found.id, title, artist, startS, titleAliases, artistAliases })
  if (!track || !fitsBlindTestTimer(track, question.timeLimit)) {
    return { kind: 'error', reason: 'extrait invalide : startS + timer de la question ≤ 30 s (startS de 0 à 10 avec le timer de 20 s)' }
  }
  return { kind: 'track', track }
}

function musicIssues(quiz: QuizFile, kind: 'pending' | 'error'): string[] {
  if (quiz.gameType !== 'blindTest') return []
  return quiz.questions.flatMap((question, index) => {
    const check = checkTrack(quiz.id, question, quiz.genre)
    return check.kind === kind ? [`question ${index + 1} (${question.id}) : ${check.reason}`] : []
  })
}

function musicErrors(quiz: QuizFile): string[] {
  return musicIssues(quiz, 'error')
}

// Questions telles qu'importées : pour un blind test, le morceau vérifié (avec son identifiant).
function toQuestions(quiz: QuizFile): (Question | BluffQuestion)[] {
  if (quiz.gameType === 'bluff') return quiz.questions.map(toBluffQuestion)
  // decoyTracks ne sert qu'aux contrôles : jamais importé.
  return quiz.questions.map(({ music, decoyTracks: _decoyTracks, ...question }) => {
    if (quiz.gameType !== 'blindTest') return question
    const check = checkTrack(quiz.id, { ...question, music }, quiz.genre)
    if (check.kind !== 'track') throw new Error(`${quiz.id} : morceau non vérifié importé`)
    return { ...question, music: check.track }
  })
}

// Marquage « paroles explicites » de Deezer, relevé par la recherche des morceaux (music-check) : vrai si au moins un
// morceau joué du blind test l'a (permis en rap seulement, voir allowsExplicit).
function hasExplicitTrack(quiz: QuizFile): boolean {
  if (quiz.gameType !== 'blindTest') return false
  const tracks = readMusicCheck(quiz.id)?.tracks ?? []
  return quiz.questions.some((question) => tracks.find((track) => track.questionId === question.id)?.found?.explicit === true)
}

function toSummary(quiz: QuizFile, featuredTheme: string | null): QuizSummary {
  const difficulty = averageDifficulty(quiz.questions.map((question) => question.difficulty))
  const level = quiz.level ?? difficultyLevel(difficulty)
  return {
    title: quiz.title,
    theme: quiz.theme,
    gameType: quiz.gameType ?? 'quiz',
    language: 'fr',
    difficulty,
    difficultyLabel: DIFFICULTY_LABELS[level],
    level,
    questionCount: quiz.questions.length,
    estimatedMinutes: estimateQuizMinutes(
      Math.min(quiz.questions.length, QUESTIONS_PER_GAME),
      quiz.gameType === 'bluff' ? 'bluff' : undefined,
    ),
    description: quiz.description,
    audience: quiz.audience,
    poster: quiz.poster,
    addedAt: quiz.addedAt,
    ...(quiz.featuredRank !== undefined && { featuredRank: quiz.featuredRank }),
    ...(isQuizIconName(quiz.icon) && { icon: quiz.icon }),
    ...(isBlindTestGenre(quiz.genre) && { genre: quiz.genre }),
    ...(isBlindTestDecade(quiz.decade) && { decade: quiz.decade }),
    levelCounts: countLevels(quiz.questions.map((question) => question.difficulty)),
    ...((quiz.gameType ?? 'quiz') === 'quiz' && quiz.theme === featuredTheme && { featuredTheme: true as const }),
    ...(hasExplicitTrack(quiz) && { explicitLyrics: true as const }),
  }
}

// Un dossier par type de jeu (content/quizzes/quiz/, bluff/, blind-test/), triés par nom de fichier : quizFiles.mjs.
const quizzes = listQuizFiles().map(({ fileName, folder, path }) => ({
  fileName,
  folder,
  quiz: JSON.parse(readFileSync(path, 'utf8')) as QuizFile,
}))

// Une place du Top 10 ne peut être donnée qu'à un seul quiz du même onglet (quiz ou blind test).
function featuredRankErrors(): string[] {
  const gameTypes: QuizGameType[] = ['quiz', 'blindTest', 'bluff']
  return gameTypes.flatMap((gameType) => {
    const ranks = quizzes
      .filter(({ quiz }) => (quiz.gameType ?? 'quiz') === gameType)
      .map(({ quiz }) => quiz.featuredRank)
      .filter((rank) => rank !== undefined)
    const duplicates = [...new Set(ranks.filter((rank, index) => ranks.indexOf(rank) !== index))]
    return duplicates.map((rank) => `featuredRank ${rank} donné à plusieurs quiz de type ${gameType}`)
  })
}

// Thème à la une du catalogue Quiz (carte « Thème de la semaine ») : content/featuredTheme.json,
// { "theme": "Histoire" } ; absent : l'app choisit (thème le plus joué sur le téléphone, puis le plus fourni).
const featuredThemeFile = join(contentDir, 'featuredTheme.json')
const featuredTheme: unknown = existsSync(featuredThemeFile) ? (JSON.parse(readFileSync(featuredThemeFile, 'utf8')) as { theme?: unknown }).theme : null

function featuredThemeErrors(): string[] {
  if (featuredTheme === null) return []
  const themes = new Set(quizzes.filter(({ quiz }) => (quiz.gameType ?? 'quiz') === 'quiz').map(({ quiz }) => quiz.theme))
  return typeof featuredTheme === 'string' && themes.has(featuredTheme)
    ? []
    : [`featuredTheme.json : « ${String(featuredTheme)} » n'est le thème d'aucun quiz classique`]
}

// Variété des blind tests (octobre 2026) :
// - dans un blind test, les 40 propositions ont toutes un titre différent et chaque artiste n'y apparaît qu'une fois
//   (sauf ARTIST_REPEATS_ALLOWED ; donc 10 artistes différents pour les bonnes réponses, et une bonne réponse ne ressert jamais de leurre) ;
// - une mauvaise proposition n'est jamais la bonne réponse d'un autre blind test ;
// - « Impossible » : un artiste de bonne réponse au plus une fois sur l'ensemble des « Impossible », et jamais
//   bonne réponse d'un autre blind test des lots BT-1 à BT-6.
const NEW_BLIND_TEST_LOT = /\(lot BT-\d+\)/

// Seule exception (décision du 2 novembre 2026) : les génériques, où un même chanteur a interprété plusieurs génériques
// cultes (Bernard Minet, Jacques Cardona) ; 2 propositions au plus par artiste dans ce test.
const ARTIST_REPEATS_ALLOWED: Record<string, number> = { 'generiques-dessins-animes-facile': 2 }

function optionArtistKey(option: string): string {
  return compact(trackOptionParts(option).artist ?? '')
}

// Titre sans ses précisions entre parenthèses : « Born to Be Alive (The Original) » = « Born to Be Alive ».
function optionTitleKey(option: string): string {
  return compact(trackOptionParts(option).title.replace(/\s*[([].*?[)\]]/g, ''))
}

function optionKey(option: string): string {
  return `${optionArtistKey(option)}|${optionTitleKey(option)}`
}

function repeated(keys: readonly string[]): string[] {
  return [...new Set(keys.filter((key, index) => keys.indexOf(key) !== index))]
}

function blindTestVarietyErrors(): string[] {
  const blindTests = quizzes.map(({ quiz }) => quiz).filter((quiz) => quiz.gameType === 'blindTest')
  // Morceaux réels (realTracks) : dans un blind test à œuvres, la proposition affiche l'œuvre, qui revient d'une
  // question à l'autre ; l'unicité porte sur le morceau.
  const tracksOf = (question: QuizFile['questions'][number]) => realTracks(question as SourceQuestion)
  const correctOf = (quiz: QuizFile) => quiz.questions.map((question) => tracksOf(question)[question.correctIndex])
  const correctTracks = new Map(blindTests.flatMap((quiz) => correctOf(quiz).map((option) => [optionKey(option), quiz.id] as const)))
  const errors: string[] = []
  for (const quiz of blindTests) {
    const options = quiz.questions.flatMap(tracksOf)
    // Même titre sous deux noms d'artiste (« Jimi Hendrix », « The Jimi Hendrix Experience ») : refusé aussi.
    for (const key of repeated(options.map(optionTitleKey))) errors.push(`${quiz.id} : titre répété « ${options.find((option) => optionTitleKey(option) === key)} »`)
    for (const key of repeated(options.map(optionArtistKey))) {
      const count = options.filter((option) => optionArtistKey(option) === key).length
      if (count <= (ARTIST_REPEATS_ALLOWED[quiz.id] ?? 1)) continue
      errors.push(`${quiz.id} : artiste « ${trackOptionParts(options.find((option) => optionArtistKey(option) === key) ?? '').artist} » dans ${count} propositions`)
    }
    for (const question of quiz.questions) {
      tracksOf(question).forEach((option, index) => {
        const owner = correctTracks.get(optionKey(option))
        if (index !== question.correctIndex && owner && owner !== quiz.id) errors.push(`${quiz.id}/${question.id} : « ${option} » est la bonne réponse de ${owner}`)
      })
    }
  }
  const impossible = blindTests.filter((quiz) => quiz.level === 'impossible')
  const impossibleArtists = impossible.flatMap((quiz) => correctOf(quiz).map(optionArtistKey))
  for (const key of repeated(impossibleArtists)) errors.push(`« Impossible » : artiste « ${key} » bonne réponse dans plusieurs blind tests`)
  const otherNewArtists = new Set(
    blindTests.filter((quiz) => quiz.level !== 'impossible' && NEW_BLIND_TEST_LOT.test(quiz.reviewStatus ?? '')).flatMap((quiz) => correctOf(quiz).map(optionArtistKey)),
  )
  for (const quiz of impossible) {
    for (const option of correctOf(quiz)) {
      if (otherNewArtists.has(optionArtistKey(option))) errors.push(`${quiz.id} : « ${option} » : artiste déjà bonne réponse d'un autre blind test des lots BT`)
    }
  }
  return errors
}

// Un morceau n'apparaît que dans un seul blind test (même artiste et même titre, sans casse ni accents).
function duplicateTrackErrors(): string[] {
  const seen = new Map<string, string>()
  const errors: string[] = []
  for (const { quiz } of quizzes) {
    if (quiz.gameType !== 'blindTest') continue
    for (const question of quiz.questions) {
      if (!question.music) continue
      const key = `${normalizeAnswer(question.music.artist)}|${normalizeAnswer(question.music.title)}`
      const first = seen.get(key)
      if (first) errors.push(`${quiz.id}/${question.id} : « ${question.music.artist} — ${question.music.title} » déjà utilisé dans ${first}`)
      else seen.set(key, `${quiz.id}/${question.id}`)
    }
  }
  return errors
}

// Blind test avec un niveau : toutes ses questions à la difficulté de ce niveau (Impossible : 4). « Tous niveaux »
// (mixed) : exactement ces 10 difficultés, dans cet ordre (du plus facile au plus pointu).
const LEVEL_DIFFICULTY: Record<Exclude<DifficultyLevel, 'mixed'>, number> = { easy: 1, medium: 2, hard: 3, impossible: 4 }
const MIXED_DIFFICULTIES = [1, 1, 2, 2, 2, 3, 3, 3, 4, 4]

function levelCoherenceErrors(): string[] {
  return quizzes.flatMap(({ quiz }) => {
    if (quiz.gameType !== 'blindTest' || quiz.level === undefined) return []
    if (quiz.level === 'mixed') {
      const difficulties = quiz.questions.map((question) => question.difficulty)
      return difficulties.join() === MIXED_DIFFICULTIES.join() ? [] : [`${quiz.id} : niveau mixed, difficultés attendues ${MIXED_DIFFICULTIES.join(', ')} (reçu ${difficulties.join(', ')})`]
    }
    const expected = LEVEL_DIFFICULTY[quiz.level]
    const off = quiz.questions.filter((question) => question.difficulty !== expected).map((question) => question.id)
    return off.length > 0 ? [`${quiz.id} : niveau ${quiz.level}, difficulté ${expected} attendue pour ${off.join(', ')}`] : []
  })
}

// Blind tests figés (content/frozen-blind-tests.json, écrit par scripts/blind-tests/freeze.mjs) : validés par le
// développeur, leur fichier source et leurs morceaux vérifiés ne doivent plus changer. Un changement voulu se refait
// par freeze.mjs, jamais en modifiant l'empreinte à la main.
function frozenErrors(): string[] {
  const path = join(contentDir, 'frozen-blind-tests.json')
  if (!existsSync(path)) return []
  const { hashes } = JSON.parse(readFileSync(path, 'utf8')) as { hashes: Record<string, string> }
  return Object.entries(hashes).flatMap(([id, hash]) => {
    const entry = quizzes.find(({ quiz }) => quiz.id === id)
    if (!entry) return [`${id} : blind test figé, fichier introuvable`]
    return frozenHash(entry.quiz, readMusicCheck(id)) === hash ? [] : [`${id} : blind test figé modifié (source ou morceaux vérifiés) ; si c'est voulu : node scripts/blind-tests/freeze.mjs ${id}`]
  })
}

// Caractères du contenu affiché absents d'une police de l'écran (TV, site des joueurs, appli) : ils
// s'afficheraient dans une police de secours (« Ernő » sur la TV). Polices lues dans receiver/ et app/.
function fontErrors(): string[] {
  const fonts = displayedFonts()
  const missingFonts = fonts.filter((font) => font.isMissing).map((font) => font.label)
  if (missingFonts.length > 0) {
    return [`polices introuvables (npm install dans receiver/ et app/) : ${missingFonts.join(', ')}`]
  }
  return quizzes.flatMap(({ quiz }) =>
    displayedTexts(quiz as unknown as Record<string, unknown>).flatMap(({ where, text }) =>
      missingGlyphs(text, fonts).map(({ char, fonts: lacking }) => {
        const code = char.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')
        return `${quiz.id}/${where} : « ${char} » (U+${code}) absent de ${lacking.join(', ')} — « ${text} »`
      }),
    ),
  )
}

// Dossier d'un fichier : celui de son type de jeu (content/quizzes/quiz/, bluff/, blind-test/), jamais la racine.
function folderErrors(): string[] {
  return quizzes.flatMap(({ fileName, folder, quiz }) => {
    const expected = GAME_TYPE_DIRS[(quiz.gameType ?? 'quiz') as keyof typeof GAME_TYPE_DIRS]
    return folder === expected ? [] : [`${fileName} : à ranger dans content/quizzes/${expected}/ (gameType ${quiz.gameType ?? 'quiz'}), trouvé dans ${folder ? `${folder}/` : 'la racine'}`]
  })
}

const allErrors = [
  ...quizzes.flatMap(({ fileName, quiz }) => quizErrors(quiz, fileName).map((error) => `${fileName} : ${error}`)),
  ...folderErrors(),
  ...featuredRankErrors(),
  ...duplicateTrackErrors(),
  ...levelCoherenceErrors(),
  ...blindTestVarietyErrors(),
  ...featuredThemeErrors(),
  ...frozenErrors(),
  ...fontErrors(),
]
if (allErrors.length > 0) {
  console.error(`Contenu invalide, aucun fichier généré :\n- ${allErrors.join('\n- ')}`)
  process.exit(1)
}

// Avertissements (n'empêchent pas l'import) : questions à revoir pour la Réponse libre, leurres de Bluff
// très ressemblants à la vraie réponse.
for (const { quiz } of quizzes) {
  const warnings = freeAnswerWarnings(quiz)
  if (warnings.length > 0) console.warn(`⚠ ${quiz.id}, Réponse libre :\n  - ${warnings.join('\n  - ')}`)
  const bluffWarnings = quiz.gameType === 'bluff' ? quiz.questions.flatMap(bluffQuestionWarnings) : []
  if (bluffWarnings.length > 0) console.warn(`⚠ ${quiz.id}, Bluff :\n  - ${bluffWarnings.join('\n  - ')}`)
}

// Blind tests : même titre (sans précisions entre parenthèses), tous artistes confondus, parmi les bonnes réponses de
// tests différents. Souvent deux chansons différentes (« Saturday Night » de Whigfield et de T-Connection), parfois une
// reprise (« Play That Funky Music » de Vanilla Ice et de Wild Cherry, retirée le 2 novembre 2026) : à relire.
function sameTitleWarnings(): string[] {
  const byTitle = new Map<string, string[]>()
  for (const { quiz } of quizzes.filter(({ quiz }) => quiz.gameType === 'blindTest')) {
    for (const question of quiz.questions) {
      const option = realTracks(question as SourceQuestion)[question.correctIndex]
      const owners = byTitle.get(optionTitleKey(option)) ?? []
      byTitle.set(optionTitleKey(option), [...owners, `${quiz.id}/${question.id} « ${option} »`])
    }
  }
  return [...byTitle.values()].filter((owners) => new Set(owners.map((owner) => owner.split('/')[0])).size > 1).map((owners) => owners.join(' ; '))
}
const sameTitles = sameTitleWarnings()
if (sameTitles.length > 0) console.warn(`⚠ Blind tests, même titre en bonne réponse de plusieurs tests (reprise ?) :\n  - ${sameTitles.join('\n  - ')}`)

// Blind test dont un morceau n'est pas encore vérifié : exclu de l'import, avec la liste de ce qui manque.
const pending = quizzes.map(({ quiz }) => ({ quiz, issues: musicIssues(quiz, 'pending') }))
const imported = pending.filter(({ issues }) => issues.length === 0).map(({ quiz }) => ({ quiz }))
for (const { quiz, issues } of pending.filter(({ issues }) => issues.length > 0)) {
  console.warn(`⚠ ${quiz.id} non importé, morceaux à vérifier :\n  - ${issues.join('\n  - ')}`)
}

const summaries = Object.fromEntries(imported.map(({ quiz }) => [quiz.id, toSummary(quiz, typeof featuredTheme === 'string' ? featuredTheme : null)]))
const questions = Object.fromEntries(imported.map(({ quiz }) => [quiz.id, toQuestions(quiz)]))

mkdirSync(outputDir, { recursive: true })
writeFileSync(join(outputDir, 'quizzes.json'), `${JSON.stringify(summaries, null, 2)}\n`)
writeFileSync(join(outputDir, 'questions.json'), `${JSON.stringify(questions, null, 2)}\n`)

for (const { quiz } of imported) {
  const note = quiz.reviewStatus ? ` [${quiz.reviewStatus}]` : ''
  console.log(`✓ ${quiz.id} : ${quiz.questions.length} questions, ${summaries[quiz.id].difficultyLabel}${note}`)
}
console.log(`Fichiers écrits dans ${outputDir} :`)
console.log('  quizzes.json   → importer sur le nœud /quizzes')
console.log('  questions.json → importer sur le nœud /questions')
console.log('Ne jamais importer à la racine de la base : cela effacerait les parties en cours.')
