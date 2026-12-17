// Non-régression : les règles du Quiz, du Blind test, du Bluff et de Gribouille sont les mêmes qu'avant le jeu d'image
// dézoomée (spec 23). Les mêmes accès sont essayés avec les anciennes règles (copie figée baseline/) et les nouvelles,
// par chaque rôle, à chaque étape : l'accord ou le refus doit être identique.
import { initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import firebase from 'firebase/compat/app'
import 'firebase/compat/database'
import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'

import { HOST, OTHER, PLAYER } from '../unit/engineFixtures'

type Data = Record<string, unknown>
type Rules = { rules: Data & { stats: { modes: { $mode: Data } }; sessions: { $code: Data } } }

const load = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8')
const BEFORE = load('./baseline/database.rules.before-zoom.json')
const AFTER = load('../../database.rules.json')
const SESSION = 'sessions/K7PX'
const TV = 'tv-uid'
const ROLES = { hôte: HOST, joueur: PLAYER, 'autre joueur': OTHER, TV, inconnu: 'inconnu-uid', 'sans compte': null }
const NOW = firebase.database.ServerValue.TIMESTAMP

let before: RulesTestEnvironment
let after: RulesTestEnvironment

beforeAll(async () => {
  const start = (projectId: string, rules: string) => initializeTestEnvironment({ projectId, database: { host: '127.0.0.1', port: 9000, rules } })
  before = await start('demo-quiz-in-avant', BEFORE)
  after = await start('demo-quiz-in-apres', AFTER)
})
afterAll(() => Promise.all([before.cleanup(), after.cleanup()]))

test('texte des règles : identique, sauf les ajouts du jeu d’image listés ici', () => {
  const old = JSON.parse(BEFORE) as Rules
  const now = JSON.parse(AFTER) as Rules
  const session = now.rules.sessions.$code as Record<string, Data>
  // Champs nouveaux, refusés d'office par les anciennes règles.
  for (const field of ['tvImages', 'cancelledImages', 'streakBefore']) delete session[field]
  delete session.settings.images
  delete session.reveal.image
  delete session.reveal.teamErrors
  // Thèmes : jusqu'à 30 avec le réglage images, toujours 10 sans lui (comportement : rules.test.ts).
  session.settings.themes = (old.rules.sessions.$code as Record<string, Data>).settings.themes
  // Nombre de questions : l'autre règle existante complétée (comportement comparé plus bas).
  session.questionCount = (old.rules.sessions.$code as Record<string, Data>).questionCount
  // Statistiques : un mode de plus, et ses trois compteurs d'images (refusés aux autres jeux : zoomRules.test.ts).
  for (const counter of ['images', 'correct', 'wrong']) delete (now.rules.stats.modes.$mode as Data)[counter]
  const withoutZoom = JSON.parse(JSON.stringify(now).replaceAll('quiz|bluff|draw|zoom', 'quiz|bluff|draw'))
  expect(withoutZoom).toEqual(old)
})

const PLAYERS = {
  [HOST]: { name: 'Hôte', avatar: '🐸', score: 0, rank: 1, connected: true, team: 'cyan' },
  [PLAYER]: { name: 'Léa', avatar: '🦊', score: 100, rank: 1, connected: true, team: 'pink' },
  [OTHER]: { name: 'Tom', avatar: '🐼', score: 0, rank: 2, connected: true, team: 'cyan' },
}
const CHOICE = { text: 'Question ?', options: ['A', 'B', 'C', 'D'], difficulty: 2, timeLimit: 20 }
const AUDIO = { url: 'https://cdnt-preview.dzcdn.net/a.mp3', startS: 0, durationS: 20 }
const base = { speedBonus: false, control: false, teams: false }

// Chaque jeu : ce qu'une partie contient vraiment pendant la question.
const GAMES: Record<string, Data> = {
  Quiz: { settings: { ...base, answerMode: 'choice', speedBonus: true, teams: true, teamMode: 'players', teamCount: 2, themes: ['Sport'], questionCount: 10 }, currentQuestion: CHOICE, questionRefs: ['sport-1/q-1'] },
  'Blind test': { settings: { ...base, answerMode: 'free', control: true }, currentQuestion: { ...CHOICE, difficulty: 4, ask: 'title', audio: AUDIO }, nextAudio: AUDIO },
  Bluff: {
    settings: { ...base, answerMode: 'bluff', quizIds: ['bluff-1'] },
    currentQuestion: { text: 'Question ?', difficulty: 3, timeLimit: 75, choices: ['Vrai', 'Faux', 'Leurre'] },
    bluffs: { 0: { [OTHER]: { text: 'Faux', submittedAt: 1 } } },
    bluffChecks: { 0: { [OTHER]: { verdict: 'ok', refusals: 0, submittedAt: 1 } } },
    bluffChoices: { 0: [{ text: 'Vrai', kind: 'truth' }, { text: 'Faux', kind: 'bluff', authors: [OTHER] }] },
    bluffOwn: { 0: { [OTHER]: 1 } },
    votes: { 0: { [OTHER]: { value: 0, submittedAt: 1 } } },
    bluffedBy: { 0: { [OTHER]: true } },
  },
  Gribouille: {
    settings: { ...base, answerMode: 'draw', drawRounds: 8, drawCategories: ['animal'] },
    currentQuestion: { text: 'Animal', difficulty: 1, timeLimit: 75 },
    drawOrder: [PLAYER, OTHER],
    drawTurn: { drawer: PLAYER, round: 0, wordLength: 4, category: 'Animal' },
    drawSecret: { word: 'chat', category: 'Animal' },
    drawHint: { [OTHER]: { count: 1, verdict: 'close' } },
    drawPoints: { 0: { [OTHER]: 500 } },
  },
}

function gameAt(game: Data, status: string): Data {
  return {
    hostUid: HOST,
    quizId: 'quiz-1',
    status,
    currentIndex: 0,
    questionCount: 10,
    phaseStartedAt: Date.now() - 5_000,
    phaseEndsAt: Date.now() + 600_000,
    createdAt: 1_000,
    players: PLAYERS,
    tvPresence: { [TV]: true },
    ...(status === 'paused' && { pausedFrom: 'question', remainingMs: 10_000 }),
    ...game,
  }
}

const SESSION_FIELDS = Object.keys((JSON.parse(BEFORE) as Rules).rules.sessions.$code).filter((key) => !key.startsWith('.') && key !== '$other')
const READS = [
  '', 'config', 'config/drawEnabled', 'quizzes', 'questions', 'questions/quiz-1', 'stats', 'stats/modes/quiz/started', 'sessions', SESSION, 'admins',
  ...SESSION_FIELDS.map((field) => `${SESSION}/${field}`),
  ...['answers/0', 'bluffs/0', 'bluffChecks/0', 'bluffOwn/0', 'votes/0', 'drawHint', 'banned'].flatMap((path) => [`${SESSION}/${path}/${PLAYER}`, `${SESSION}/${path}/${OTHER}`]),
]

const answer = { value: 1, submittedAt: NOW }
const reveal = { correctAnswer: 'B', stats: { choiceCounts: { 1: 1 } }, results: { [PLAYER]: { correct: true, points: 100 } } }
// Écritures valides et invalides de toutes les familles ; un objet dont les clés contiennent « / » est une écriture multiple.
const WRITES: [path: string, value: unknown, multiple?: true][] = [
  ['config/drawEnabled', false], ['quizzes/quiz-1', { title: 'X' }], ['questions/quiz-1/0', { text: 'X' }], ['sessions', null],
  ...['quiz', 'bluff', 'draw', 'blindTest'].flatMap((mode): [string, unknown][] => [
    [`stats/modes/${mode}/started`, firebase.database.ServerValue.increment(1)],
    [`stats/modes/${mode}/completed`, 12],
    [`stats/modes/${mode}/reached/3`, firebase.database.ServerValue.increment(1)],
  ]),
  ...['lobby', 'starting', 'question', 'vote', 'reveal', 'validation', 'scores', 'paused', 'ended', 'autre'].map((status): [string, unknown] => [`${SESSION}/status`, status]),
  [SESSION, null],
  [SESSION, { status: 'starting', questionCount: 10, currentIndex: 0 }, true],
  [SESSION, { status: 'starting', questionCount: 51 }, true],
  [SESSION, { status: 'reveal', questionCount: 11, reveal }, true],
  [SESSION, { status: 'reveal', reveal, currentQuestion: null }, true],
  [SESSION, { status: 'lobby', quizId: 'quiz-2', reveal: null, answers: null }, true],
  [SESSION, { [`answers/0/${PLAYER}`]: answer, [`answeredBy/0/${PLAYER}`]: true }, true],
  [SESSION, { [`votes/0/${PLAYER}`]: { value: 0, submittedAt: NOW }, [`votedBy/0/${PLAYER}`]: true }, true],
  ...([
    ['questionCount', 11], ['questionCount', 9], ['questionCount', null], ['hostUid', PLAYER], ['quizId', 'quiz-2'], ['createdAt', NOW], ['currentIndex', 1], ['currentIndex', -1],
    ['hostLeftAt', NOW], ['nextGameAt', NOW], ['phaseEndsAt', 5], ['pausedFrom', 'scores'], ['remainingMs', -1], ['questionRefs/1', 'sport-1/q-2'], ['questionRefs/1', 'Réponse en clair'],
    ['settings', { ...base, answerMode: 'choice' }], ['settings', { answerMode: 'choice' }], ['settings/answerMode', 'zoom'], ['settings/answerMode', 'draw'], ['settings/stepByStep', true],
    ['settings/questionCount', 20], ['settings/questionCount', 31], ['settings/themes', ['Histoire', 'Sport']], ['settings/levels', ['easy']], ['settings/levels', ['easy', 'easy']], ['settings/autre', true],
    ['currentQuestion', CHOICE], ['currentQuestion', { ...CHOICE, correctIndex: 1 }], ['currentQuestion', { ...CHOICE, image: 'https://a.fr/a.webp' }], ['currentQuestion/example', 'Un exemple'],
    ['currentQuestion/audio', AUDIO], ['nextAudio', AUDIO], ['nextAudio', { ...AUDIO, url: 'http://a.fr/a.mp3' }],
    ['reveal', reveal], ['reveal', { ...reveal, autre: 1 }], ['reveal/music', { title: 'T', artist: 'A', source: 'deezer' }], ['reveal/stats/drawCancelled', true], [`reveal/results/${PLAYER}/points`, 5_000],
    [`players/${PLAYER}/name`, 'Zoé'], [`players/${PLAYER}/avatar`, '🐼'], [`players/${PLAYER}/score`, 9_999], [`players/${PLAYER}/streak`, 5], [`players/${PLAYER}/streak`, 51], [`players/${PLAYER}/rank`, 1],
    [`players/${PLAYER}/team`, 'cyan'], [`players/${PLAYER}/team`, 'gold'], [`players/${PLAYER}/connected`, false], [`players/${PLAYER}`, null], ['players/inconnu-uid', { name: 'Ina', avatar: '🐸', connected: true }],
    ['players/inconnu-uid/name', 'Ina'], [`banned/${PLAYER}`, true],
    [`answers/0/${PLAYER}`, answer], [`answers/0/${PLAYER}`, { ...answer, value: 'Paris' }], [`answers/0/${PLAYER}`, { ...answer, points: 10 }], [`answers/0/${PLAYER}`, { ...answer, fullPoints: 10 }], [`answers/0/${PLAYER}`, { ...answer, value: 4 }],
    [`answers/0/${PLAYER}`, { value: 1, submittedAt: 5 }], [`answers/1/${PLAYER}`, answer], [`answers/0/${OTHER}`, answer], [`answeredBy/0/${PLAYER}`, true],
    ['teams/pink', { score: 10, rank: 1 }], ['teamPoints/0/pink', 10], [`teamPresence/0/${PLAYER}`, true], ['teamDrawAt', NOW], ['teamsValidatedAt', NOW],
    ['sound', { music: true, effects: true, volume: 50 }], ['sound/volume', 101],
    [`tvPresence/${TV}`, null], [`tvPresence/${PLAYER}`, true], ['tvPresence/inconnu-uid', true],
    [`bluffs/0/${PLAYER}`, { text: 'Mon bluff', submittedAt: NOW }], [`bluffs/0/${OTHER}`, { text: 'Encore', submittedAt: NOW }], [`bluffChecks/0/${PLAYER}`, { verdict: 'ok', refusals: 0, submittedAt: 1 }],
    [`bluffedBy/0/${PLAYER}`, true], ['bluffChoices/0/2', { text: 'Leurre', kind: 'decoy' }], [`bluffOwn/0/${PLAYER}`, 2], [`votes/0/${PLAYER}`, { value: 0, submittedAt: NOW }], [`votes/0/${OTHER}`, { value: 2, submittedAt: NOW }],
    ['bluffHidden/0/1', true], [`bluffPoints/0/${PLAYER}`, 500],
    ['drawOrder/2', OTHER], ['drawTurn', { drawer: OTHER, round: 1, wordLength: 5, category: 'Sport' }], ['drawSecret', { word: 'chien', category: 'Animal' }], ['drawing/0', '0:s0,1,1:a,a;1,1'], ['drawing/400', '0:u'],
    [`drawGuess/${OTHER}`, { text: 'chat', count: 1, at: NOW }], [`drawGuess/${PLAYER}`, { text: 'chat', count: 1, at: NOW }], [`drawHint/${OTHER}`, { count: 2, verdict: 'found' }], [`drawFound/${OTHER}`, 5], ['drawWordChange', true],
    [`drawPoints/0/${PLAYER}`, 5], ['champInconnu', 1],
  ] as [string, unknown][]).map(([path, value]): [string, unknown] => [`${SESSION}/${path}`, value]),
]

// Interrupteur du nouveau jeu : ses deux valeurs ne changent rien aux autres.
const seedOf = (game: Data, status: string, zoomEnabled: boolean): Data => ({
  config: { drawEnabled: true, zoomEnabled },
  quizzes: { 'quiz-1': { title: 'Un quiz' } },
  questions: { 'quiz-1': [{ text: 'Q' }] },
  sessions: { K7PX: gameAt(game, status) },
})

async function reset(env: RulesTestEnvironment, data: Data) {
  await env.withSecurityRulesDisabled(async (context) => {
    await context.database().ref().set(data)
  })
}

// true : accepté ; false : refusé par les règles. Toute autre erreur fait échouer le test.
async function isAllowed(action: Promise<unknown>): Promise<boolean> {
  try {
    await action
    return true
  } catch (error) {
    if (/permission.denied/i.test(String((error as { code?: string }).code ?? '') + String(error))) return false
    throw error
  }
}

const clientsOf = (env: RulesTestEnvironment) =>
  Object.values(ROLES).map((uid) => (uid === null ? env.unauthenticatedContext() : env.authenticatedContext(uid)).database())

describe('accès identiques avant et après', () => {
  for (const [name, game] of Object.entries(GAMES)) {
    test(`${name} : lectures et écritures de chaque rôle, à chaque étape`, async () => {
      const envs = [before, after]
      const clients = envs.map(clientsOf)
      const differences: string[] = []
      let allowed = 0
      let refused = 0
      for (const [step, status] of ['lobby', 'starting', 'question', 'vote', 'reveal', 'paused', 'ended'].entries()) {
        const data = seedOf(game, status, step % 2 === 0)
        await Promise.all(envs.map((env) => reset(env, data)))
        for (const [role, label] of Object.keys(ROLES).entries()) {
          const record = (kind: string, path: string, [old, now]: boolean[]) => {
            if (old) allowed++
            else refused++
            if (old !== now) differences.push(`${status}, ${label}, ${kind} ${path} : avant ${old}, après ${now}`)
          }
          const reads = await Promise.all(READS.map((path) => Promise.all(clients.map((list) => isAllowed(list[role].ref(path || '/').once('value'))))))
          reads.forEach((result, index) => record('lire', READS[index], result))
          for (const [path, value, multiple] of WRITES) {
            const result = await Promise.all(
              clients.map((list) => {
                const ref = list[role].ref(path)
                return isAllowed(multiple ? ref.update(value as Data) : ref.set(value))
              }),
            )
            record('écrire', `${path} ${JSON.stringify(value)}`, result)
            if (result.some(Boolean)) await Promise.all(envs.map((env) => reset(env, data)))
          }
        }
      }
      process.stdout.write(`${name} : ${allowed + refused} accès comparés, ${allowed} acceptés, ${refused} refusés, ${differences.length} différence(s)\n`)
      expect(differences).toEqual([])
      expect(allowed).toBeGreaterThan(400)
      expect(refused).toBeGreaterThan(2_000)
    }, 300_000)
  }
})
