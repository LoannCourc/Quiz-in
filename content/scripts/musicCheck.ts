// Fichiers de contrôle des morceaux de blind test (content/music-check/<quizId>.json) : pour chaque
// question, le morceau trouvé chez Deezer par npm run music:lookup, et la case « verified » : cochée par
// npm run music:verify quand tous les contrôles automatiques passent (verifiedBy « auto »), ou par le
// développeur après écoute (« listened »). npm run build n'utilise que les morceaux vérifiés : aucun
// identifiant n'entre dans la base sans cette vérification.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { quizPath } from './quizFiles.mjs'

export const contentDir = join(dirname(fileURLToPath(import.meta.url)), '..')
// Fichier source d'un quiz, quel que soit son dossier (quiz/, bluff/, blind-test/) ; erreur claire s'il n'existe pas.
export function quizFile(quizId: string): string {
  const path = quizPath(quizId)
  if (!path) throw new Error(`quiz introuvable dans content/quizzes : ${quizId}`)
  return path
}
export const musicCheckDir = join(contentDir, 'music-check')

// Morceau tel qu'il est écrit dans le fichier source d'un blind test (sans identifiant).
export interface SourceMusic {
  artist: string
  title: string
  // Début de l'extrait (0 par défaut) ; il dure le temps du timer : startS + timer ≤ 30 s.
  startS?: number
  // Réponse libre : autres écritures acceptées du titre et de l'artiste (« Satisfaction », « Gims »).
  titleAliases?: string[]
  artistAliases?: string[]
  // Orthographe affichée à l'écran quand celle de Deezer est fausse (accents, casse, ponctuation) : remplace
  // title / artist partout où ils s'affichent ; title et artist restent ceux vérifiés chez Deezer. Même texte
  // une fois normalisé (le build le vérifie) : jamais un autre morceau.
  displayTitle?: string
  displayArtist?: string
  // Blind test « De quel film ? » (Disney, films et séries) : l'œuvre du morceau, affichée à sa place dans la
  // proposition (« La Reine des Neiges – Anaïs Delva ») et demandée en Réponse libre. Absent : le titre du morceau.
  work?: string
}

// Question source vue par les contrôles des morceaux : propositions, bonne réponse, morceau, et pour un blind test
// à œuvres, le vrai morceau de chaque mauvaise proposition (clé : la proposition affichée).
export interface TrackQuestion {
  options: string[]
  correctIndex: number
  music?: SourceMusic
  decoyTracks?: Record<string, string>
}

// Morceau réel de chaque proposition (« Titre – Artiste ») : la proposition elle-même, sauf dans un blind test à
// œuvres, où elle affiche l'œuvre (« La Reine des Neiges – Anaïs Delva ») : le morceau de la bonne réponse vient
// alors de music, celui des mauvaises de decoyTracks. Sert aux contrôles de variété et à npm run music:decoys.
export function realTracks(question: TrackQuestion): string[] {
  if (!question.music?.work) return question.options
  const { music } = question
  return question.options.map((option, index) =>
    index === question.correctIndex
      ? `${music.displayTitle ?? music.title} – ${music.displayArtist ?? music.artist}`
      : (question.decoyTracks?.[option] ?? option),
  )
}

export interface FoundTrack {
  id: string
  // Code ISRC de l'enregistrement (lu sur /track/{id} de Deezer) : retrouver le même morceau chez une autre
  // source d'extraits. Absent si `music:lookup` a été relancé depuis (la recherche Deezer ne le donne pas).
  isrc?: string
  // Adresse stable de l'extrait chez une autre source (https, sans expiration), recopiée par le build dans
  // music.previewUrl : jouée seulement si config/audioSource vaut « stored » (shared/audioResolution.ts).
  previewUrl?: string
  title: string
  artist: string
  album: string
  durationS: number
  previewAvailable: boolean
  link: string
  // Paroles marquées explicites par Deezer (absent dans les fichiers antérieurs à ce champ).
  explicit?: boolean
  // Popularité Deezer (plus c'est haut, plus le morceau est écouté) : aide à choisir la difficulté.
  rank?: number
}

export interface MusicCheckEntry {
  questionId: string
  query: { artist: string; title: string }
  // Morceau proposé ; on peut le remplacer à la main par une des alternatives avant de vérifier.
  found: FoundTrack | null
  alternatives: FoundTrack[]
  verified: boolean
  // Qui a vérifié : contrôles automatiques (npm run music:verify) ou écoute par le développeur. Absent :
  // vérifié avant ce champ, après écoute.
  verifiedBy?: 'auto' | 'listened'
}

export interface MusicCheckFile {
  quizId: string
  source: 'deezer'
  lookedUpAt: string
  tracks: MusicCheckEntry[]
}

export function musicCheckPath(quizId: string): string {
  return join(musicCheckDir, `${quizId}.json`)
}

export function readMusicCheck(quizId: string): MusicCheckFile | null {
  const path = musicCheckPath(quizId)
  return existsSync(path) ? (JSON.parse(readFileSync(path, 'utf8')) as MusicCheckFile) : null
}

export function writeMusicCheck(check: MusicCheckFile, markdown: string): void {
  writeMusicCheckJson(check)
  writeFileSync(join(musicCheckDir, `${check.quizId}.md`), markdown)
}

// Le fichier JSON seul (le .md de lecture reste celui de music:lookup).
export function writeMusicCheckJson(check: MusicCheckFile): void {
  mkdirSync(musicCheckDir, { recursive: true })
  writeFileSync(musicCheckPath(check.quizId), `${JSON.stringify(check, null, 2)}\n`)
}

// Champs ajoutés après la recherche (ISRC, adresse gardée) : repris tels quels quand la nouvelle recherche
// retient le même morceau (même identifiant Deezer), jamais pour un autre morceau.
export function keepAddedFields(found: FoundTrack | null, previous: FoundTrack | null | undefined): FoundTrack | null {
  if (!found || !previous || previous.id !== found.id) return found
  return withAddedFields(found, { isrc: previous.isrc, previewUrl: previous.previewUrl })
}

// Champs ajoutés placés juste après l'identifiant, comme dans les fichiers existants (diff d'une ligne).
export function withAddedFields(found: FoundTrack, added: Pick<FoundTrack, 'isrc' | 'previewUrl'>): FoundTrack {
  const { id, isrc, previewUrl, ...rest } = found
  const nextIsrc = added.isrc ?? isrc
  const nextPreviewUrl = added.previewUrl ?? previewUrl
  return {
    id,
    ...(nextIsrc !== undefined && { isrc: nextIsrc }),
    ...(nextPreviewUrl !== undefined && { previewUrl: nextPreviewUrl }),
    ...rest,
  }
}

// Paroles explicites : refusées (public familial), sauf dans les blind tests de rap (décision du 1er novembre 2026 :
// la plupart des titres de rap récents n'existent chez Deezer qu'en version explicite).
export function allowsExplicit(genre: unknown): boolean {
  return genre === 'rap'
}

// Même requête qu'au moment de la recherche : si l'artiste ou le titre change dans la source, il faut
// relancer la recherche et vérifier de nouveau.
export function sameQuery(entry: MusicCheckEntry, music: SourceMusic): boolean {
  return entry.query.artist === music.artist && entry.query.title === music.title
}
