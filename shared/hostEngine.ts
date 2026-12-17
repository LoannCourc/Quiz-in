import { extractOf } from './audioPlayback'
import { bluffRevealData, buildVoteChoices, isBluffQuestion, voteDeadline, writingDeadline } from './bluff'
import { voteChoiceTexts } from './bluffStyle'
import {
  ALL_ANSWERED_DELAY_S,
  CORRECT_ANSWER_POINTS,
  MAX_PLAYERS,
  QUESTIONS_PER_GAME,
  REVEAL_GRACE_MS,
  STARTING_DURATION_S,
  TRANSITION_LOCK_MAX_MS,
} from './constants'
import { drawEligiblePlayers, drawOrderFor, isDrawQuestion, wordLetterCount } from './drawGame'
import { gameQuestionCount, MAX_QUESTIONS_PER_GAME } from './questionPool'
import { drawAllFoundAt, drawResults, isDrawRoundAbandoned } from './drawGuess'
import { canDeleteAbandonedGame } from './hostAbsence'
import {
  acceptedParts,
  groupFreeAnswers,
  matchFreeAnswer,
  publicFreeAnswerGroups,
  resultOf,
  type AcceptedParts,
  type ValidationDecisions,
} from './freeAnswers'
import { hasRankingStep, hasValidationPhase, isAwaitingHost, isUntimedPhase, nextPhase, questionDurationS, revealDurationS, skipsRankingStep } from './gameFlow'
import { canLaunchGame, connectedPlayerIds } from './players'
import { computeRanks } from './ranking'
import { computePoints } from './scoring'
import { nextStreak } from './streak'
import { isTvPresent } from './tvPresence'
import { frozenPointsPaths, isImageCancelled, isImageGame, isZoomQuestion, tvImagesFor, zoomResults, zoomTeamResults } from './zoomGame'
import {
  activeTeams,
  teamCountOf,
  teamLaunchRefusal,
  teamPresenceSnapshot,
  teamQuestionPoints,
  teamStandings,
  type TeamRefusal,
} from './teams'
import type {
  Answer,
  AnswerMode,
  BluffQuestion,
  ChoiceOptions,
  DrawQuestion,
  GameQuestion,
  GameStatus,
  PlayerId,
  PlayerResult,
  PublicQuestion,
  Question,
  Reveal,
  Session,
  SessionSettings,
  TeamId,
} from './types'

// Moteur de partie de l'hôte (spec 5 et 6), sans Firebase ni React : chaque fonction lit la
// session telle que l'hôte la reçoit et renvoie le contenu d'UN SEUL update() multi-chemins
// (chemins relatifs à sessions/{code}). Rien n'est gardé en mémoire : la partie peut toujours
// reprendre à partir de la session stockée.

// Chemin relatif à sessions/{code} → valeur (null efface le chemin).
export type SessionUpdate = Record<string, unknown>

// Questions de la partie, dans l'ordre reçu (questions déjà validées) : limit (10 par défaut, nombre choisi
// pour un ensemble de quiz, ou partie courte de développement), jamais plus que MAX_QUESTIONS_PER_GAME.
export function selectGameQuestions<T extends GameQuestion>(questions: readonly T[], limit = QUESTIONS_PER_GAME): T[] {
  return questions.slice(0, Math.max(0, Math.min(limit, MAX_QUESTIONS_PER_GAME)))
}

// Blind test : adresses temporaires des extraits, par identifiant de question, fournies par l'hôte
// (récupérées auprès de la source audio, renouvelées avant expiration).
export type AudioUrls = Readonly<Record<string, string>>

// Question publiée pendant QUESTION : jamais correctIndex, acceptedAnswers ni explanation.
// En Réponse libre, les propositions ne sont pas envoyées (elles contiennent la bonne réponse) ;
// un blind test publie ce qu'il faut écrire (ask : titre, artiste ou les deux).
// Blind test : seulement l'adresse de l'extrait, jamais l'identifiant, le titre ni l'artiste.
// Bluff : l'énoncé seul (les choix sont publiés au début du vote, sans la vraie réponse désignée).
export function toPublicQuestion(question: GameQuestion, answerMode: AnswerMode, audioUrl?: string): PublicQuestion {
  // Dessine-moi : jamais le mot ; la catégorie seule (indice public, décision D5).
  if (isDrawQuestion(question)) {
    return { text: question.category, difficulty: question.difficulty, timeLimit: questionDurationS(answerMode, question.timeLimit) }
  }
  const published: PublicQuestion = {
    text: question.text,
    difficulty: question.difficulty,
    timeLimit: questionDurationS(answerMode, question.timeLimit),
  }
  if (isBluffQuestion(question)) return question.example === undefined ? published : { ...published, example: question.example }
  if (answerMode === 'choice') published.options = [...question.options] as ChoiceOptions
  if (answerMode === 'free' && question.music && question.ask) published.ask = question.ask
  if (question.music && audioUrl) published.audio = { url: audioUrl, ...extractOf(question.music, published.timeLimit) }
  return published
}

// Parties justes d'une réponse selon la correction automatique (en Réponse libre, blind test « both » :
// titre et artiste séparément).
function autoParts(question: Question, answer: Answer, answerMode: AnswerMode): AcceptedParts {
  if (answerMode === 'choice') return { main: typeof answer.value === 'number' && answer.value === question.correctIndex }
  if (typeof answer.value !== 'string') return { main: false }
  return acceptedParts(matchFreeAnswer(question, answer), answer)
}

// Réponse corrigée à la fin de la question : résultat automatique, et points d'une réponse
// entièrement juste (pour une réponse acceptée plus tard par l'hôte, en Contrôle).
export interface GradedAnswer extends PlayerResult {
  fullPoints: number
}

// Correction et points d'une réponse. Le temps restant se mesure sur l'heure du serveur :
// phaseEndsAt (fin de la question) moins submittedAt (écrit par le serveur).
export function gradeAnswer(
  question: Question,
  answer: Answer,
  settings: { answerMode: AnswerMode; speedBonus: boolean },
  phaseEndsAt: number,
): GradedAnswer {
  const fullPoints = computePoints({
    correct: true,
    speedBonus: settings.speedBonus,
    remainingMs: phaseEndsAt - answer.submittedAt,
    durationMs: questionDurationS(settings.answerMode, question.timeLimit) * 1000,
  })
  return { ...resultOf(autoParts(question, answer, settings.answerMode), fullPoints), fullPoints }
}

function publicResult({ correct, points, partial, parts }: PlayerResult): PlayerResult {
  return { correct, points, ...(partial && { partial }), ...(parts && { parts }) }
}

// Après la validation (Contrôle) : correction écrite à la fin de la question, revue par l'hôte.
// Une réponse sans fullPoints (écrite par une version précédente) vaut 100 points sans bonus.
function validatedResult(question: Question, answer: Answer, decisions: ValidationDecisions): PlayerResult {
  if (typeof answer.value !== 'string') return { correct: false, points: 0 }
  const parts = acceptedParts(matchFreeAnswer(question, answer), answer, decisions)
  return resultOf(parts, answer.fullPoints ?? CORRECT_ANSWER_POINTS)
}

export interface RevealResult {
  reveal: Reveal
  // Résultat de chaque joueur ayant répondu à la question courante.
  results: Record<PlayerId, PlayerResult>
  // Score total et rang de chaque joueur après cette question.
  scores: Record<PlayerId, number>
  ranks: Record<PlayerId, number>
}

// Score = somme des points stockés pour les questions précédentes (answers, bluffPoints en Bluff, drawPoints
// en Dessine-moi),
// plus ceux de la question révélée : rejouer la révélation ne compte jamais deux fois les mêmes points.
function totalScore(session: Session, playerId: PlayerId, current: PlayerResult | undefined): number {
  let total = current?.points ?? 0
  for (let index = 0; index < session.currentIndex; index++) {
    total +=
      session.answers?.[index]?.[playerId]?.points ?? session.bluffPoints?.[index]?.[playerId] ?? session.drawPoints?.[index]?.[playerId] ?? 0
  }
  return total
}

function withScores(session: Session, reveal: Reveal, results: Record<PlayerId, PlayerResult>): RevealResult {
  const scores = Object.fromEntries(Object.keys(session.players).map((id) => [id, totalScore(session, id, results[id])]))
  return { reveal, results, scores, ranks: computeRanks(scores) }
}

// Bluff : révélation de la question courante (vraie réponse, choix avec auteurs et votants, points).
export function buildBluffReveal(question: BluffQuestion, session: Session): RevealResult {
  const { choices, results } = bluffRevealData(session)
  const reveal: Reveal = { correctAnswer: question.answer, stats: { bluffChoices: choices }, results }
  if (question.explanation) reveal.explanation = question.explanation
  return withScores(session, reveal, results)
}

// Résultat de chaque joueur ayant répondu : correction automatique à la fin de la question, ou,
// après une validation (decisions fourni), correction écrite à la fin de la question revue par l'hôte.
function questionResults(
  question: Question,
  session: Session,
  decisions?: ValidationDecisions,
): Record<PlayerId, PlayerResult> {
  if (isImageGame(session.settings)) return zoomResults(question, session)
  const answers = session.answers?.[session.currentIndex] ?? {}
  const results: Record<PlayerId, PlayerResult> = {}
  for (const playerId of Object.keys(session.players)) {
    const answer = answers[playerId]
    if (!answer) continue
    results[playerId] = decisions
      ? validatedResult(question, answer, decisions)
      : publicResult(gradeAnswer(question, answer, session.settings, session.phaseEndsAt))
  }
  return results
}

// Révélation de la question courante : bonne réponse, répartition (Choix multiples) ou groupes de
// réponses filtrés (Réponse libre), résultats, scores et rangs. Tous les joueurs sont classés, y
// compris les déconnectés (ils gardent leur score, spec 6.6). decisions : après une validation.
export function buildReveal(question: Question, session: Session, decisions?: ValidationDecisions): RevealResult {
  const { answerMode } = session.settings
  const answers = session.answers?.[session.currentIndex] ?? {}
  const playerIds = Object.keys(session.players)
  const results = questionResults(question, session, decisions)
  const answered = Object.entries(answers).filter(([playerId]) => playerId in session.players)

  const reveal: Reveal = {
    correctAnswer: question.options[question.correctIndex],
    stats:
      answerMode === 'choice'
        ? { choiceCounts: question.options.map((_, index) => answered.filter(([, a]) => a.value === index).length) }
        : {
            freeAnswers: publicFreeAnswerGroups(
              groupFreeAnswers(question, answers, playerIds),
              results,
              decisions?.hidden,
            ),
          },
    results,
  }
  if (question.explanation) reveal.explanation = question.explanation
  if (question.music) {
    const { title, artist, source } = question.music
    reveal.music = { title, artist, source }
  }
  // Image dézoomée : crédit, et mauvaises lettres de chaque équipe (écran de résultat du téléphone).
  if (question.image) reveal.image = question.image.credit
  if (isImageGame(session.settings) && session.settings.teams) {
    const teams = gameTeams(session)
    const teamResults = zoomTeamResults(session, results, teams)
    reveal.teamErrors = Object.fromEntries(teams.map((team) => [team, teamResults[team]?.wrongLetters ?? 0]))
  }

  return withScores(session, reveal, results)
}

// Heure du serveur à laquelle l'hôte doit faire avancer la partie, ou null (LOBBY, PAUSED, END :
// seule une action de l'hôte fait avancer).
// QUESTION : fin du chrono plus une marge pour les dernières réponses, ou plus tôt si TOUS les
// joueurs connectés ont répondu (2 s après la dernière réponse, spec 5). Un joueur encore marqué
// connecté qui n'a pas répondu (présence en retard après un départ) empêche la fin anticipée :
// il ne peut que retarder la fin jusqu'au chrono, jamais l'avancer.
export function nextDeadline(session: Session): number | null {
  switch (session.status) {
    case 'reveal':
      // Pas à pas : la révélation (et le classement) attend l'hôte, aucune transition automatique.
      return isAwaitingHost(session) ? null : session.phaseEndsAt
    case 'scores':
      return isAwaitingHost(session) ? null : session.phaseEndsAt
    case 'starting':
      return session.phaseEndsAt
    case 'question':
      // Bluff : écriture des fausses réponses. Dessine-moi : fin du chrono, ou 2 s après que tous ont trouvé.
      if (session.settings.answerMode === 'bluff') return writingDeadline(session)
      if (session.settings.answerMode === 'draw') return drawDeadline(session)
      return questionDeadline(session)
    case 'vote':
      return voteDeadline(session)
    case 'lobby':
    case 'validation':
    case 'paused':
    case 'ended':
      return null
  }
}

function drawDeadline(session: Session): number {
  const timeUp = session.phaseEndsAt + REVEAL_GRACE_MS
  return Math.min(timeUp, drawAllFoundAt(session) ?? timeUp)
}

function questionDeadline(session: Session): number {
  const timeUp = session.phaseEndsAt + REVEAL_GRACE_MS
  const connected = connectedPlayerIds(session.players)
  const answers = session.answers?.[session.currentIndex] ?? {}
  if (connected.length === 0 || !connected.every((id) => answers[id] !== undefined)) return timeUp
  const lastAnswerAt = Math.max(...connected.map((id) => answers[id].submittedAt))
  return Math.min(timeUp, lastAnswerAt + ALL_ANSWERED_DELAY_S * 1000)
}

// État attendu par une transition : si la session a déjà changé (transition rejouée, autre
// appareil), la transition est ignorée.
export interface ExpectedPhase {
  status: GameStatus
  currentIndex: number
}

function phaseTimes(nowServer: number, durationS: number | null): SessionUpdate {
  return { phaseStartedAt: nowServer, phaseEndsAt: durationS === null ? 0 : nowServer + durationS * 1000 }
}

// Contenu de l'update qui fait passer à l'état suivant (STARTING → QUESTION → [VALIDATION →] REVEAL
// → SCORES → QUESTION suivante ou END), ou null si la session n'est plus dans l'état attendu ou si
// aucune transition automatique n'existe. questions : questions de la partie (selectGameQuestions).
// audioUrls : adresses des extraits (blind test seulement). decisions : décisions de l'hôte, pour
// la sortie de VALIDATION (voir validateUpdate).
export function transitionUpdate(
  session: Session,
  questions: readonly GameQuestion[],
  expected: ExpectedPhase,
  nowServer: number,
  audioUrls: AudioUrls = {},
  decisions: ValidationDecisions = {},
  random: () => number = Math.random,
): SessionUpdate | null {
  if (session.status !== expected.status || session.currentIndex !== expected.currentIndex) return null
  const { answerMode } = session.settings
  const questionCount = session.questionCount ?? questions.length
  const suspense = session.settings.suspense === true
  // Question qui démarre ensuite : la suivante après le classement, ou après la révélation quand il n'y a
  // pas de classement intermédiaire (Suspense, Dessine-moi).
  const isBeforeNextQuestion = session.status === 'scores' || (session.status === 'reveal' && skipsRankingStep(session.settings))
  const upcoming = questions[isBeforeNextQuestion ? session.currentIndex + 1 : session.currentIndex]
  const context = {
    answerMode,
    currentIndex: session.currentIndex,
    questionCount,
    stepByStep: session.settings.stepByStep === true,
    suspense,
    validation: hasValidationPhase(session.settings),
    choiceCount: session.currentQuestion?.choices?.length,
  }
  const phase = nextPhase(session.status, context, upcoming?.timeLimit)
  if (!phase || session.status === 'lobby') return null

  const base = { status: phase.status, currentIndex: phase.currentIndex, ...phaseTimes(nowServer, phase.durationS) }
  switch (phase.status) {
    case 'question': {
      const question = questions[phase.currentIndex]
      if (!question) return null
      // reveal est effacé au passage à la question suivante (spec 7).
      const published = {
        ...base,
        currentQuestion: toPublicQuestion(question, answerMode, audioUrls[question.id]),
        reveal: null,
        ...clearNextAudio(session),
        ...tvImagePaths(session, questions, [phase.currentIndex], questionCount),
      }
      return isDrawQuestion(question) ? { ...published, ...drawRoundPaths(session, question, phase.currentIndex) } : published
    }
    case 'vote': {
      // Bluff : choix publiés sans auteur ni type ; auteurs et index de chacun gardés pour la suite.
      const question = questions[session.currentIndex]
      if (!question || !isBluffQuestion(question)) return null
      return { ...base, ...votePaths(session, question, random) }
    }
    case 'validation': {
      // Correction automatique écrite dès la fin de la question (Rapidité calculée sur cette fin).
      const question = questions[session.currentIndex]
      if (!question || isBluffQuestion(question) || isDrawQuestion(question)) return null
      return { ...base, ...gradingPaths(session, question), ...teamPresencePaths(session) }
    }
    case 'reveal': {
      const question = questions[session.currentIndex]
      if (!question) return null
      // Dessine-moi : le mot, le dessin reste affiché, les points ; annulée si le dessinateur est parti.
      if (isDrawQuestion(question)) return { ...base, ...drawRevealPaths(session, question, isDrawRoundAbandoned(session)) }
      if (isBluffQuestion(question)) {
        const result = buildBluffReveal(question, session)
        return { ...base, ...revealPaths(session, result), ...teamPresencePaths(session), ...teamPaths(session, result.results) }
      }
      const reviewed = session.status === 'validation' ? decisions : undefined
      const result = buildReveal(question, session, reviewed)
      // Joueurs comptés pour les équipes : figés à la fin de la question (avant une validation éventuelle).
      const presence = reviewed ? {} : teamPresencePaths(session)
      const next = nextAudioPaths(session, questions, answerMode, audioUrls)
      const images = imageRevealPaths(session, questions, questionCount)
      return { ...base, ...revealPaths(session, result), ...presence, ...teamPaths(session, result.results), ...next, ...images }
    }
    case 'starting':
      // Pas à pas, 3-2-1 avant la question suivante : rien de la question précédente, rien de la suivante.
      return { ...base, currentQuestion: null, reveal: null }
    case 'ended':
      return { ...base, currentQuestion: null, reveal: null, ...clearNextAudio(session), ...clearTvImages(session) }
    default:
      return base
  }
}

// Blind test : extrait de la question suivante, publié dès la révélation pour que la TV le précharge pendant
// le classement (champ lu par la TV seule, voir Session.nextAudio). Mêmes adresse, début et durée que ceux
// que publiera la question : la TV reconnaît l'extrait préchargé à son adresse. Rien à publier : effacé.
function nextAudioPaths(session: Session, questions: readonly GameQuestion[], answerMode: AnswerMode, audioUrls: AudioUrls): SessionUpdate {
  const next = questions[session.currentIndex + 1]
  const audio = next ? toPublicQuestion(next, answerMode, audioUrls[next.id]).audio : undefined
  return audio ? { nextAudio: audio } : clearNextAudio(session)
}

// nextAudio effacé seulement s'il existe : une partie sans blind test n'écrit jamais ce champ (une TV ou des
// règles plus anciennes ne sont pas concernées).
function clearNextAudio(session: Session): SessionUpdate {
  return session.nextAudio ? { nextAudio: null } : {}
}

// Image dézoomée (spec 23) : images envoyées à la TV, celles de ces numéros seulement. Rien pour un autre jeu :
// des règles ou une TV plus anciennes ne sont pas concernées.
function tvImagePaths(session: Session, questions: readonly GameQuestion[], indexes: readonly number[], questionCount: number): SessionUpdate {
  return isImageGame(session.settings) ? { tvImages: tvImagesFor(questions, indexes, questionCount) } : {}
}

function clearTvImages(session: Session): SessionUpdate {
  return session.tvImages ? { tvImages: null } : {}
}

// Révélation : l'image suivante part tout de suite vers la TV, qui la prépare pendant le classement. Séries
// d'avant gardées, au cas où l'hôte annule l'image après coup.
function imageRevealPaths(session: Session, questions: readonly GameQuestion[], questionCount: number): SessionUpdate {
  if (!isImageGame(session.settings)) return {}
  const index = session.currentIndex
  const streakBefore = Object.fromEntries(Object.entries(session.players).map(([id, player]) => [id, player.streak ?? 0]))
  return { ...tvImagePaths(session, questions, [index, index + 1], questionCount), streakBefore }
}

// État où l'image en cours peut être annulée : jusqu'au départ de la suivante. En pause, l'état interrompu.
function cancellableStatus(session: Session): 'question' | 'reveal' | 'scores' | null {
  if (!isImageGame(session.settings) || isImageCancelled(session)) return null
  const status = session.status === 'paused' ? session.pausedFrom : session.status
  return status === 'question' || status === 'reveal' || status === 'scores' ? status : null
}

// « Annuler l'image » (spec 23) : personne n'y marque de points, elle ne compte ni dans les séries ni dans le
// nombre d'images. Une image de réserve allonge la partie d'un numéro (elle se joue à la fin) ; sans réserve, la
// partie compte une image de moins. Un numéro n'est jamais réutilisé : les téléphones retiennent la réponse
// donnée à chacun.
// Pendant la question : réponse montrée tout de suite. En pause : la partie reste en pause, sur cette réponse.
// Après la révélation : même écran ; points, classement et séries remis comme avant l'image.
export function imageCancelUpdate(session: Session, questions: readonly GameQuestion[], nowServer: number): SessionUpdate | null {
  const status = cancellableStatus(session)
  const index = session.currentIndex
  const question = questions[index]
  if (!status || !question || !isZoomQuestion(question)) return null
  const previousCount = session.questionCount ?? questions.length
  const questionCount = Math.max(previousCount, Math.min(questions.length, previousCount + 1))
  const reveal: Reveal = { correctAnswer: question.options[question.correctIndex], image: question.image.credit, stats: {}, results: {} }
  const { scores, ranks } = withScores(session, reveal, {})
  const update: SessionUpdate = {
    ...(status === 'question' && cancelledPhasePaths(session, nowServer)),
    reveal,
    [`cancelledImages/${index}`]: true,
    [`answers/${index}`]: null,
    [`answeredBy/${index}`]: null,
    ...(questionCount !== previousCount && { questionCount }),
    ...tvImagePaths(session, questions, [index, index + 1], questionCount),
    ...teamPaths(session, {}),
  }
  for (const playerId of Object.keys(session.players)) {
    update[`players/${playerId}/score`] = scores[playerId]
    update[`players/${playerId}/rank`] = ranks[playerId]
    // Pendant la question, les séries n'ont pas encore bougé.
    if (status !== 'question') update[`players/${playerId}/streak`] = session.streakBefore?.[playerId] ?? 0
  }
  return update
}

// Image annulée pendant la question : passage à la révélation, ou pause gardée avec la révélation à reprendre.
function cancelledPhasePaths(session: Session, nowServer: number): SessionUpdate {
  const durationS = isUntimedPhase({ status: 'reveal', settings: session.settings }) ? null : revealDurationS(session.settings.answerMode)
  const times = phaseTimes(nowServer, durationS)
  if (session.status !== 'paused') return { status: 'reveal', ...times }
  return { ...times, pausedFrom: 'reveal', remainingMs: (durationS ?? 0) * 1000 }
}

// Dessine-moi, réponse de la manche : le mot (celui du dessinateur, qui a pu en changer), les points des
// devineurs qui ont trouvé et du dessinateur ; manche annulée : aucun point (spec 19). Pas de série.
function drawRevealPaths(session: Session, question: DrawQuestion, cancelled: boolean): SessionUpdate {
  const results = cancelled ? {} : drawResults(session)
  const word = session.drawSecret?.word ?? question.word
  const reveal: Reveal = { correctAnswer: word, stats: cancelled ? { drawCancelled: true } : {}, results }
  return {
    ...revealPaths(session, withScores(session, reveal, results)),
    ...teamPresencePaths(session),
    ...teamPaths(session, results),
    drawSecret: null,
  }
}

const PHASE_PATHS: readonly string[] = ['status', 'currentIndex', 'phaseStartedAt', 'phaseEndsAt']

// Dessine-moi : l'hôte annule la manche en cours (décision D8) : réponse tout de suite, aucun point, et le
// dessin effacé de la base (la TV et les téléphones ne le montrent plus, même à la réponse).
export function drawCancelUpdate(session: Session, questions: readonly GameQuestion[], nowServer: number): SessionUpdate | null {
  const question = questions[session.currentIndex]
  if (session.status !== 'question' || !question || !isDrawQuestion(question)) return null
  const expected = { status: session.status, currentIndex: session.currentIndex }
  const transition = transitionUpdate(session, questions, expected, nowServer)
  if (!transition) return null
  // De la transition normale, seuls l'état et ses heures : ses points ne doivent pas être écrits.
  const phase = Object.fromEntries(Object.entries(transition).filter(([path]) => PHASE_PATHS.includes(path)))
  return { ...phase, ...drawRevealPaths(session, question, true), drawing: null }
}

// Dessine-moi, début d'une manche : dessinateur (ordre tiré au lancement), mot pour lui seul, dessin de
// la manche précédente effacé.
function drawRoundPaths(session: Session, question: DrawQuestion, round: number): SessionUpdate {
  const drawer = session.drawOrder?.[round] ?? null
  return {
    drawTurn: drawer && { drawer, round, wordLength: wordLetterCount(question.word), category: question.category },
    drawSecret: drawer && { word: question.word, category: question.category },
    drawing: null,
    drawGuess: null,
    drawHint: null,
    drawFound: null,
    drawWordChange: null,
  }
}

// Bluff, début du vote : choix mélangés publiés dans currentQuestion (textes seuls, réponses du jeu au style de la
// manche, shared/bluffStyle.ts) ; textes d'origine, types et auteurs gardés par l'hôte (bluffChoices, révélation) ; index de son propre choix pour chaque auteur (bluffOwn, lisible
// par lui seul : son écran le grise et les règles refusent ce vote).
function votePaths(session: Session, question: BluffQuestion, random: () => number): SessionUpdate {
  const index = session.currentIndex
  const { choices, own } = buildVoteChoices(question, session, random)
  return {
    'currentQuestion/choices': voteChoiceTexts(choices),
    [`bluffChoices/${index}`]: choices,
    [`bluffOwn/${index}`]: Object.keys(own).length > 0 ? own : null,
  }
}

// Groupe : joueurs comptés pour les équipes à la fin de la question (connectés et dans une équipe).
function teamPresencePaths(session: Session): SessionUpdate {
  if (!session.settings.teams) return {}
  return { [`teamPresence/${session.currentIndex}`]: teamPresenceSnapshot(session.players) }
}

function gameTeams(session: Session): TeamId[] {
  return activeTeams(teamCountOf(session.settings, Object.keys(session.players).length))
}

// Groupe : points d'équipe de la question (moyenne des joueurs comptés), puis score et rang de
// chaque équipe, recalculés depuis le début : rejouer la révélation ne compte rien deux fois.
function teamPaths(session: Session, results: Record<PlayerId, PlayerResult>): SessionUpdate {
  if (!session.settings.teams) return {}
  const index = session.currentIndex
  const teams = gameTeams(session)
  const presence = session.teamPresence?.[index] ?? teamPresenceSnapshot(session.players)
  const points = isImageGame(session.settings)
    ? zoomTeamPoints(session, results, teams)
    : teamQuestionPoints(session.players, presence, results, teams)
  const standings = teamStandings({ ...session.teamPoints, [index]: points }, teams, index)
  const update: SessionUpdate = { [`teamPoints/${index}`]: points }
  for (const team of teams) update[`teams/${team}`] = standings[team]
  return update
}

// Image dézoomée : meilleure réponse de chaque équipe, réduite par ses mauvaises lettres (spec 23), pas une moyenne.
function zoomTeamPoints(session: Session, results: Record<PlayerId, PlayerResult>, teams: readonly TeamId[]): Partial<Record<TeamId, number>> {
  const teamResults = zoomTeamResults(session, results, teams)
  return Object.fromEntries(teams.map((team) => [team, teamResults[team]?.points ?? 0]))
}

// « Valider » (Contrôle) : révélation avec les décisions de l'hôte, ou null hors de VALIDATION.
export function validateUpdate(
  session: Session,
  questions: readonly Question[],
  decisions: ValidationDecisions,
  nowServer: number,
): SessionUpdate | null {
  if (session.status !== 'validation') return null
  const expected = { status: session.status, currentIndex: session.currentIndex }
  return transitionUpdate(session, questions, expected, nowServer, {}, decisions)
}

function resultPaths(session: Session, playerId: PlayerId, result: PlayerResult): SessionUpdate {
  const path = `answers/${session.currentIndex}/${playerId}`
  return {
    [`${path}/correct`]: result.correct,
    [`${path}/points`]: result.points,
    [`${path}/partial`]: result.partial ?? null,
  }
}

// Fin de la question avec Contrôle : correction automatique et points d'une réponse entièrement juste.
function gradingPaths(session: Session, question: Question): SessionUpdate {
  const answers = session.answers?.[session.currentIndex] ?? {}
  const update: SessionUpdate = {}
  for (const playerId of Object.keys(session.players)) {
    const answer = answers[playerId]
    if (!answer) continue
    const graded = gradeAnswer(question, answer, session.settings, session.phaseEndsAt)
    Object.assign(update, resultPaths(session, playerId, graded))
    update[`answers/${session.currentIndex}/${playerId}/fullPoints`] = graded.fullPoints
  }
  return update
}

// Points de la question : dans answers, ou dans bluffPoints en Bluff (un joueur peut y marquer des
// points sans avoir voté, grâce à sa proposition).
function revealPaths(session: Session, { reveal, results, scores, ranks }: RevealResult): SessionUpdate {
  const update: SessionUpdate = { reveal }
  const { answerMode } = session.settings
  for (const [playerId, result] of Object.entries(results)) {
    if (answerMode === 'bluff') update[`bluffPoints/${session.currentIndex}/${playerId}`] = result.points
    else if (answerMode === 'draw') update[`drawPoints/${session.currentIndex}/${playerId}`] = result.points
    else Object.assign(update, resultPaths(session, playerId, result))
  }
  for (const playerId of Object.keys(scores)) {
    update[`players/${playerId}/score`] = scores[playerId]
    update[`players/${playerId}/rank`] = ranks[playerId]
    // Série (spec 18) : d'après le résultat de la question, juste ou validé par l'hôte. Pas en Dessine-moi.
    if (answerMode === 'draw') continue
    const player = session.players[playerId]
    update[`players/${playerId}/streak`] = nextStreak(player?.streak, results[playerId], player?.connected === true)
  }
  return update
}

// Blind test : republie l'adresse renouvelée de l'extrait en cours (question, révélation ou pause,
// par exemple à la reprise après une longue pause) et de l'extrait suivant déjà publié (nextAudio), ou null
// s'il n'y a rien à changer.
export function audioUrlUpdate(
  session: Session,
  questions: readonly GameQuestion[],
  audioUrls: AudioUrls,
): SessionUpdate | null {
  const update: SessionUpdate = {}
  const published = session.currentQuestion?.audio
  const question = questions[session.currentIndex]
  const url = question ? audioUrls[question.id] : undefined
  if (published && url && url !== published.url) update['currentQuestion/audio/url'] = url
  const next = questions[session.currentIndex + 1]
  const nextUrl = next ? audioUrls[next.id] : undefined
  if (session.nextAudio && nextUrl && nextUrl !== session.nextAudio.url) update['nextAudio/url'] = nextUrl
  return Object.keys(update).length > 0 ? update : null
}

export type LaunchRefusal =
  | 'notLobby'
  | 'notEnoughPlayers'
  | 'tooManyPlayers'
  | 'noQuestions'
  | 'blindTestDisabled'
  | 'audioUnavailable'
  // Image dézoomée : jeu fermé à distance, aucune TV pour montrer les images, ou pas assez d'images lisibles.
  | 'zoomDisabled'
  | 'tvMissing'
  | 'notEnoughImages'
  | TeamRefusal

// Blind test : interrupteur à distance (BLIND_TEST_ENABLED_PATH) et adresses des extraits.
export interface LaunchAudio {
  enabled: boolean
  urls: AudioUrls
}

export type LaunchResult = { ok: true; update: SessionUpdate } | { ok: false; reason: LaunchRefusal }

// Ordre des dessinateurs au lancement : rotation (drawOrderFor), ou un seul dessinateur répété.
function drawOrderOf(session: Session, rounds: number, random: () => number, singleDrawer: boolean): PlayerId[] {
  const order = drawOrderFor(session.players, rounds, random, session.settings.teams)
  return singleDrawer && order.length > 0 ? order.map(() => order[0]) : order
}

// Lancement (LOBBY → STARTING) : questionCount fixé, scores remis à zéro, réponses effacées.
// Refusé, avec la raison, si la partie ne peut pas commencer. Blind test : refusé si l'interrupteur
// est coupé ou s'il manque l'adresse d'un extrait.
export function launchUpdate(
  session: Session,
  questions: readonly GameQuestion[],
  nowServer: number,
  // Absent : le nombre de questions des réglages (gameQuestionCount).
  limit?: number,
  audio: LaunchAudio = { enabled: false, urls: {} },
  random: () => number = Math.random,
  // Dessine-moi, développement seulement : un seul dessinateur pour toutes les manches (tests à deux
  // appareils).
  singleDrawer = false,
  // Image dézoomée : interrupteur à distance (ZOOM_ENABLED_PATH).
  isZoomEnabled = false,
): LaunchResult {
  if (session.status !== 'lobby') return { ok: false, reason: 'notLobby' }
  if (!canLaunchGame(session.players)) return { ok: false, reason: 'notEnoughPlayers' }
  if (Object.keys(session.players).length > MAX_PLAYERS) return { ok: false, reason: 'tooManyPlayers' }
  const teamRefusal = teamLaunchRefusal(session)
  if (teamRefusal) return { ok: false, reason: teamRefusal }
  const isDraw = session.settings.answerMode === 'draw'
  // Dessine-moi : toutes les manches, dessinateurs à tour de rôle (drawOrderFor), l'hôte compris s'il joue ;
  // un seul dessinateur possible (l'hôte ne joue pas) : il dessine toutes les manches (spec 19).
  if (isDraw && drawEligiblePlayers(session.players).length === 0) return { ok: false, reason: 'notEnoughPlayers' }
  const requestedCount = limit ?? gameQuestionCount(session.settings)
  const gameQuestions = selectGameQuestions(questions, requestedCount)
  if (gameQuestions.length === 0) return { ok: false, reason: 'noQuestions' }
  if (isImageGame(session.settings)) {
    if (!isZoomEnabled) return { ok: false, reason: 'zoomDisabled' }
    if (!isTvPresent(session)) return { ok: false, reason: 'tvMissing' }
    // questions comprend la réserve : elle remplace aussi une image retirée du catalogue depuis le tirage.
    if (gameQuestions.length < requestedCount || !questions.every(isZoomQuestion)) return { ok: false, reason: 'notEnoughImages' }
  }
  const musicQuestions = gameQuestions.filter((question) => 'music' in question && question.music)
  if (musicQuestions.length > 0 && !audio.enabled) return { ok: false, reason: 'blindTestDisabled' }
  if (musicQuestions.some((question) => !audio.urls[question.id])) return { ok: false, reason: 'audioUnavailable' }

  const update: SessionUpdate = {
    status: 'starting',
    questionCount: gameQuestions.length,
    currentIndex: 0,
    ...phaseTimes(nowServer, STARTING_DURATION_S),
    currentQuestion: null,
    reveal: null,
    answers: null,
    answeredBy: null,
    teams: null,
    teamPoints: null,
    teamPresence: null,
    ...BLUFF_RESET,
    ...DRAW_RESET,
    ...imageReset(session),
    ...tvImagePaths(session, gameQuestions, [0], gameQuestions.length),
    drawOrder: isDraw ? drawOrderOf(session, gameQuestions.length, random, singleDrawer) : null,
  }
  for (const playerId of Object.keys(session.players)) {
    update[`players/${playerId}/score`] = 0
    update[`players/${playerId}/rank`] = 1
  }
  // Groupe : nombre d'équipes figé au lancement (les joueurs ne changent plus).
  if (session.settings.teams) {
    update['settings/teamCount'] = teamCountOf(session.settings, Object.keys(session.players).length)
  }
  return { ok: true, update }
}

// Dessine-moi : nœuds effacés au lancement et à « Changer de jeu ».
const DRAW_RESET: SessionUpdate = {
  drawOrder: null,
  drawTurn: null,
  drawSecret: null,
  drawing: null,
  drawGuess: null,
  drawHint: null,
  drawFound: null,
  drawWordChange: null,
  drawPoints: null,
}

// Image dézoomée : nœuds effacés au lancement et à « Changer de jeu », seulement s'ils existent.
function imageReset(session: Session): SessionUpdate {
  return {
    ...clearTvImages(session),
    ...(session.cancelledImages && { cancelledImages: null }),
    ...(session.streakBefore && { streakBefore: null }),
  }
}

// Bluff : nœuds effacés au lancement et à « Changer de jeu ».
const BLUFF_RESET: SessionUpdate = {
  bluffs: null,
  bluffChecks: null,
  bluffedBy: null,
  bluffChoices: null,
  bluffOwn: null,
  votes: null,
  votedBy: null,
  bluffPoints: null,
  bluffHidden: null,
}

const PAUSABLE: readonly GameStatus[] = ['starting', 'question', 'vote', 'validation', 'reveal', 'scores']

// Pause : on mémorise l'état et le temps restant de la phase (jamais négatif).
export function pauseUpdate(session: Session, nowServer: number): SessionUpdate | null {
  if (!PAUSABLE.includes(session.status)) return null
  return {
    status: 'paused',
    pausedFrom: session.status,
    remainingMs: Math.max(0, session.phaseEndsAt - nowServer),
  }
}

// Reprise : retour à l'état mémorisé, nouvelle fin = heure du serveur + temps restant.
// phaseStartedAt est décalé d'autant : la durée de la phase reste la même, donc la barre du
// téléphone et l'anneau de la TV (proportion du temps restant) reprennent au bon endroit.
// Le bonus de rapidité, lui, ne dépend que de phaseEndsAt (voir spec 6.2 pour la pause).
export function resumeUpdate(session: Session, nowServer: number): SessionUpdate | null {
  if (session.status !== 'paused' || !session.pausedFrom) return null
  // Phase sans échéance (validation, attente du Pas à pas) : elle le reste ; sinon elle
  // repartirait aussitôt.
  if (isUntimedPhase({ status: session.pausedFrom, settings: session.settings })) {
    return { status: session.pausedFrom, phaseEndsAt: 0, pausedFrom: null, remainingMs: null }
  }
  const phaseEndsAt = nowServer + (session.remainingMs ?? 0)
  return {
    status: session.pausedFrom,
    // Décalé comme la fin : la barre et l'anneau (proportion du temps restant) restent justes.
    phaseStartedAt: session.phaseStartedAt + (phaseEndsAt - session.phaseEndsAt),
    phaseEndsAt,
    pausedFrom: null,
    remainingMs: null,
    // Image dézoomée : une pause ne fait jamais gagner de points.
    ...frozenPointsPaths(session),
  }
}

// Verrou d'une transition en cours d'écriture. Une écriture hors ligne reste en attente dans
// Firebase : au-delà de TRANSITION_LOCK_MAX_MS, le verrou est relâché pour ne pas bloquer la partie.
export interface TransitionLock {
  key: string
  since: number
}

export function transitionKey(expected: ExpectedPhase): string {
  return `${expected.status}/${expected.currentIndex}`
}

export function isTransitionLocked(lock: TransitionLock | null, key: string, nowMs: number): boolean {
  return lock !== null && lock.key === key && nowMs - lock.since < TRANSITION_LOCK_MAX_MS
}

// Lecture de la partie gardée sur le téléphone (bouton « Reprendre la partie » de l'accueil) : trouvée, absente
// (lecture réussie, plus de session), ou échouée (refus, réseau, délai dépassé : on ne sait pas).
export type ResumeRead =
  | { kind: 'found'; game: { hostUid?: PlayerId; status?: GameStatus; hostLeftAt?: number; nextGameAt?: number } }
  | { kind: 'missing' }
  | { kind: 'failed' }

// resume : bouton affiché ; forget : partie certainement finie, code effacé ; delete : partie abandonnée, que
// l'hôte supprime avant d'effacer le code ; retry : doute, bouton gardé et nouvel essai (jamais d'effacement
// sur une erreur).
export type ResumeDecision = 'resume' | 'forget' | 'delete' | 'retry'

// Spec 6.6. Le bouton ne disparaît que sur une réponse certaine (lecture réussie) : session supprimée, partie
// d'un autre hôte, partie terminée sans prochain jeu en cours de choix (podium gardé pour les joueurs : rien
// n'est supprimé), ou hôte absent
// depuis plus de HOST_DISCONNECT_TIMEOUT_S (l'hôte supprime alors sa partie, comme joueurs et TV).
export function resumeDecision(read: ResumeRead, uid: PlayerId, nowServer: number): ResumeDecision {
  if (read.kind === 'failed') return 'retry'
  if (read.kind === 'missing' || read.game.hostUid !== uid) return 'forget'
  const status = read.game.status ?? 'lobby'
  if (canDeleteAbandonedGame({ status, hostLeftAt: read.game.hostLeftAt }, nowServer)) return 'delete'
  return keepsHostedCode({ status, nextGameAt: read.game.nextGameAt }) ? 'resume' : 'forget'
}

// Code de la partie gardé sur le téléphone de l'hôte (« Reprendre la partie ») : tant que le salon continue,
// y compris pendant le choix du prochain jeu (Changer de jeu) ; oublié sur l'écran de fin sans choix en cours.
export function keepsHostedCode(session: { status: GameStatus; nextGameAt?: number | null }): boolean {
  return session.status !== 'ended' || session.nextGameAt != null
}

// Écran de l'hôte qui ne peut pas lire sa partie (« Reprendre la partie », lien) : gone = partie certainement
// introuvable ou d'un autre hôte (le code gardé peut être effacé) ; connection = doute (réseau, délai, refus
// passager) : le code est gardé et l'écran propose « Réessayer ».
export type HostScreenFailure = 'gone' | 'connection'

export function hostScreenFailure(read: ResumeRead, uid: PlayerId): HostScreenFailure {
  if (read.kind === 'missing') return 'gone'
  if (read.kind === 'found' && read.game.hostUid !== uid) return 'gone'
  return 'connection'
}

// États où une partie est en cours : de STARTING à PAUSED (LOBBY et END exclus).
const IN_PROGRESS: readonly GameStatus[] = ['starting', 'question', 'vote', 'reveal', 'scores', 'validation', 'paused']

// Terminer (contrôle de l'hôte) : fin immédiate, avec le classement actuel. Une question en
// cours n'est pas comptée (scores = ceux de la dernière révélation). Possible pendant la pause.
export function endUpdate(session: Session, nowServer: number): SessionUpdate | null {
  if (!IN_PROGRESS.includes(session.status)) return null
  return {
    status: 'ended',
    phaseStartedAt: nowServer,
    phaseEndsAt: 0,
    currentQuestion: null,
    reveal: null,
    pausedFrom: null,
    remainingMs: null,
  }
}

// Changer de jeu (fin de partie), étape 1 : l'hôte ouvre le catalogue sans quitter le salon. La TV et
// les joueurs affichent « L'hôte choisit le prochain jeu… » tant que nextGameAt est écrit.
export function chooseNextGameUpdate(session: Session, nowServer: number): SessionUpdate | null {
  if (session.status !== 'ended') return null
  return { nextGameAt: nowServer }
}

// L'hôte revient du catalogue sans rien choisir : retour à l'écran de fin.
export function cancelNextGameUpdate(session: Session): SessionUpdate | null {
  if (session.nextGameAt == null) return null
  return { nextGameAt: null }
}

// Réglages du jeu choisi, avec l'état du Groupe de la partie précédente (les équipes sont gardées).
// Les champs absents ne sont pas écrits (la base refuse undefined).
export function nextGameSettings(previous: SessionSettings, chosen: SessionSettings): SessionSettings {
  const merged: SessionSettings = {
    ...chosen,
    teams: previous.teams,
    teamMode: previous.teamMode,
    teamCount: previous.teamCount,
  }
  return Object.fromEntries(Object.entries(merged).filter(([, value]) => value !== undefined)) as SessionSettings
}

// Changer de jeu, étape 2 : le jeu choisi remplace le précédent, retour au LOBBY avec le même code,
// les mêmes joueurs (pseudos, avatars), les mêmes équipes et les mêmes exclus ; scores, réponses, Bluff
// et Dessine-moi remis à zéro (newGameReset). Choisir le même jeu le relance. questionRefs : questions déjà
// tirées sur la fiche (thèmes du Quiz) ; sinon effacées, jamais celles du jeu précédent.
export function changeGameUpdate(
  session: Session,
  quizId: string,
  settings: SessionSettings,
  nowServer: number,
  questionRefs: readonly string[] | null = null,
): SessionUpdate | null {
  if (session.status !== 'ended') return null
  return {
    ...newGameReset(session, nowServer),
    quizId,
    settings: nextGameSettings(session.settings, settings),
    questionRefs: questionRefs ? [...questionRefs] : null,
  }
}

// Remise à zéro d'un nouveau jeu dans le même salon (Changer de jeu) : Groupe, les équipes sont gardées
// (seuls leurs scores sont effacés).
function newGameReset(session: Session, nowServer: number): SessionUpdate {
  const update: SessionUpdate = {
    status: 'lobby',
    currentIndex: 0,
    phaseStartedAt: nowServer,
    phaseEndsAt: 0,
    questionCount: null,
    currentQuestion: null,
    reveal: null,
    answers: null,
    answeredBy: null,
    pausedFrom: null,
    remainingMs: null,
    teams: null,
    teamPoints: null,
    teamPresence: null,
    nextGameAt: null,
    ...clearNextAudio(session),
    ...BLUFF_RESET,
    ...DRAW_RESET,
    ...imageReset(session),
  }
  for (const playerId of Object.keys(session.players)) {
    update[`players/${playerId}/score`] = null
    update[`players/${playerId}/rank`] = null
    update[`players/${playerId}/streak`] = null
  }
  return update
}

// Ce que « Passer » va faire, pour un libellé explicite sur le bouton de l'hôte.
export type SkipTarget = 'firstQuestion' | 'vote' | 'validation' | 'reveal' | 'scores' | 'nextQuestion' | 'finalRanking'

export type AwaitingNext = 'ranking' | 'nextQuestion' | 'finalRanking'

// Destination du bouton de l'hôte en pas à pas : révélation → classement ; classement → question
// suivante, ou classement final après la dernière question.
function awaitingNextOf(session: Session): AwaitingNext | null {
  if (!isAwaitingHost(session)) return null
  // Suspense, ou dernière question : pas de classement intermédiaire, la révélation mène à la suite.
  if (session.status === 'reveal' && hasRankingStep(session)) return 'ranking'
  return afterQuestionTarget(session)
}

// Après une question : question suivante, ou classement final après la dernière.
function afterQuestionTarget(session: Session): 'nextQuestion' | 'finalRanking' {
  return session.currentIndex + 1 < (session.questionCount ?? 0) ? 'nextQuestion' : 'finalRanking'
}

export interface HostControls {
  skip: SkipTarget | null
  canPause: boolean
  canResume: boolean
  canEnd: boolean
  // Fin de partie : Changer de jeu et Quitter.
  canChangeGame: boolean
  // Pas à pas, phase en attente : gros bouton nommé d'après sa destination (classement, question
  // suivante, classement final). Même transition que Passer. null sinon (pause comprise).
  awaitingNext: AwaitingNext | null
  // Contrôle, phase VALIDATION : gros bouton « Valider les réponses » (validateUpdate).
  canValidate: boolean
  // Bluff, vote sans minuteur : gros bouton « Clore le vote » (même transition que Passer, avec une
  // confirmation s'il manque des votes). Passer n'est alors pas proposé dans le panneau.
  canCloseVote: boolean
  // Dessine-moi, manche en cours : « Annuler la manche » (drawCancelUpdate, aucun point).
  canCancelDraw: boolean
  // Image dézoomée : « Annuler l'image » (imageCancelUpdate), de la question au départ de la suivante.
  canCancelImage: boolean
}

// Contrôles disponibles pour l'hôte selon l'état de la partie : aucun en LOBBY (le lancement a
// son propre bouton) ; en END, seulement Changer de jeu et Quitter.
export function hostControls(session: Session): HostControls {
  const canEnd = IN_PROGRESS.includes(session.status)
  const skip = skipTarget(session)
  return {
    skip,
    canPause: PAUSABLE.includes(session.status),
    canResume: session.status === 'paused',
    canEnd,
    canChangeGame: session.status === 'ended',
    awaitingNext: awaitingNextOf(session),
    canValidate: session.status === 'validation',
    canCloseVote: session.status === 'vote',
    canCancelDraw: session.status === 'question' && session.settings.answerMode === 'draw',
    canCancelImage: cancellableStatus(session) !== null,
  }
}

function skipTarget(session: Session): SkipTarget | null {
  switch (session.status) {
    case 'starting':
      return session.currentIndex === 0 ? 'firstQuestion' : 'nextQuestion'
    case 'question':
      if (session.settings.answerMode === 'bluff') return 'vote'
      return hasValidationPhase(session.settings) ? 'validation' : 'reveal'
    case 'vote':
      // « Clore le vote » (gros bouton, avec confirmation) remplace Passer.
      return null
    case 'validation':
      // Même chose que « Valider les réponses » avec les décisions automatiques.
      return 'reveal'
    case 'reveal':
      return hasRankingStep(session) ? 'scores' : afterQuestionTarget(session)
    case 'scores':
      return afterQuestionTarget(session)
    default:
      return null
  }
}
