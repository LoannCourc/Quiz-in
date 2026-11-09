// Contrôle des mauvaises propositions des blind tests : chaque « Titre – Artiste » proposé doit exister chez
// Deezer (même artiste, même titre, sans casse, accents ni article), dans une version ni live ni remix et non
// explicite (explicite permis dans les blind tests de rap, comme leurs bonnes réponses : allowsExplicit). Usage (depuis content/) : npm run music:decoys [-- <quizId> …] (sans argument : tous les blind
// tests). Résultats gardés dans music-check/decoys.json (une recherche par proposition, jamais refaite) ;
// supprimer une entrée pour la rechercher de nouveau. Code de sortie 1 s'il en manque.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { normalizeAnswer } from '../../shared/answerMatching'
import { trackOptionParts } from '../../shared/trackOption'
import { allowsExplicit, musicCheckDir, realTracks, type TrackQuestion } from './musicCheck'
import { listQuizFiles } from './quizFiles.mjs'

interface DecoyCheck {
  // Morceau Deezer qui correspond, ou null si aucun.
  id: string | null
  artist?: string
  title?: string
  // Seule version trouvée marquée explicite (absent : non explicite, ou entrée antérieure à ce champ).
  explicit?: boolean
  checkedAt: string
}

interface DeezerTrack {
  id: number
  title: string
  explicit_lyrics: boolean
  explicit_content_lyrics: number
  artist: { name: string }
  album: { title: string }
}

const CACHE_PATH = join(musicCheckDir, 'decoys.json')
const PAUSE_MS = 220
const OTHER_VERSION = /\b(live|remix|mix|karaoke|cover|instrumental|acoustic|acoustique|reprise)\b/i

function compact(text: string): string {
  return normalizeAnswer(text).replace(/ /g, '')
}

// Titre sans précisions entre parenthèses ni après un tiret (« Hey Jude (Remastered) » → « hey jude »).
function baseTitle(title: string): string {
  return compact(title.replace(/\s*[([].*?[)\]]/g, '').replace(/\s+-\s+.*$/, ''))
}

function sameArtist(found: string, wanted: string): boolean {
  const a = compact(found)
  const b = compact(wanted)
  return a === b || a.startsWith(b) || b.startsWith(a)
}

async function search(query: string): Promise<DeezerTrack[]> {
  await new Promise((resolve) => setTimeout(resolve, PAUSE_MS))
  const response = await fetch(`https://api.deezer.com/search?limit=50&q=${encodeURIComponent(query)}`)
  const body = (await response.json()) as { data?: DeezerTrack[]; error?: unknown }
  if (body.error) throw new Error(`Erreur de l'API Deezer : ${JSON.stringify(body.error)}`)
  return body.data ?? []
}

async function check(option: string): Promise<DecoyCheck> {
  const { title, artist } = trackOptionParts(option)
  const checkedAt = new Date().toISOString().slice(0, 10)
  if (!artist) return { id: null, checkedAt }
  const rows = await search(`${artist} ${title}`.replace(/[,!?]/g, ' '))
  const isExplicit = (row: DeezerTrack) => row.explicit_lyrics || [1, 4].includes(row.explicit_content_lyrics)
  const matches = rows.filter(
    (row) =>
      sameArtist(row.artist.name, artist) &&
      baseTitle(row.title) === baseTitle(title) &&
      !OTHER_VERSION.test(row.title) &&
      !OTHER_VERSION.test(row.album.title),
  )
  // Une version non explicite d'abord ; sinon la version explicite, retenue seulement pour un blind test de rap.
  const match = matches.find((row) => !isExplicit(row)) ?? matches[0]
  if (!match) return { id: null, checkedAt }
  return { id: String(match.id), artist: match.artist.name, title: match.title, ...(isExplicit(match) && { explicit: true }), checkedAt }
}

async function main() {
  const wanted = process.argv.slice(2)
  const cache: Record<string, DecoyCheck> = existsSync(CACHE_PATH) ? JSON.parse(readFileSync(CACHE_PATH, 'utf8')) : {}
  const files = listQuizFiles()
  const missing: string[] = []
  let checked = 0
  for (const file of files) {
    const quiz = JSON.parse(readFileSync(file.path, 'utf8')) as {
      id: string
      gameType?: string
      genre?: string
      questions: (TrackQuestion & { id: string })[]
    }
    if (quiz.gameType !== 'blindTest' || (wanted.length > 0 && !wanted.includes(quiz.id))) continue
    for (const question of quiz.questions) {
      // Blind test à œuvres : on cherche le vrai morceau (decoyTracks), pas « Œuvre – Auteur ».
      for (const [index, option] of realTracks(question).entries()) {
        if (index === question.correctIndex) continue
        // Entrée sans le champ explicit et introuvable : peut-être une version explicite seulement, à rechercher pour le rap.
        const stale = cache[option] && !cache[option].id && allowsExplicit(quiz.genre)
        if (!cache[option] || stale) {
          cache[option] = await check(option)
          checked += 1
          if (checked % 25 === 0) writeFileSync(CACHE_PATH, `${JSON.stringify(cache, null, 1)}\n`)
        }
        if (!cache[option].id || (cache[option].explicit && !allowsExplicit(quiz.genre))) missing.push(`${quiz.id}/${question.id} : « ${option} »`)
      }
    }
  }
  const sorted = Object.fromEntries(Object.entries(cache).sort(([a], [b]) => a.localeCompare(b, 'fr')))
  writeFileSync(CACHE_PATH, `${JSON.stringify(sorted, null, 1)}\n`)
  for (const line of missing) console.log(`✗ ${line} : introuvable chez Deezer (ou seulement live, remix ou explicite)`)
  console.log(`${checked} proposition(s) recherchée(s), ${missing.length} introuvable(s).`)
  if (missing.length > 0) process.exitCode = 1
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
})
