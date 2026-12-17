import {
  BLUFF_TARGET_CHOICES,
  BLUFF_VOTE_ESTIMATE_S,
  DEFAULT_SESSION_SETTINGS,
  DIFFICULTY_EASY_MAX,
  DIFFICULTY_MEDIUM_MAX,
  QUESTION_DURATION_S,
  SCORES_DURATION_S,
  STARTING_DURATION_S,
  VALIDATION_ESTIMATE_S,
} from './constants'
import { normalizeAnswer } from './answerMatching'
import { hasValidationPhase, revealDurationS } from './gameFlow'
import { poolOf } from './questionPool'
import type { AnswerMode, Difficulty, DifficultyLevel, QuizGameType, QuizSummary, SessionSettings } from './types'

// Identifiant de quiz : minuscules, chiffres et tirets (aussi utilisé comme clé dans la base).
export function isValidQuizId(quizId: string): boolean {
  return /^[a-z0-9-]{1,64}$/.test(quizId)
}

// Moyenne arrondie au centième, comme elle est stockée dans quizzes/{quizId}/difficulty.
export function averageDifficulty(difficulties: readonly Difficulty[]): number {
  if (difficulties.length === 0) return 0
  const sum = difficulties.reduce<number>((total, difficulty) => total + difficulty, 0)
  return Math.round((sum / difficulties.length) * 100) / 100
}

// Spec 8 : moins de 1,67 → Facile, jusqu'à 2,33 → Moyen, au-delà → Difficile.
// Niveau d'un quiz : celui choisi par l'auteur, sinon celui de la moyenne de ses questions.
export function quizLevel(summary: { level?: DifficultyLevel; difficulty: number }): DifficultyLevel {
  return summary.level ?? difficultyLevel(summary.difficulty)
}

export function difficultyLevel(average: number): DifficultyLevel {
  if (average < DIFFICULTY_EASY_MAX) return 'easy'
  if (average <= DIFFICULTY_MEDIUM_MAX) return 'medium'
  return 'hard'
}

// Durée estimée en minutes, arrondie au-dessus. Par défaut, celle du mode proposé à la création
// de la partie (Choix multiples).
// Phases de réponse d'une question : écriture et vote en Bluff (révélation estimée avec les choix visés).
function answerPhasesS(answerMode: AnswerMode): number {
  const voteS = answerMode === 'bluff' ? BLUFF_VOTE_ESTIMATE_S : 0
  return QUESTION_DURATION_S[answerMode] + voteS + revealDurationS(answerMode, BLUFF_TARGET_CHOICES)
}

export function estimateQuizMinutes(
  questionCount: number,
  answerMode: AnswerMode = DEFAULT_SESSION_SETTINGS.answerMode,
): number {
  // Un classement après chaque question, sauf la dernière (l'écran de fin le remplace).
  const totalS = STARTING_DURATION_S + questionCount * answerPhasesS(answerMode) + Math.max(0, questionCount - 1) * SCORES_DURATION_S
  return Math.ceil(totalS / 60)
}

// Durée estimée d'une partie selon ses réglages, en minutes arrondies au-dessus : sans les classements
// intermédiaires en Suspense (ni après la dernière question), avec une validation estimée en Contrôle. Au
// rythme du mode Automatique, aussi en Pas à pas (estimation : l'hôte peut aller plus vite ou plus lentement).
export function estimateGameMinutes(questionCount: number, settings: SessionSettings): number {
  const { answerMode } = settings
  const scoresS = settings.suspense ? 0 : SCORES_DURATION_S
  const validationS = hasValidationPhase(settings) ? VALIDATION_ESTIMATE_S : 0
  const totalS = STARTING_DURATION_S + questionCount * (answerPhasesS(answerMode) + validationS) + Math.max(0, questionCount - 1) * scoresS
  return Math.ceil(totalS / 60)
}

export type GameOption ='speedBonus' | 'control' | 'teams'

// Options développées (Contrôle seulement en Réponse libre).
export const AVAILABLE_OPTIONS: readonly GameOption[] = ['speedBonus', 'control', 'teams']

// Modes de réponse jouables (un mode absent serait affiché « bientôt »).
export const AVAILABLE_ANSWER_MODES: readonly AnswerMode[] = ['choice', 'free']

// Règles de compatibilité (spec 4.1) : Contrôle seulement en Réponse libre ; en Choix multiples,
// deux options actives au maximum ; en Réponse libre, les trois peuvent l'être.
export function areSettingsCompatible(settings: SessionSettings): boolean {
  if (settings.control && settings.answerMode !== 'free') return false
  const activeCount = [settings.speedBonus, settings.control, settings.teams].filter(Boolean).length
  return settings.answerMode === 'free' || activeCount <= 2
}

export function canEnableOption(settings: SessionSettings, option: GameOption): boolean {
  return AVAILABLE_OPTIONS.includes(option) && areSettingsCompatible({ ...settings, [option]: true })
}

// Changer de mode coupe les options devenues incompatibles (Contrôle en Choix multiples).
export function withAnswerMode(settings: SessionSettings, answerMode: AnswerMode): SessionSettings {
  const next = { ...settings, answerMode }
  return areSettingsCompatible(next) ? next : { ...next, control: false }
}

// Options sans objet en Bluff (spec 16) : pas de mode de réponse à choisir, ni Contrôle ni Rapidité.
export const BLUFF_HIDDEN_OPTIONS: readonly GameOption[] = ['speedBonus', 'control']

// Réglages adaptés au type du quiz : un Bluff se joue toujours en mode bluff, sans Contrôle ni Rapidité ;
// un autre quiz ne garde jamais le mode bluff (retour au mode par défaut).
// Mode de réponse imposé par le type de jeu (Bluff, Dessine-moi) : pas de choix du mode dans la feuille,
// ni Contrôle ni Rapidité.
export function hasImposedAnswerMode(answerMode: AnswerMode): boolean {
  return answerMode === 'bluff' || answerMode === 'draw'
}

// Blur : choix multiple aussi imposé (mêmes réglages masqués que le Bluff).
export function hasFixedRules(settings: SessionSettings): boolean {
  return hasImposedAnswerMode(settings.answerMode) || settings.images === true
}

export function settingsForGameType(previous: SessionSettings, gameType: QuizGameType): SessionSettings {
  const settings = { ...previous }
  delete settings.images
  // Image dézoomée : choix multiple avec une image ; les points dépendent déjà du temps, rien à valider.
  if (gameType === 'zoom') return { ...settings, answerMode: 'choice', speedBonus: false, control: false, images: true }
  if (gameType === 'bluff') return { ...settings, answerMode: 'bluff', speedBonus: false, control: false }
  // Dessine-moi : sans Rapidité (les points dépendent déjà du temps) ni Contrôle (jugement automatique).
  if (gameType === 'draw') return { ...settings, answerMode: 'draw', speedBonus: false, control: false }
  return settings.answerMode === 'bluff' ? { ...settings, answerMode: DEFAULT_SESSION_SETTINGS.answerMode } : settings
}

// Interrupteurs à distance des jeux (config/…) : true ou false une fois lus, null tant qu'ils se lisent.
export interface GameSwitches {
  blindTest: boolean | null
  draw: boolean | null
  // Image dézoomée : absent tant que l'app ne lit pas son interrupteur (jeu fermé).
  zoom?: boolean | null
}

function switchValue(switches: GameSwitches, game: keyof GameSwitches): boolean | null {
  const value = switches[game]
  return value === undefined ? false : value
}

export type GameAccess = 'open' | 'closed' | 'loading'

// Accès au catalogue d'un jeu ouvert depuis l'accueil. Interrupteur pas encore lu : on attend (jamais de
// retour à l'accueil pendant la lecture : c'était le bug du blind test, renvoyé à l'accueil à chaque fois).
// Jeu inconnu : fermé.
export function gameAccess(game: string | undefined, switches: GameSwitches): GameAccess {
  if (game === 'quiz' || game === 'bluff') return 'open'
  if (game !== 'blindTest' && game !== 'draw' && game !== 'zoom') return 'closed'
  const value = switchValue(switches, game)
  if (value === null) return 'loading'
  return value ? 'open' : 'closed'
}

// Interrupteur du blind test (et du jeu d'image dézoomée) : ouvert seulement s'il vaut true. Tant que la valeur n'est pas confirmée (lecture en
// cours, ou impossible pendant une coupure), le dernier état connu ; null si on n'en a aucun.
export type SwitchRead = { kind: 'loading' } | { kind: 'error' } | { kind: 'ready'; value: unknown }

export function blindTestSwitch(read: SwitchRead, lastKnown: boolean | null): boolean | null {
  return read.kind === 'ready' ? read.value === true : lastKnown
}

// Jeux ouverts aujourd'hui (badge Touche-à-tout) : Quiz et Bluff toujours ; Dessine-moi sauf s'il est coupé ; blind test
// et image dézoomée seulement si leur interrupteur vaut true (illisible ou hors ligne : pas comptés).
export function openGamesOf(values: { blindTest: unknown; draw: unknown; zoom: unknown }): QuizGameType[] {
  const games: QuizGameType[] = ['quiz', 'bluff']
  if (values.draw !== false) games.push('draw')
  if (values.blindTest === true) games.push('blindTest')
  if (values.zoom === true) games.push('zoom')
  return games
}

// Tuile de l'accueil : ouverte, « Bientôt » (coupée, valeur confirmée), ou en attente (grisée, sans « Bientôt »).
export type GameTileState = 'open' | 'soon' | 'pending'

export function gameTileState(game: string, switches: GameSwitches): GameTileState {
  if (game !== 'blindTest' && game !== 'draw' && game !== 'zoom') return 'open'
  const value = switchValue(switches, game)
  if (value === null) return 'pending'
  return value ? 'open' : 'soon'
}

// Quiz joué, affiché au salon, sur la TV et à la fin (« Électro des années 80 · Moyen ») : quiz fixe ou blind
// test seulement ; jamais le Bluff, Dessine-moi ni une partie tirée dans des thèmes ou un mélange.
export interface PlayedQuizName {
  title: string
  level: DifficultyLevel
}

export function playedQuizName(summary: QuizSummary | null, settings: SessionSettings): PlayedQuizName | null {
  if (!summary || poolOf(settings)) return null
  if (summary.gameType !== 'quiz' && summary.gameType !== 'blindTest') return null
  return { title: summary.title, level: quizLevel(summary) }
}

// Le titre dit-il déjà le niveau (« Années 2010 : tous niveaux ») ? Mots entiers, sans casse, accents ni
// ponctuation : l'étiquette du niveau n'est alors pas répétée après le titre.
export function titleMentionsLevel(title: string, levelLabel: string): boolean {
  const label = normalizeAnswer(levelLabel)
  return label !== '' && ` ${normalizeAnswer(title)} `.includes(` ${label} `)
}
