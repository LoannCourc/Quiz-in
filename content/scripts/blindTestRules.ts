// Règles des propositions de blind test (logique pure, lue par buildImport.ts et les tests unitaires).
import { normalizeAnswer } from '../../shared/answerMatching'
import { TRACK_OPTION_SEPARATOR, trackOptionParts } from '../../shared/trackOption'

// Blind test à œuvres (music.work) : on demande l'œuvre, jamais le titre du morceau ni l'artiste.
export const WORK_PROMPTS: readonly string[] = [
  'De quel Disney ?',
  'De quel film ou de quelle série ?',
  'De quel jeu vidéo ?',
  'De quelle émission ou de quelle série ?',
]

// Blind test d'un seul artiste (décision du 20 novembre 2026) : toutes les propositions sont des titres de cet
// artiste, qui y revient donc 40 fois ; les titres restent tous différents.
export const SINGLE_ARTIST_BLIND_TESTS: Readonly<Record<string, string>> = {
  'charles-aznavour-mixte': 'Charles Aznavour',
  'johnny-hallyday-mixte': 'Johnny Hallyday',
  'jean-jacques-goldman-mixte': 'Jean-Jacques Goldman',
  'queen-mixte': 'Queen',
  'michael-jackson-mixte': 'Michael Jackson',
  'daft-punk-mixte': 'Daft Punk',
  'celine-dion-mixte': 'Céline Dion',
  'indochine-mixte': 'Indochine',
  'orelsan-mixte': 'Orelsan',
  'taylor-swift-mixte': 'Taylor Swift',
  'dalida-mixte': 'Dalida',
  'the-beatles-mixte': 'The Beatles',
}

// Seule autre exception (décision du 2 novembre 2026) : les génériques, où un même chanteur a interprété plusieurs
// génériques cultes (Bernard Minet, Jacques Cardona) ; 2 propositions au plus par artiste dans ce test.
const ARTIST_REPEATS_ALLOWED: Readonly<Record<string, number>> = { 'generiques-dessins-animes-facile': 2 }

const compact = (text: string): string => normalizeAnswer(text).replace(/ /g, '')

// Nombre de propositions permis pour un même artiste dans un blind test.
export function artistRepeatLimit(quizId: string): number {
  if (SINGLE_ARTIST_BLIND_TESTS[quizId] !== undefined) return Number.POSITIVE_INFINITY
  return ARTIST_REPEATS_ALLOWED[quizId] ?? 1
}

// Blind test d'un seul artiste : chaque proposition est de lui.
export function singleArtistErrors(quizId: string, options: readonly string[]): string[] {
  const artist = SINGLE_ARTIST_BLIND_TESTS[quizId]
  if (artist === undefined) return []
  return options
    .filter((option) => compact(trackOptionParts(option).artist ?? '') !== compact(artist))
    .map((option) => `${quizId} : « ${option} » n'est pas de ${artist} (blind test d'un seul artiste)`)
}

interface OptionQuestion {
  options: string[]
  music?: { work?: string }
}

// Choix multiples : un blind test propose « Titre – Artiste » (affichés sur deux lignes) ; ailleurs, le séparateur
// est interdit (il serait coupé à l'affichage). Blind test à œuvres : l'auteur n'est affiché que s'il est connu et
// vérifié, une proposition peut donc n'afficher que l'œuvre (« Koh-Lanta »).
export function trackOptionErrors(question: OptionQuestion, isBlindTest: boolean): string[] {
  const authorOptional = question.music?.work !== undefined
  return question.options.flatMap((option) => {
    const hasArtist = trackOptionParts(option).artist !== null
    if (isBlindTest && !hasArtist && !authorOptional) return [`« ${option} » : proposition « Titre – Artiste » attendue`]
    if (!isBlindTest && option.includes(TRACK_OPTION_SEPARATOR)) return [`« ${option} » : le séparateur « – » est réservé aux blind tests`]
    return []
  })
}

// Blind test à œuvres : le vrai morceau d'une mauvaise proposition est du même artiste qu'elle, quand elle en affiche un.
export function decoyTrackArtistError(option: string, track: string): string | null {
  const artist = trackOptionParts(option).artist
  if (artist === null) return null
  return compact(trackOptionParts(track).artist ?? '') === compact(artist) ? null : `decoyTracks : « ${track} » n'est pas de ${artist}`
}
