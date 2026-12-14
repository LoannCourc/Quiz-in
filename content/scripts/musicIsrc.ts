// Code ISRC des morceaux retenus d'un ou plusieurs blind tests, lu sur /track/{id} de l'API Deezer (lecture seule).
// Usage (depuis content/) : npm run music:isrc -- <quizId…> [--force]
// Complète found.isrc dans music-check/<quizId>.json (sans toucher au .md) ; --force relit aussi les ISRC déjà
// présents. Sert à retrouver le même enregistrement chez une autre source d'extraits.
import { readMusicCheck, withAddedFields, writeMusicCheckJson } from './musicCheck'

const TRACK_URL = 'https://api.deezer.com/track/'
// L'API limite à 50 requêtes par 5 s : pause entre deux morceaux, attente plus longue si elle refuse (code 4).
const PAUSE_MS = 150
const QUOTA_PAUSE_MS = 5_000
const ATTEMPTS = 5
const QUOTA_EXCEEDED = 4

interface DeezerTrack {
  isrc?: string
  error?: { code?: number; message?: string }
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

async function fetchIsrc(trackId: string): Promise<{ isrc: string } | { error: string }> {
  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    let body: DeezerTrack
    try {
      body = (await (await fetch(`${TRACK_URL}${encodeURIComponent(trackId)}`)).json()) as DeezerTrack
    } catch (error) {
      return { error: `Deezer injoignable (${String(error)})` }
    }
    if (body.error?.code === QUOTA_EXCEEDED) {
      await sleep(QUOTA_PAUSE_MS)
      continue
    }
    if (body.isrc) return { isrc: body.isrc }
    return { error: body.error?.message ?? 'pas d’ISRC' }
  }
  return { error: 'quota Deezer dépassé' }
}

async function completeQuiz(quizId: string, force: boolean): Promise<number> {
  const check = readMusicCheck(quizId)
  if (!check) throw new Error(`music-check/${quizId}.json absent : npm run music:lookup -- ${quizId}`)
  let added = 0
  let failures = 0
  for (const entry of check.tracks) {
    if (!entry.found || (entry.found.isrc && !force)) continue
    const result = await fetchIsrc(entry.found.id)
    if ('isrc' in result) {
      entry.found = withAddedFields(entry.found, { isrc: result.isrc })
      added++
    } else {
      failures++
      console.log(`✗ ${quizId}/${entry.questionId} (Deezer ${entry.found.id}) : ${result.error}`)
    }
    await sleep(PAUSE_MS)
  }
  writeMusicCheckJson(check)
  const total = check.tracks.filter((entry) => entry.found?.isrc).length
  const withTrack = check.tracks.filter((entry) => entry.found).length
  console.log(`${quizId} : ${added} ISRC ajouté(s), ${total}/${withTrack} morceaux avec ISRC.`)
  return failures
}

async function main() {
  const args = process.argv.slice(2)
  const force = args.includes('--force')
  const quizIds = args.filter((arg) => arg !== '--force')
  if (quizIds.length === 0) throw new Error('Usage : npm run music:isrc -- <quizId…> [--force]')
  let failures = 0
  for (const quizId of quizIds) failures += await completeQuiz(quizId, force)
  if (failures > 0) process.exit(1)
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
})
