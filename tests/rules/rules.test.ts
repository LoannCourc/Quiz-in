// Tests des règles de sécurité Realtime Database (database.rules.json), contre l'émulateur local.
// Projet fictif « demo-quiz-in » : l'émulateur refuse tout accès à un vrai projet Firebase.
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import firebase from 'firebase/compat/app'
import 'firebase/compat/database'
import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest'

import {
  drawCancelUpdate,
  endUpdate,
  launchUpdate,
  pauseUpdate,
  changeGameUpdate,
  chooseNextGameUpdate,
  cancelNextGameUpdate,
  resumeDecision,
  resumeUpdate,
  selectGameQuestions,
  transitionUpdate,
  validateUpdate,
  type ResumeRead,
  type SessionUpdate,
} from '../../shared/hostEngine'
import { bluffChecksUpdate } from '../../shared/bluff'
import { BLUFF_MAX_ATTEMPTS, DEFAULT_SESSION_SETTINGS, HOST_DISCONNECT_TIMEOUT_S } from '../../shared/constants'
import { abandonedGameDeletableAt, hostReturnUpdate, isHostAway } from '../../shared/hostAbsence'
import { removePlayerUpdate } from '../../shared/players'
import { DrawingDoc, DrawingWriter } from '../../shared/drawing/encoding'
import { drawGameQuestions } from '../../shared/drawGame'
import { drawHintsUpdate } from '../../shared/drawGuess'
import { PUBLIC_SESSION_FIELDS, toPublicSession, withStoredDefaults, type PublicField } from '../../shared/publicFields'
import { rankingStreakBadges, revealStreak } from '../../shared/streak'
import { startStatsEvent, transitionStatsEvent } from '../../shared/stats'
import { trackPresence, type PresenceTracker } from '../../shared/presence'
import { canOfferTeams, lateJoinerUpdate, launchTeamDraw, lobbyTeamRefusal, teamDrawUpdate, teamsEnabledUpdate, teamsValidatedUpdate } from '../../shared/teams'
import type { GameStatus, PublicSession, Session } from '../../shared/types'
import { BLUFF_QUESTIONS, makeQuestion, makeSession, player, QUESTIONS } from '../unit/engineFixtures'

const PROJECT_ID = 'demo-quiz-in'
const CODE = 'K7PX'
const SESSION = `sessions/${CODE}`
// Tests qui coupent une connexion (goOffline) et attendent l'écriture onDisconnect du serveur : jusqu'à 5 s
// d'attente, autant que la limite par défaut de Vitest. Un émulateur lent ferait échouer le test sur le délai.
const OFFLINE_TEST_TIMEOUT = { timeout: 15_000 }
const HOST = 'host-uid'
const PLAYER = 'player-uid'
const OTHER = 'other-uid'
const SERVER_TIME = firebase.database.ServerValue.TIMESTAMP

let env: RulesTestEnvironment

// Données de test volontairement libres : on veut aussi pouvoir écrire des données invalides.
type Data = Record<string, unknown>

function db(uid: string | null) {
  const context = uid === null ? env.unauthenticatedContext() : env.authenticatedContext(uid)
  return context.database()
}

// Écrit l'état initial sans passer par les règles, comme la console Firebase.
async function seed(data: Data) {
  await env.withSecurityRulesDisabled(async (context) => {
    await context.database().ref().set(data)
  })
}

async function readAsAdmin(path: string): Promise<unknown> {
  let value: unknown
  await env.withSecurityRulesDisabled(async (context) => {
    value = (await context.database().ref(path).once('value')).val()
  })
  return value
}

function session(overrides: Data = {}): Data {
  return {
    hostUid: HOST,
    quizId: 'quiz-1',
    status: 'question',
    settings: { answerMode: 'choice', speedBonus: true, control: false, teams: false },
    currentIndex: 0,
    phaseStartedAt: Date.now() - 5_000,
    phaseEndsAt: Date.now() + 20_000,
    players: { [PLAYER]: { name: 'Léa', avatar: '🦊', score: 0, rank: 1, connected: true } },
    ...overrides,
  }
}

function seedSession(overrides: Data = {}, extra: Data = {}) {
  return seed({ sessions: { [CODE]: session(overrides) }, ...extra })
}

// Réponse et answeredBy écrits ensemble (écriture multi-chemins), comme le fera le client joueur.
function submitAnswer(uid: string, index: number, value: unknown, answer: Data = {}) {
  return db(uid)
    .ref(SESSION)
    .update({
      [`answers/${index}/${uid}`]: { value, submittedAt: SERVER_TIME, ...answer },
      [`answeredBy/${index}/${uid}`]: true,
    })
}

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    database: {
      host: '127.0.0.1',
      port: 9000,
      rules: readFileSync(new URL('../../database.rules.json', import.meta.url), 'utf8'),
    },
  })
})

beforeEach(async () => {
  await env.clearDatabase()
})

afterAll(async () => {
  await env.cleanup()
})

describe('Lecture', () => {
  test('lire sessions en entier est refusé, même pour un hôte', async () => {
    await seedSession()
    await assertFails(db(HOST).ref('sessions').once('value'))
  })

  test("l'hôte lit sa session d'un bloc", async () => {
    await seedSession()
    await assertSucceeds(db(HOST).ref(SESSION).once('value'))
  })

  test("un joueur ne lit pas la session d'un bloc", async () => {
    await seedSession()
    await assertFails(db(PLAYER).ref(SESSION).once('value'))
  })

  test('un joueur lit les champs publics', async () => {
    await seedSession()
    for (const field of ['status', 'players', 'currentQuestion', 'answeredBy']) {
      await assertSucceeds(db(PLAYER).ref(`${SESSION}/${field}`).once('value'))
    }
  })

  test('un joueur ne lit pas answers', async () => {
    await seedSession({ answers: { 0: { [PLAYER]: { value: 1, submittedAt: 1 } } } })
    await assertFails(db(PLAYER).ref(`${SESSION}/answers`).once('value'))
    await assertFails(db(PLAYER).ref(`${SESSION}/answers/0/${PLAYER}`).once('value'))
  })

  test('un utilisateur non connecté ne lit rien', async () => {
    await seedSession()
    await assertFails(db(null).ref(`${SESSION}/status`).once('value'))
  })
})

describe('Exclure un joueur (salon)', () => {
  const lobbyPlayers = {
    [PLAYER]: { name: 'Léa', avatar: '🦊', connected: true },
    [OTHER]: { name: 'Tom', avatar: '🐼', connected: true },
  }

  test('l’hôte exclut un joueur : entrée retirée, identifiant gardé ; le joueur ne peut plus revenir', async () => {
    await seedSession({ status: 'lobby', players: lobbyPlayers })
    const update = removePlayerUpdate({ status: 'lobby', hostUid: HOST, players: lobbyPlayers }, PLAYER)
    await assertSucceeds(db(HOST).ref(SESSION).update(update as SessionUpdate))
    expect(await readAsAdmin(`${SESSION}/players/${PLAYER}`)).toBeNull()
    // Ni réinscription, ni présence.
    await assertFails(db(PLAYER).ref(`${SESSION}/players/${PLAYER}`).update({ name: 'Léa', avatar: '🦊', connected: true }))
    await assertFails(db(PLAYER).ref(`${SESSION}/players/${PLAYER}/connected`).set(true))
    // Les autres joueurs continuent normalement.
    await assertSucceeds(db(OTHER).ref(`${SESSION}/players/${OTHER}`).update({ name: 'Tommy', avatar: '🐼' }))
  })

  test('le joueur exclu lit sa propre exclusion, pas les autres joueurs ; seul l’hôte l’écrit', async () => {
    await seedSession({ status: 'lobby', players: { [OTHER]: lobbyPlayers[OTHER] }, banned: { [PLAYER]: true } })
    expect((await db(PLAYER).ref(`${SESSION}/banned/${PLAYER}`).once('value')).val()).toBe(true)
    await assertFails(db(OTHER).ref(`${SESSION}/banned/${PLAYER}`).once('value'))
    await assertFails(db(OTHER).ref(`${SESSION}/banned`).once('value'))
    await assertFails(db(PLAYER).ref(`${SESSION}/banned/${PLAYER}`).remove())
    await assertFails(db(OTHER).ref(`${SESSION}/banned/${OTHER}`).set(true))
    await assertFails(db(HOST).ref(`${SESSION}/banned/${OTHER}`).set('oui'))
  })
})

describe('Bluff : propositions masquées par l’hôte', () => {
  test('l’hôte masque et réaffiche ; tout le monde lit ; un joueur ne peut rien écrire', async () => {
    await seedSession({ status: 'vote', settings: { answerMode: 'bluff', speedBonus: false, control: false, teams: false } })
    await assertSucceeds(db(HOST).ref(`${SESSION}/bluffHidden/0/1`).set(true))
    // Clés numériques : la base peut rendre un tableau ; seul compte bluffHidden[question][choix].
    expect((await db('tv-uid').ref(`${SESSION}/bluffHidden`).once('value')).val()[0][1]).toBe(true)
    expect((await db(PLAYER).ref(`${SESSION}/bluffHidden/0`).once('value')).val()[1]).toBe(true)
    await assertSucceeds(db(HOST).ref(`${SESSION}/bluffHidden/0/1`).remove())
    await assertFails(db(PLAYER).ref(`${SESSION}/bluffHidden/0/2`).set(true))
    await assertFails(db(HOST).ref(`${SESSION}/bluffHidden/0/2`).set('oui'))
  })
})

describe('Catalogue', () => {
  const catalog = { questions: { 'quiz-1': { 0: { text: 'Q ?', correctIndex: 1 } } } }

  test('lecture de questions autorisée pour un utilisateur connecté', async () => {
    await seed(catalog)
    await assertSucceeds(db(PLAYER).ref('questions/quiz-1').once('value'))
  })

  test('écriture de questions refusée, même pour un hôte', async () => {
    await seed(catalog)
    await assertFails(db(HOST).ref('questions/quiz-1/0/correctIndex').set(2))
  })

  test('lecture de questions refusée sans connexion', async () => {
    await seed(catalog)
    await assertFails(db(null).ref('questions/quiz-1').once('value'))
  })
})

describe('Hôte et état de la partie', () => {
  test("création d'une session par son hôte", async () => {
    await assertSucceeds(db(HOST).ref(SESSION).set(session({ players: null })))
  })

  // Séquence exacte de app/src/lib/createGame.ts : lecture de hostUid, puis set de la session initiale.
  const initialSession = () => ({
    hostUid: HOST,
    quizId: 'culture-generale-1',
    status: 'lobby',
    settings: { answerMode: 'choice', speedBonus: true, control: false, teams: false },
    currentIndex: 0,
    phaseStartedAt: SERVER_TIME,
    createdAt: SERVER_TIME,
    phaseEndsAt: 0,
  })

  test("lecture de hostUid d'un code libre autorisée (valeur nulle)", async () => {
    const snapshot = await assertSucceeds(db(HOST).ref(`${SESSION}/hostUid`).once('value'))
    expect(snapshot.val()).toBeNull()
  })

  test('création de la session initiale exacte acceptée', async () => {
    await assertSucceeds(db(HOST).ref(SESSION).set(initialSession()))
    expect(await readAsAdmin(`${SESSION}/status`)).toBe('lobby')
  })

  // Thèmes du Quiz (maquette QN1-F) : les questions tirées sur la fiche sont écrites avec la partie.
  test('création avec les questions tirées sur la fiche acceptée', async () => {
    const initial = initialSession()
    const withDraw = {
      ...initial,
      settings: { ...initial.settings, themes: ['Histoire', 'Sport'], questionCount: 20 },
      questionRefs: ['histoire-de-france/hf-01', 'sport-1/sp-04'],
    }
    await assertSucceeds(db(HOST).ref(SESSION).set(withDraw))
    expect(await readAsAdmin(`${SESSION}/questionRefs`)).toEqual(['histoire-de-france/hf-01', 'sport-1/sp-04'])
  })

  test("création sur un code déjà pris par un autre hôte refusée", async () => {
    await seedSession({ hostUid: OTHER, status: 'lobby' })
    await assertFails(db(HOST).ref(SESSION).set(initialSession()))
  })

  test("création d'une session au nom d'un autre refusée", async () => {
    await assertFails(db(PLAYER).ref(SESSION).set(session({ players: null })))
  })

  test('session existante : un autre utilisateur ne peut pas la remplacer', async () => {
    await seedSession()
    await assertFails(db(OTHER).ref(SESSION).set(session({ hostUid: OTHER, players: null })))
  })

  test("l'hôte fait avancer l'état", async () => {
    await seedSession()
    await assertSucceeds(db(HOST).ref(`${SESSION}/status`).set('reveal'))
  })

  test("écriture de l'état par un non-hôte refusée", async () => {
    await seedSession()
    await assertFails(db(PLAYER).ref(`${SESSION}/status`).set('reveal'))
    await assertFails(db(PLAYER).ref(`${SESSION}/currentIndex`).set(1))
    await assertFails(db(PLAYER).ref(`${SESSION}/reveal`).set({ correctAnswer: 'Mercure' }))
  })

  test('hostUid ne peut pas changer', async () => {
    await seedSession()
    await assertFails(db(HOST).ref(`${SESSION}/hostUid`).set(OTHER))
  })

  test('currentQuestion refuse la bonne réponse, même écrite par l’hôte', async () => {
    await seedSession()
    await assertFails(
      db(HOST)
        .ref(`${SESSION}/currentQuestion`)
        .set({ text: 'Q ?', difficulty: 1, timeLimit: 20, correctIndex: 1 }),
    )
  })

  test('currentQuestion : difficulté de 1 à 4 (4 : Impossible, blind tests), rien d’autre', async () => {
    await seedSession()
    const ref = db(HOST).ref(`${SESSION}/currentQuestion`)
    await assertSucceeds(ref.set({ text: 'Q ?', difficulty: 4, timeLimit: 20 }))
    await assertFails(ref.set({ text: 'Q ?', difficulty: 5, timeLimit: 20 }))
    await assertFails(ref.set({ text: 'Q ?', difficulty: 0, timeLimit: 20 }))
  })

  test('statut inconnu refusé', async () => {
    await seedSession()
    await assertFails(db(HOST).ref(`${SESSION}/status`).set('finished'))
  })
})

describe('Blind test', () => {
  const URL = 'https://cdnt-preview.dzcdn.net/api/1/1/a.mp3?hdnea=exp=1791107825'
  const question = { text: 'Quel est ce morceau ?', difficulty: 1, timeLimit: 20 }
  // L'extrait dure tout le timer de la question (20 s) : début + timer ≤ 30 s.
  const audio = { url: URL, startS: 5, durationS: 20 }

  test('interrupteurs config/blindTestEnabled (apps 1.0.1 et 1.1.0) et config/blindTestV2Enabled : lisibles connecté, jamais modifiables depuis l’app', async () => {
    await seed({ config: { blindTestEnabled: false, blindTestV2Enabled: false } })
    for (const path of ['config/blindTestEnabled', 'config/blindTestV2Enabled']) {
      await assertSucceeds(db(PLAYER).ref(path).once('value'))
      await assertFails(db(null).ref(path).once('value'))
      await assertFails(db(HOST).ref(path).set(true))
    }
  })

  test('currentQuestion accepte un extrait (adresse https, début et durée valides)', async () => {
    await seedSession()
    await assertSucceeds(db(HOST).ref(`${SESSION}/currentQuestion`).set({ ...question, audio }))
  })

  test('extrait refusé : adresse non https, plus long que le timer, dépassement de la preview, champ inconnu', async () => {
    await seedSession()
    const ref = db(HOST).ref(`${SESSION}/currentQuestion`)
    await assertFails(ref.set({ ...question, audio: { ...audio, url: 'http://exemple.fr/a.mp3' } }))
    await assertFails(ref.set({ ...question, audio: { ...audio, startS: 0, durationS: 25 } }))
    await assertFails(ref.set({ ...question, audio: { ...audio, startS: 11 } }))
    await assertSucceeds(ref.set({ ...question, audio: { ...audio, startS: 10 } }))
    await assertFails(ref.set({ ...question, audio: { ...audio, trackId: '6297555' } }))
  })

  test('adresse renouvelée seule par l’hôte, jamais par un joueur', async () => {
    await seedSession({ currentQuestion: { ...question, audio } })
    await assertSucceeds(db(HOST).ref(`${SESSION}/currentQuestion/audio/url`).set(`${URL}x`))
    await assertFails(db(PLAYER).ref(`${SESSION}/currentQuestion/audio/url`).set(`${URL}y`))
  })

  test('extrait suivant (nextAudio) : écrit par l’hôte seul, lu par la TV présente et l’hôte, jamais par un joueur', async () => {
    const TV = 'tv-uid'
    await seedSession({ status: 'reveal', tvPresence: { [TV]: true } })
    const path = `${SESSION}/nextAudio`
    await assertSucceeds(db(HOST).ref(path).set(audio))
    await assertFails(db(PLAYER).ref(path).set(audio))
    await assertSucceeds(db(TV).ref(path).once('value'))
    await assertSucceeds(db(HOST).ref(path).once('value'))
    // Un joueur (ou un compte sans présence de TV) ne lit jamais le morceau à venir.
    await assertFails(db(PLAYER).ref(path).once('value'))
    await assertFails(db(OTHER).ref(path).once('value'))
    await assertFails(db(null).ref(path).once('value'))
    // Adresse renouvelée par l'hôte, effacement au début de la question suivante.
    await assertSucceeds(db(HOST).ref(`${path}/url`).set(`${URL}x`))
    await assertSucceeds(db(HOST).ref(path).remove())
  })

  test('extrait suivant refusé : adresse non https, dépassement de la preview, champ inconnu', async () => {
    await seedSession({ status: 'reveal' })
    const ref = db(HOST).ref(`${SESSION}/nextAudio`)
    await assertFails(ref.set({ ...audio, url: 'http://exemple.fr/a.mp3' }))
    await assertFails(ref.set({ ...audio, startS: 11 }))
    await assertFails(ref.set({ ...audio, trackId: '6297555' }))
    await assertFails(ref.set({ url: URL }))
  })

  test('reveal accepte titre, artiste et source ; source inconnue refusée', async () => {
    await seedSession({ status: 'reveal' })
    const ref = db(HOST).ref(`${SESSION}/reveal`)
    const music = { title: 'Alors on danse', artist: 'Stromae', source: 'deezer' }
    await assertSucceeds(ref.set({ correctAnswer: 'Alors on danse – Stromae', music }))
    await assertFails(ref.set({ correctAnswer: 'X', music: { ...music, source: 'autre' } }))
  })
})

describe('Pas à pas (settings.stepByStep)', () => {
  const stepSettings = { answerMode: 'choice', speedBonus: true, control: false, teams: false, stepByStep: true }

  test('réglage booléen accepté à la création, valeur non booléenne refusée', async () => {
    await assertSucceeds(db(HOST).ref(SESSION).set(session({ players: null, settings: stepSettings })))
    await assertFails(db(HOST).ref(`${SESSION}/settings/stepByStep`).set('oui'))
  })

  test('partie créée avec les réglages par défaut (Pas à pas, depuis le retour du test fermé) : acceptée', async () => {
    expect(DEFAULT_SESSION_SETTINGS.stepByStep).toBe(true)
    await assertSucceeds(db(HOST).ref(SESSION).set(session({ players: null, status: 'lobby', settings: DEFAULT_SESSION_SETTINGS })))
  })

  test('partie sans le champ (créée avant ce réglage) : toujours valide', async () => {
    await assertSucceeds(db(HOST).ref(SESSION).set(session({ players: null })))
  })

  test('moteur : révélation en attente, pause, reprise, puis « Question suivante » acceptés par les règles', async () => {
    const gameQuestions = selectGameQuestions(QUESTIONS.slice(0, 2))
    const start = makeSession({
      status: 'question',
      currentIndex: 0,
      questionCount: 2,
      phaseStartedAt: Date.now() - 5_000,
      phaseEndsAt: Date.now() + 15_000,
      settings: { answerMode: 'choice', speedBonus: true, control: false, teams: false, stepByStep: true },
    })
    await seed({ sessions: { [CODE]: start } })
    const read = async () => (await readAsAdmin(SESSION)) as Session
    const write = (update: SessionUpdate | null) => {
      expect(update).not.toBeNull()
      return assertSucceeds(db(HOST).ref(SESSION).update(update as SessionUpdate))
    }

    await write(transitionUpdate(await read(), gameQuestions, { status: 'question', currentIndex: 0 }, Date.now()))
    expect(await read()).toMatchObject({ status: 'reveal', phaseEndsAt: 0 })
    await write(pauseUpdate(await read(), Date.now()))
    await write(resumeUpdate(await read(), Date.now()))
    expect(await read()).toMatchObject({ status: 'reveal', phaseEndsAt: 0 })
    await write(transitionUpdate(await read(), gameQuestions, { status: 'reveal', currentIndex: 0 }, Date.now()))
    // Le classement attend lui aussi l'hôte ; pause et reprise le laissent en attente.
    expect(await read()).toMatchObject({ status: 'scores', phaseEndsAt: 0 })
    await write(pauseUpdate(await read(), Date.now()))
    await write(resumeUpdate(await read(), Date.now()))
    expect(await read()).toMatchObject({ status: 'scores', phaseEndsAt: 0 })
    await write(transitionUpdate(await read(), gameQuestions, { status: 'scores', currentIndex: 0 }, Date.now()))
    // 3-2-1 avant la question suivante, puis la question.
    expect(await read()).toMatchObject({ status: 'starting', currentIndex: 1 })
    await write(transitionUpdate(await read(), gameQuestions, { status: 'starting', currentIndex: 1 }, Date.now()))
    expect(await read()).toMatchObject({ status: 'question', currentIndex: 1 })
  })

  test('moteur, blind test : extrait suivant (nextAudio) publié à la révélation, gardé au 3-2-1, effacé à la question suivante', async () => {
    const TV = 'tv-uid'
    const musicQuestions = selectGameQuestions(QUESTIONS.slice(0, 2)).map((question, index) => ({
      ...question,
      music: { source: 'deezer' as const, id: String(index), title: `Titre ${index}`, artist: 'Artiste', startS: 0 },
    }))
    const urls = Object.fromEntries(musicQuestions.map((question, index) => [question.id, `https://cdnt-preview.dzcdn.net/${index}.mp3?hdnea=exp=1`]))
    const start = makeSession({
      status: 'question',
      currentIndex: 0,
      questionCount: 2,
      phaseStartedAt: Date.now() - 5_000,
      phaseEndsAt: Date.now() + 15_000,
      settings: { answerMode: 'choice', speedBonus: false, control: false, teams: false, stepByStep: true },
      tvPresence: { [TV]: true },
    })
    await seed({ sessions: { [CODE]: start } })
    const read = async () => (await readAsAdmin(SESSION)) as Session
    const write = (update: SessionUpdate | null) => {
      expect(update).not.toBeNull()
      return assertSucceeds(db(HOST).ref(SESSION).update(update as SessionUpdate))
    }

    await write(transitionUpdate(await read(), musicQuestions, { status: 'question', currentIndex: 0 }, Date.now(), urls))
    expect((await read()).nextAudio).toEqual({ url: urls[musicQuestions[1].id], startS: 0, durationS: 20 })
    // La TV présente le lit ; un joueur jamais.
    await assertSucceeds(db(TV).ref(`${SESSION}/nextAudio`).once('value'))
    await assertFails(db(PLAYER).ref(`${SESSION}/nextAudio`).once('value'))
    await write(transitionUpdate(await read(), musicQuestions, { status: 'reveal', currentIndex: 0 }, Date.now(), urls))
    await write(transitionUpdate(await read(), musicQuestions, { status: 'scores', currentIndex: 0 }, Date.now(), urls))
    expect(await read()).toMatchObject({ status: 'starting', nextAudio: { url: urls[musicQuestions[1].id] } })
    await write(transitionUpdate(await read(), musicQuestions, { status: 'starting', currentIndex: 1 }, Date.now(), urls))
    const asked = await read()
    expect(asked).toMatchObject({ status: 'question', currentIndex: 1, currentQuestion: { audio: { url: urls[musicQuestions[1].id] } } })
    expect(asked.nextAudio).toBeUndefined()
  })
})

// Pas à pas : 3-2-1 (STARTING) entre deux questions, sur l'émulateur, avec les updates du moteur (spec 5.1).
// Aucune règle nouvelle : status accepte déjà « starting », currentIndex tout entier positif, et un joueur ne
// répond qu'en QUESTION. Un hôte par test : la vraie coupure (goOffline) ne gêne pas les autres.
// Léa (PLAYER) et Tom (OTHER), inscrits avant le lancement.
const PLAYERS_OF_COUNTDOWN: Session['players'] = {
  [PLAYER]: player('Léa'),
  [OTHER]: player('Tom', { avatar: '🐼' }),
}

describe('Pas à pas : 3-2-1 avant chaque question suivante', () => {
  const GAME = selectGameQuestions(QUESTIONS.slice(0, 2))
  const STEP = { answerMode: 'choice', speedBonus: true, control: false, teams: false, stepByStep: true } as const
  const read = async () => (await readAsAdmin(SESSION)) as Session

  // Classement de la question 1 en attente de l'hôte, Léa (PLAYER) et Tom (OTHER) inscrits.
  async function seedAwaitingScores(host: string, players: Session['players'] = PLAYERS_OF_COUNTDOWN) {
    const scores = makeSession({
      hostUid: host,
      status: 'scores',
      currentIndex: 0,
      questionCount: 2,
      phaseStartedAt: Date.now() - 1_000,
      phaseEndsAt: 0,
      settings: STEP,
      players,
    })
    await seed({ sessions: { [CODE]: scores } })
  }

  async function write(host: string, update: SessionUpdate | null) {
    expect(update).not.toBeNull()
    await assertSucceeds(db(host).ref(SESSION).update(update as SessionUpdate))
  }

  // « Question suivante » de l'hôte : 3-2-1 écrit par le moteur.
  async function nextQuestion(host: string) {
    await write(host, transitionUpdate(await read(), GAME, { status: 'scores', currentIndex: 0 }, Date.now()))
  }

  test('« Question suivante » : 3-2-1 accepté, lu champ par champ par un joueur et la TV, puis la question', async () => {
    const host = 'countdown-host-1'
    await seedAwaitingScores(host)
    await nextQuestion(host)
    const starting = await read()
    expect(starting).toMatchObject({ status: 'starting', currentIndex: 1, questionCount: 2 })
    expect(starting.currentQuestion).toBeUndefined()
    // Joueur et TV : champs publics lus un par un, comme useLiveSession et usePlayerSession.
    for (const reader of [PLAYER, 'countdown-tv-1']) {
      for (const field of ['status', 'currentIndex', 'questionCount', 'phaseStartedAt', 'phaseEndsAt', 'settings']) {
        await assertSucceeds(db(reader).ref(`${SESSION}/${field}`).once('value'))
      }
    }
    expect((await db(PLAYER).ref(`${SESSION}/status`).once('value')).val()).toBe('starting')
    await write(host, transitionUpdate(await read(), GAME, { status: 'starting', currentIndex: 1 }, Date.now()))
    expect(await read()).toMatchObject({ status: 'question', currentIndex: 1 })
  })

  test('pendant le décompte, personne ne répond ; à l’affichage de la question, la réponse est acceptée', async () => {
    const host = 'countdown-host-2'
    await seedAwaitingScores(host)
    await nextQuestion(host)
    await assertFails(submitAnswer(PLAYER, 1, 2))
    await assertFails(submitAnswer(PLAYER, 0, 2))
    await write(host, transitionUpdate(await read(), GAME, { status: 'starting', currentIndex: 1 }, Date.now()))
    await assertSucceeds(submitAnswer(PLAYER, 1, 2))
  })

  test('pause puis reprise pendant le décompte : acceptées, temps restant gardé, puis la question', async () => {
    const host = 'countdown-host-3'
    await seedAwaitingScores(host)
    await nextQuestion(host)
    await write(host, pauseUpdate(await read(), Date.now()))
    const paused = await read()
    expect(paused).toMatchObject({ status: 'paused', pausedFrom: 'starting', currentIndex: 1 })
    expect(paused.remainingMs).toBeGreaterThan(0)
    await write(host, resumeUpdate(paused, Date.now()))
    expect(await read()).toMatchObject({ status: 'starting', currentIndex: 1 })
    await write(host, transitionUpdate(await read(), GAME, { status: 'starting', currentIndex: 1 }, Date.now()))
    expect(await read()).toMatchObject({ status: 'question', currentIndex: 1 })
  })

  test('hôte qui quitte l’appli pendant le décompte : hostLeftAt par le serveur, absence lue, suppression refusée avant le délai ; retour, pause, puis la question', OFFLINE_TEST_TIMEOUT, async () => {
    const host = 'countdown-host-4'
    await seedAwaitingScores(host)
    await nextQuestion(host)
    const hostDb = db(host)
    await assertSucceeds(hostDb.ref(SESSION).onDisconnect().update({ hostLeftAt: SERVER_TIME }))
    hostDb.goOffline()
    let hostLeftAt: unknown = null
    for (let attempt = 0; attempt < 50 && typeof hostLeftAt !== 'number'; attempt++) {
      await new Promise((resolve) => setTimeout(resolve, 100))
      hostLeftAt = await readAsAdmin(`${SESSION}/hostLeftAt`)
    }
    expect(typeof hostLeftAt).toBe('number')
    // Joueur et TV voient l'absence pendant le 3-2-1 ; la partie n'est pas supprimable avant 5 min.
    const seen = (await db(PLAYER).ref(`${SESSION}/hostLeftAt`).once('value')).val()
    expect(isHostAway({ status: (await read()).status, hostLeftAt: seen })).toBe(true)
    await assertFails(db('countdown-tv-4').ref(SESSION).remove())
    // Retour de l'hôte (autre connexion du même compte) : pause avec le temps restant, absence effacée.
    hostDb.goOnline()
    const back = await read()
    await write(host, hostReturnUpdate(back))
    const returned = await read()
    expect(returned).toMatchObject({ status: 'paused', pausedFrom: 'starting', currentIndex: 1 })
    expect(returned.hostLeftAt).toBeUndefined()
    await write(host, resumeUpdate(returned, Date.now()))
    await write(host, transitionUpdate(await read(), GAME, { status: 'starting', currentIndex: 1 }, Date.now()))
    expect(await read()).toMatchObject({ status: 'question', currentIndex: 1 })
  })

  test('joueur en retard pendant le décompte : un nouveau venu est refusé ; un inscrit qui se reconnecte revient et répond à la question', async () => {
    const host = 'countdown-host-5'
    await seedAwaitingScores(host, { ...PLAYERS_OF_COUNTDOWN, [OTHER]: { ...PLAYERS_OF_COUNTDOWN[OTHER], connected: false } })
    await nextQuestion(host)
    await assertFails(db('countdown-late-5').ref(`${SESSION}/players/countdown-late-5`).update({ name: 'Zoé', avatar: '🐱', connected: true }))
    await assertSucceeds(db(OTHER).ref(`${SESSION}/players/${OTHER}/connected`).set(true))
    await write(host, transitionUpdate(await read(), GAME, { status: 'starting', currentIndex: 1 }, Date.now()))
    await assertSucceeds(submitAnswer(OTHER, 1, 0))
  })
})

describe('Suspense (settings.suspense)', () => {
  const suspenseSettings = { answerMode: 'choice', speedBonus: true, control: false, teams: false, suspense: true }

  test('réglage booléen accepté, valeur non booléenne refusée', async () => {
    await assertSucceeds(db(HOST).ref(SESSION).set(session({ players: null, settings: suspenseSettings })))
    await assertFails(db(HOST).ref(`${SESSION}/settings/suspense`).set(1))
  })

  test('moteur : révélation puis question suivante directement, accepté par les règles', async () => {
    const gameQuestions = selectGameQuestions(QUESTIONS.slice(0, 2))
    const start = makeSession({
      status: 'reveal',
      currentIndex: 0,
      questionCount: 2,
      phaseStartedAt: Date.now() - 5_000,
      phaseEndsAt: Date.now() + 1_000,
      settings: { answerMode: 'choice', speedBonus: true, control: false, teams: false, suspense: true },
    })
    await seed({ sessions: { [CODE]: start } })
    const current = (await readAsAdmin(SESSION)) as Session
    const update = transitionUpdate(current, gameQuestions, { status: 'reveal', currentIndex: 0 }, Date.now())
    await assertSucceeds(db(HOST).ref(SESSION).update(update as SessionUpdate))
    expect(await readAsAdmin(SESSION)).toMatchObject({ status: 'question', currentIndex: 1 })
  })
})

describe('Nombre de questions (questionCount)', () => {
  // Écritures du lancement : un seul update() multi-chemins, comme le fera le moteur de l'hôte.
  function launch(uid: string, questionCount: unknown) {
    return db(uid)
      .ref(SESSION)
      .update({
        status: 'starting',
        questionCount,
        currentIndex: 0,
        phaseStartedAt: Date.now(),
        phaseEndsAt: Date.now() + 3_000,
      })
  }

  test('lecture par un joueur et par la TV (autre utilisateur connecté)', async () => {
    await seedSession({ questionCount: 10 })
    expect((await assertSucceeds(db(PLAYER).ref(`${SESSION}/questionCount`).once('value'))).val()).toBe(10)
    expect((await assertSucceeds(db(OTHER).ref(`${SESSION}/questionCount`).once('value'))).val()).toBe(10)
  })

  test('lecture refusée sans connexion', async () => {
    await seedSession({ questionCount: 10 })
    await assertFails(db(null).ref(`${SESSION}/questionCount`).once('value'))
  })

  test('écriture par un joueur refusée', async () => {
    await seedSession({ status: 'starting' })
    await assertFails(db(PLAYER).ref(`${SESSION}/questionCount`).set(10))
    await seedSession({ status: 'lobby' })
    await assertFails(launch(PLAYER, 10))
  })

  test("lancement par l'hôte : status starting et questionCount dans le même update", async () => {
    await seedSession({ status: 'lobby' })
    await assertSucceeds(launch(HOST, 10))
    expect(await readAsAdmin(`${SESSION}/questionCount`)).toBe(10)
  })

  test('écriture de questionCount en lobby, sans lancement, refusée', async () => {
    await seedSession({ status: 'lobby' })
    await assertFails(db(HOST).ref(`${SESSION}/questionCount`).set(10))
  })

  test('écriture de questionCount hors passage à starting refusée (pendant question)', async () => {
    await seedSession({ status: 'question', questionCount: 10 })
    await assertFails(db(HOST).ref(`${SESSION}/questionCount`).set(8))
    await assertFails(db(HOST).ref(SESSION).update({ currentIndex: 1, questionCount: 8 }))
  })

  test('valeurs 0, 51 et 2,5 refusées', async () => {
    for (const value of [0, 51, 2.5, '10']) {
      await seedSession({ status: 'lobby' })
      await assertFails(launch(HOST, value))
    }
  })

  test('update multi-chemins vers question sans toucher questionCount accepté', async () => {
    await seedSession({ status: 'starting', questionCount: 10 })
    await assertSucceeds(
      db(HOST)
        .ref(SESSION)
        .update({ status: 'question', currentIndex: 0, phaseStartedAt: Date.now(), phaseEndsAt: Date.now() + 20_000 }),
    )
    expect(await readAsAdmin(`${SESSION}/questionCount`)).toBe(10)
  })

  test("nouvelle valeur acceptée quand l'hôte relance une partie (lobby puis starting)", async () => {
    await seedSession({ status: 'lobby', questionCount: 10 })
    await assertSucceeds(launch(HOST, 7))
    expect(await readAsAdmin(`${SESSION}/questionCount`)).toBe(7)
  })
})

describe('Partie tirée dans des thèmes (« Ta partie », maquette QN1-G)', () => {
  const settingsPath = `${SESSION}/settings`

  test('settings.levels : easy, medium, hard seulement, 1 à 3, sans doublon', async () => {
    await seedSession({ status: 'lobby' })
    await assertSucceeds(db(HOST).ref(`${settingsPath}/levels`).set(['hard']))
    await assertSucceeds(db(HOST).ref(`${settingsPath}/levels`).set(['easy', 'hard']))
    await assertSucceeds(db(HOST).ref(`${settingsPath}/levels`).set(['easy', 'medium', 'hard']))
    await assertFails(db(HOST).ref(`${settingsPath}/levels`).set(['facile']))
    await assertFails(db(HOST).ref(`${settingsPath}/levels`).set(['hard', 'hard']))
    await assertFails(db(HOST).ref(`${settingsPath}/levels`).set(['easy', 'medium', 'hard', 'easy']))
    await assertFails(db(HOST).ref(`${settingsPath}/levels`).set([3]))
    await assertFails(db(PLAYER).ref(`${settingsPath}/levels`).set(['easy']))
  })

  // La limite de 3 thèmes est appliquée par l'appli ; les règles acceptent jusqu'à 10 thèmes, car des versions
  // déjà installées (ancienne barre « Tous les thèmes ») en envoient jusqu'à 8.
  test('settings.themes : jusqu’à 10 thèmes (anciennes versions de l’appli : 8)', async () => {
    await seedSession({ status: 'lobby' })
    const eightThemes = ['Cinéma et séries', 'Culture générale', 'Géographie', 'Histoire', 'Loisirs', 'Musique', 'Sciences et nature', 'Sport']
    await assertSucceeds(db(HOST).ref(`${settingsPath}/themes`).set(['Histoire', 'Sport', 'Musique']))
    await assertSucceeds(db(HOST).ref(`${settingsPath}/themes`).set(eightThemes))
    await assertSucceeds(db(HOST).ref(`${settingsPath}/themes`).set([...eightThemes, 'Thème 9', 'Thème 10']))
    await assertFails(db(HOST).ref(`${settingsPath}/themes`).set([...eightThemes, 'Thème 9', 'Thème 10', 'Thème 11']))
  })

  // Blur : « Mélange » écrit tous les thèmes du catalogue dans la partie.
  test('settings.themes : jusqu’à 30 thèmes pour une partie de Blur, toujours 10 pour les autres jeux', async () => {
    const settings = (count: number, images: boolean) => ({
      answerMode: 'choice', control: false, speedBonus: false, teams: false, questionCount: 10,
      themes: Array.from({ length: count }, (_, index) => `Thème ${index + 1}`),
      ...(images && { images: true }),
    })
    const change = (count: number, images: boolean) => db(HOST).ref(settingsPath).set(settings(count, images))
    await seedSession({ status: 'lobby' })
    await env.withSecurityRulesDisabled((admin) => admin.database().ref('config/zoomEnabled').set(true))
    await assertSucceeds(change(10, true))
    await assertSucceeds(change(11, true))
    await assertSucceeds(change(30, true))
    await assertFails(change(31, true))
    await assertSucceeds(change(10, false))
    await assertFails(change(11, false))
  })

  // Réglages tels que les écrivent les versions de l'appli d'avant « Ta partie » (sans levels, 10 / 20 / 30
  // questions, « Tous les thèmes ») : toujours acceptés.
  test('création par une ancienne version de l’appli acceptée', async () => {
    await seed({})
    await assertSucceeds(
      db(HOST)
        .ref(SESSION)
        .set({
          hostUid: HOST,
          quizId: 'histoire-de-france',
          status: 'lobby',
          settings: {
            answerMode: 'choice',
            speedBonus: true,
            control: false,
            teams: false,
            themes: ['Cinéma et séries', 'Culture générale', 'Géographie', 'Histoire', 'Loisirs', 'Musique', 'Sciences et nature', 'Sport'],
            questionCount: 30,
          },
          currentIndex: 0,
          phaseStartedAt: SERVER_TIME,
          phaseEndsAt: 0,
        }),
    )
    await assertSucceeds(db(HOST).ref(`${SESSION}/questionRefs`).set(['histoire-de-france/hf-01']))
    // Gribouille : mots tirés au salon, l'hôte seul les lit.
    await assertSucceeds(db(HOST).ref(`${SESSION}/questionRefs`).set(['dessine-moi/pomme-de-terre']))
    await assertFails(db(PLAYER).ref(`${SESSION}/questionRefs`).once('value'))
    await assertFails(db('tv-uid').ref(`${SESSION}/questionRefs`).once('value'))
    await assertSucceeds(db(HOST).ref(`${settingsPath}/quizIds`).set(['bluff-betes']))
    await assertSucceeds(db(HOST).ref(`${settingsPath}/questionCount`).set(15))
  })

  test('settings.questionCount : tout entier de 1 à 30', async () => {
    await seedSession({ status: 'lobby' })
    for (const value of [1, 18, 30]) await assertSucceeds(db(HOST).ref(`${settingsPath}/questionCount`).set(value))
    for (const value of [0, 31, 12.5, '20']) await assertFails(db(HOST).ref(`${settingsPath}/questionCount`).set(value))
  })

  test('partie de 18 questions de bout en bout : création, lancement, champ public lu par un joueur et la TV', async () => {
    await seed({})
    const questions = Array.from({ length: 18 }, (_, index) => makeQuestion(index))
    const refs = questions.map((question) => `sport-1/${question.id}`)
    await assertSucceeds(
      db(HOST)
        .ref(SESSION)
        .set({
          hostUid: HOST,
          quizId: 'sport-1',
          status: 'lobby',
          settings: { answerMode: 'choice', speedBonus: true, control: false, teams: false, themes: ['Sport'], levels: ['hard'], questionCount: 18 },
          currentIndex: 0,
          phaseStartedAt: SERVER_TIME,
          phaseEndsAt: 0,
          questionRefs: refs,
        }),
    )
    // Deux joueurs dans le salon (inscription testée ailleurs).
    await env.withSecurityRulesDisabled(async (context) => {
      await context.database().ref(`${SESSION}/players`).set({ [HOST]: player('Hôte'), [PLAYER]: player('Léa') })
    })
    const lobby = (await readAsAdmin(SESSION)) as Session
    const launch = launchUpdate(lobby, questions, Date.now())
    expect(launch.ok).toBe(true)
    await assertSucceeds(db(HOST).ref(SESSION).update(launch.ok ? launch.update : {}))
    expect(await readAsAdmin(`${SESSION}/questionCount`)).toBe(18)
    expect((await assertSucceeds(db(PLAYER).ref(`${SESSION}/questionCount`).once('value'))).val()).toBe(18)
    expect((await assertSucceeds(db(OTHER).ref(`${SESSION}/questionCount`).once('value'))).val()).toBe(18)
    expect((await assertSucceeds(db(PLAYER).ref(`${settingsPath}/questionCount`).once('value'))).val()).toBe(18)
    // Première question : le moteur passe à QUESTION sans toucher au nombre.
    const started = (await readAsAdmin(SESSION)) as Session
    const toQuestion = transitionUpdate(started, questions, { status: 'starting', currentIndex: 0 }, Date.now())
    await assertSucceeds(db(HOST).ref(SESSION).update(toQuestion as SessionUpdate))
    expect(await readAsAdmin(SESSION)).toMatchObject({ status: 'question', currentIndex: 0, questionCount: 18 })
  })
})

describe('Joueurs', () => {
  const entry = (name: string) => ({ name, avatar: '🐼', connected: true })

  test('inscription en lobby (écriture champ par champ)', async () => {
    await seedSession({ status: 'lobby' })
    await assertSucceeds(db(OTHER).ref(`${SESSION}/players/${OTHER}`).update(entry('Tom')))
  })

  // Les droits du joueur portent sur name, avatar et connected, pas sur l'entrée entière :
  // le client doit utiliser update() (vérifié champ par champ), pas set().
  test("inscription par remplacement de l'entrée entière (set) refusée", async () => {
    await seedSession({ status: 'lobby' })
    await assertFails(db(OTHER).ref(`${SESSION}/players/${OTHER}`).set(entry('Tom')))
  })

  test('inscription après le lancement refusée', async () => {
    await seedSession({ status: 'question' })
    await assertFails(db(OTHER).ref(`${SESSION}/players/${OTHER}`).update(entry('Tom')))
  })

  test('pseudo de 13 caractères refusé', async () => {
    await seedSession({ status: 'lobby' })
    await assertFails(db(OTHER).ref(`${SESSION}/players/${OTHER}`).update(entry('A'.repeat(13))))
  })

  test('pseudo de 1 caractère refusé, de 2 et 12 caractères accepté', async () => {
    await seedSession({ status: 'lobby' })
    const ref = db(OTHER).ref(`${SESSION}/players/${OTHER}`)
    await assertFails(ref.update(entry('A')))
    await assertSucceeds(ref.update(entry('Al')))
    await assertSucceeds(ref.update(entry('A'.repeat(12))))
  })

  test('pseudo entouré d’espaces refusé', async () => {
    await seedSession({ status: 'lobby' })
    await assertFails(db(OTHER).ref(`${SESSION}/players/${OTHER}`).update(entry(' Tom ')))
  })

  test("inscription au nom d'un autre joueur refusée", async () => {
    await seedSession({ status: 'lobby' })
    await assertFails(db(PLAYER).ref(`${SESSION}/players/${OTHER}`).update(entry('Tom')))
  })

  // Modification du profil en lobby : même appel que le client (update sur name et avatar).
  const profile = { name: 'Léa B', avatar: '🐸' }

  test('modification du pseudo et de l’avatar acceptée en lobby', async () => {
    await seedSession({ status: 'lobby' })
    await assertSucceeds(db(PLAYER).ref(`${SESSION}/players/${PLAYER}`).update(profile))
    expect(await readAsAdmin(`${SESSION}/players/${PLAYER}`)).toMatchObject({ ...profile, connected: true })
  })

  test('modification de l’avatar seul acceptée en lobby', async () => {
    await seedSession({ status: 'lobby' })
    await assertSucceeds(db(PLAYER).ref(`${SESSION}/players/${PLAYER}`).update({ name: 'Léa', avatar: '🐸' }))
  })

  test('modification du profil refusée dès que la partie est lancée', async () => {
    for (const status of ['starting', 'question', 'paused', 'ended']) {
      await seedSession({ status })
      await assertFails(db(PLAYER).ref(`${SESSION}/players/${PLAYER}`).update(profile))
    }
  })

  test("modification du profil d'un autre joueur refusée", async () => {
    await seedSession({ status: 'lobby' })
    await assertFails(db(OTHER).ref(`${SESSION}/players/${PLAYER}`).update(profile))
  })

  test('score écrit par un joueur refusé', async () => {
    await seedSession()
    await assertFails(db(PLAYER).ref(`${SESSION}/players/${PLAYER}/score`).set(9999))
  })

  test('rang écrit par un joueur refusé', async () => {
    await seedSession()
    await assertFails(db(PLAYER).ref(`${SESSION}/players/${PLAYER}/rank`).set(1))
  })

  test("l'hôte écrit score et rang", async () => {
    await seedSession()
    await assertSucceeds(db(HOST).ref(`${SESSION}/players/${PLAYER}`).update({ score: 180, rank: 1 }))
  })

  test('un joueur inscrit met à jour sa présence pendant la partie', async () => {
    await seedSession({ status: 'question' })
    await assertSucceeds(db(PLAYER).ref(`${SESSION}/players/${PLAYER}/connected`).set(false))
  })
})

describe('Réponses', () => {
  test('réponse dans les temps acceptée, avec answeredBy', async () => {
    await seedSession()
    await assertSucceeds(submitAnswer(PLAYER, 0, 1))
  })

  test('réponse hors de l’état question refusée', async () => {
    for (const status of ['lobby', 'starting', 'reveal', 'scores', 'paused', 'ended']) {
      await seedSession({ status })
      await assertFails(submitAnswer(PLAYER, 0, 1))
    }
  })

  test('réponse à une autre question que la question courante refusée', async () => {
    await seedSession({ currentIndex: 2 })
    await assertFails(submitAnswer(PLAYER, 1, 1))
  })

  test('double réponse refusée', async () => {
    await seedSession()
    await assertSucceeds(submitAnswer(PLAYER, 0, 1))
    await assertFails(submitAnswer(PLAYER, 0, 2))
    await assertFails(db(PLAYER).ref(`${SESSION}/answers/0/${PLAYER}/value`).set(2))
  })

  test('réponse après phaseEndsAt + 1 s refusée', async () => {
    await seedSession({ phaseEndsAt: Date.now() - 5_000 })
    await assertFails(submitAnswer(PLAYER, 0, 1))
  })

  test('réponse juste après phaseEndsAt, dans la tolérance, acceptée', async () => {
    await seedSession({ phaseEndsAt: Date.now() - 200 })
    await assertSucceeds(submitAnswer(PLAYER, 0, 1))
  })

  test('horodatage fourni par le téléphone refusé', async () => {
    await seedSession()
    await assertFails(
      db(PLAYER)
        .ref(`${SESSION}/answers/0/${PLAYER}`)
        .set({ value: 1, submittedAt: Date.now() - 10_000 }),
    )
  })

  test('answeredBy sans answers refusé', async () => {
    await seedSession()
    await assertFails(db(PLAYER).ref(`${SESSION}/answeredBy/0/${PLAYER}`).set(true))
  })

  test('réponse au nom d’un autre joueur refusée', async () => {
    await seedSession()
    await assertFails(
      db(PLAYER)
        .ref(SESSION)
        .update({
          [`answers/0/${OTHER}`]: { value: 1, submittedAt: SERVER_TIME },
          [`answeredBy/0/${OTHER}`]: true,
        }),
    )
  })

  test('réponse d’un utilisateur non inscrit refusée', async () => {
    await seedSession()
    await assertFails(submitAnswer(OTHER, 0, 1))
  })

  test('un joueur ne peut pas écrire correct ni points', async () => {
    await seedSession()
    await assertFails(submitAnswer(PLAYER, 0, 1, { correct: true }))
    await assertFails(submitAnswer(PLAYER, 0, 1, { points: 200 }))
  })

  test('réponse libre de 60 caractères acceptée, de 61 refusée', async () => {
    await seedSession({ settings: { answerMode: 'free', speedBonus: true, control: false, teams: false } })
    await assertFails(submitAnswer(PLAYER, 0, 'a'.repeat(61)))
    await assertSucceeds(submitAnswer(PLAYER, 0, 'a'.repeat(60)))
  })

  test('index de proposition hors de 0 à 3 refusé', async () => {
    await seedSession()
    await assertFails(submitAnswer(PLAYER, 0, 4))
  })

  // Même écriture que app/src/lib/submitAnswer.ts : ce que la base contient ensuite.
  test('le client enregistre exactement value, submittedAt (heure du serveur) et answeredBy', async () => {
    await seedSession()
    const before = Date.now()
    await assertSucceeds(submitAnswer(PLAYER, 0, 1))
    const answer = (await readAsAdmin(`${SESSION}/answers/0/${PLAYER}`)) as Data
    expect(Object.keys(answer).sort()).toEqual(['submittedAt', 'value'])
    expect(answer.value).toBe(1)
    expect(answer.submittedAt).toBeTypeOf('number')
    expect(answer.submittedAt as number).toBeGreaterThanOrEqual(before - 1_000)
    expect(await readAsAdmin(`${SESSION}/answeredBy/0/${PLAYER}`)).toBe(true)
  })

  test('la proposition 0 est acceptée', async () => {
    await seedSession()
    await assertSucceeds(submitAnswer(PLAYER, 0, 0))
  })

  // Après un refus, le client relit answeredBy pour distinguer « déjà répondu » de « trop tard ».
  test('après un refus, le joueur lit sa propre entrée answeredBy', async () => {
    await seedSession()
    const answeredBy = db(PLAYER).ref(`${SESSION}/answeredBy/0/${PLAYER}`)
    expect((await assertSucceeds(answeredBy.once('value'))).val()).toBeNull()
    await submitAnswer(PLAYER, 0, 1)
    await assertFails(submitAnswer(PLAYER, 0, 2))
    expect((await assertSucceeds(answeredBy.once('value'))).val()).toBe(true)
  })

  test("l'hôte inscrit comme joueur répond avec la même écriture", async () => {
    await seedSession({
      players: { [HOST]: { name: 'Hôte', avatar: '🐸', score: 0, rank: 1, connected: true } },
    })
    await assertSucceeds(submitAnswer(HOST, 0, 3))
    expect(await readAsAdmin(`${SESSION}/answeredBy/0/${HOST}`)).toBe(true)
  })

  test("l'hôte complète la réponse avec correct et points", async () => {
    await seedSession()
    await submitAnswer(PLAYER, 0, 1)
    await assertSucceeds(db(HOST).ref(`${SESSION}/answers/0/${PLAYER}`).update({ correct: true, points: 180 }))
  })
})

describe('Parcours complet', () => {
  test('un joueur s’inscrit en lobby, puis répond dans les temps', async () => {
    await seedSession({ status: 'lobby', players: null })
    await assertSucceeds(
      db(OTHER).ref(`${SESSION}/players/${OTHER}`).update({ name: 'Tom', avatar: '🐼', connected: true }),
    )
    await assertSucceeds(
      db(HOST)
        .ref(SESSION)
        .update({ status: 'question', currentIndex: 0, phaseEndsAt: Date.now() + 20_000 }),
    )
    await assertSucceeds(submitAnswer(OTHER, 0, 2))
    await assertSucceeds(db(PLAYER).ref(`${SESSION}/answeredBy/0/${OTHER}`).once('value'))
  })
})

describe('Présence (onDisconnect)', () => {
  // Le serveur exécute l'écriture après la déconnexion : on attend qu'elle apparaisse.
  async function waitForValue(path: string, expected: unknown) {
    for (let attempt = 0; attempt < 50; attempt++) {
      if ((await readAsAdmin(path)) === expected) return
      await new Promise((resolve) => setTimeout(resolve, 100))
    }
    throw new Error(`${path} n'a pas pris la valeur ${String(expected)}`)
  }

  test('connected passe à false quand le joueur se déconnecte', OFFLINE_TEST_TIMEOUT, async () => {
    await seedSession()
    const playerDb = db(PLAYER)
    const connectedRef = playerDb.ref(`${SESSION}/players/${PLAYER}/connected`)
    await assertSucceeds(connectedRef.onDisconnect().set(false))
    playerDb.goOffline()
    await waitForValue(`${SESSION}/players/${PLAYER}/connected`, false)
    expect(await readAsAdmin(`${SESSION}/players/${PLAYER}/connected`)).toBe(false)
  })

  // Séquence exacte du client joueur (app/src/lib/joinGame.ts puis hooks/usePresence.ts).
  test("inscription par update, puis présence : seul connected change à la déconnexion", OFFLINE_TEST_TIMEOUT, async () => {
    await seedSession({ status: 'lobby', players: null })
    const playerDb = db(OTHER)
    const playerRef = playerDb.ref(`${SESSION}/players/${OTHER}`)
    await assertSucceeds(playerRef.update({ name: 'Tom', avatar: '🐼', connected: true }))
    await assertSucceeds(playerRef.child('connected').onDisconnect().set(false))
    await assertSucceeds(playerRef.child('connected').set(true))
    playerDb.goOffline()
    await waitForValue(`${SESSION}/players/${OTHER}/connected`, false)
    expect(await readAsAdmin(`${SESSION}/players/${OTHER}`)).toEqual({ name: 'Tom', avatar: '🐼', connected: false })
  })

  test("onDisconnect sur la présence d'un autre joueur refusé", async () => {
    await seedSession()
    await assertFails(db(OTHER).ref(`${SESSION}/players/${PLAYER}/connected`).onDisconnect().set(false))
  })
})

// Chaque update() produit par le moteur de l'hôte (shared/hostEngine.ts), exécuté avec l'identité
// de l'hôte sur une session réaliste : les règles doivent l'accepter. La console Firebase
// contourne les règles ; sans ces tests, un refus n'apparaîtrait qu'en pleine partie.
describe("Moteur de l'hôte : updates acceptés par les règles", () => {
  // Partie courte de 2 questions pour parcourir toutes les transitions jusqu'à la fin.
  const gameQuestions = selectGameQuestions(QUESTIONS.slice(0, 2))

  async function readSession(): Promise<Session> {
    return (await readAsAdmin(SESSION)) as Session
  }

  async function applyAsHost(update: SessionUpdate | null): Promise<Session> {
    expect(update).not.toBeNull()
    await assertSucceeds(db(HOST).ref(SESSION).update(update as SessionUpdate))
    return readSession()
  }

  // Transition depuis l'état stocké, comme le fera le moteur.
  async function advance(session: Session, expectedStatus: GameStatus): Promise<Session> {
    expect(session.status).toBe(expectedStatus)
    const expected = { status: session.status, currentIndex: session.currentIndex }
    return applyAsHost(transitionUpdate(session, gameQuestions, expected, Date.now()))
  }

  async function seedLobby() {
    const lobby = makeSession({ phaseStartedAt: Date.now() })
    await seed({ sessions: { [CODE]: lobby } })
    return readSession()
  }

  test('partie complète : lancement, questions, réponses, révélations, classements, fin (sans classement après la dernière question)', async () => {
    let session = await seedLobby()

    const launch = launchUpdate(session, QUESTIONS.slice(0, 2), Date.now())
    expect(launch.ok).toBe(true)
    session = await applyAsHost(launch.ok ? launch.update : null)
    expect(session).toMatchObject({ status: 'starting', questionCount: 2 })

    for (let index = 0; index < gameQuestions.length; index++) {
      session = await advance(session, index === 0 ? 'starting' : 'scores')
      expect(session).toMatchObject({ status: 'question', currentIndex: index })

      // Réponses des joueurs, écrites comme le client joueur (même update multi-chemins).
      await assertSucceeds(submitAnswer(PLAYER, index, 1))
      await assertSucceeds(submitAnswer(HOST, index, 0))
      session = await readSession()

      session = await advance(session, 'question')
      expect(session.status).toBe('reveal')
      expect(session.answers?.[index]?.[PLAYER]).toMatchObject({ value: 1, correct: true })
      expect(session.players[PLAYER].rank).toBe(1)
      expect(session.players[PLAYER].streak).toBe(index + 1)

      // Après la dernière question : directement la fin, sans classement intermédiaire.
      session = await advance(session, 'reveal')
      expect(session.status).toBe(index + 1 < gameQuestions.length ? 'scores' : 'ended')
    }

    expect(session).toMatchObject({ status: 'ended' })
    expect(session.currentQuestion).toBeUndefined()
    expect(session.reveal).toBeUndefined()
  })

  // Vrai chemin des séries (spec 18) : l'hôte écrit, la TV et un joueur lisent les champs publics un par
  // un comme leurs applications (PUBLIC_SESSION_FIELDS, toPublicSession), puis le classement de la TV
  // choisit ses badges (rankingStreakBadges). Aucune donnée injectée à la main.
  async function readPublicSession(uid: string): Promise<PublicSession> {
    const values: Partial<Record<PublicField, unknown>> = {}
    for (const field of PUBLIC_SESSION_FIELDS) {
      values[field] = (await db(uid).ref(`${SESSION}/${field}`).once('value')).val() ?? undefined
    }
    const publicSession = toPublicSession(values)
    expect(publicSession).not.toBeNull()
    return publicSession as PublicSession
  }

  test('séries : écrites par l’hôte qui joue, reçues par la TV, les joueurs et l’hôte, badge au résultat et au classement dès 3', async () => {
    const questions = QUESTIONS.slice(0, 6)
    const gameQuestions6 = selectGameQuestions(questions)
    let session = await seedLobby()
    const launch = launchUpdate(session, questions, Date.now())
    session = await applyAsHost(launch.ok ? launch.update : null)
    const step = (from: GameStatus) => {
      expect(session.status).toBe(from)
      return applyAsHost(transitionUpdate(session, gameQuestions6, { status: session.status, currentIndex: session.currentIndex }, Date.now()))
    }
    session = await step('starting')
    for (let index = 0; index < 5; index++) {
      // L'hôte joue et répond juste (1) à chaque fois ; Léa se trompe à la première (0), puis répond juste.
      await assertSucceeds(submitAnswer(HOST, index, 1))
      await assertSucceeds(submitAnswer(PLAYER, index, index === 0 ? 0 : 1))
      session = await readSession()
      session = await step('question')
      expect(session.status).toBe('reveal')
      const hostStreak = index + 1
      const playerStreak = index
      const badge = (streak: number) => (streak >= 3 ? streak : null)
      // Écran de résultat : le joueur lit les champs un par un (site des joueurs), l'hôte qui joue lit sa
      // session d'un bloc (son app).
      expect(revealStreak(await readPublicSession(PLAYER), PLAYER)).toBe(badge(playerStreak))
      expect(revealStreak(await readSession(), HOST)).toBe(badge(hostStreak))
      session = await step('reveal')
      expect(session.status).toBe('scores')
      for (const reader of ['tv-uid', PLAYER]) {
        const seen = await readPublicSession(reader)
        expect(seen.players[HOST].streak).toBe(hostStreak)
        expect(seen.players[PLAYER].streak).toBe(playerStreak)
        const expected: Record<string, number> = {}
        if (hostStreak >= 3) expected[HOST] = hostStreak
        if (playerStreak >= 3) expected[PLAYER] = playerStreak
        expect(rankingStreakBadges(seen)).toEqual(expected)
      }
      session = await step('scores')
    }
    // Lectures champ par champ, deux lecteurs, cinq questions : plus long que la limite par défaut.
  }, 30_000)

  test('pause et reprise dans chaque état où elles sont possibles', async () => {
    let session = await seedLobby()
    const launch = launchUpdate(session, QUESTIONS.slice(0, 2), Date.now())
    session = await applyAsHost(launch.ok ? launch.update : null)

    for (const status of ['starting', 'question', 'reveal', 'scores'] as const) {
      expect(session.status).toBe(status)
      session = await applyAsHost(pauseUpdate(session, Date.now()))
      expect(session).toMatchObject({ status: 'paused', pausedFrom: status })

      session = await applyAsHost(resumeUpdate(session, Date.now()))
      expect(session.status).toBe(status)
      expect(session.pausedFrom).toBeUndefined()
      expect(session.remainingMs).toBeUndefined()

      if (status === 'question') await assertSucceeds(submitAnswer(PLAYER, 0, 1))
      session = await advance(await readSession(), status)
    }
  })

  test('un joueur ne peut pas jouer le rôle du moteur', async () => {
    const session = await seedLobby()
    const launch = launchUpdate(session, QUESTIONS.slice(0, 2), Date.now())
    expect(launch.ok).toBe(true)
    await assertFails(db(PLAYER).ref(SESSION).update(launch.ok ? launch.update : {}))
  })
})

// Joueurs fantômes : l'hôte retire de players/ un joueur déconnecté depuis plus de 30 s (lobby).
describe('Retrait des joueurs fantômes en lobby', () => {
  test("l'hôte supprime players/{uid} en lobby (un seul update multi-chemins)", async () => {
    await seedSession({ status: 'lobby', players: { [PLAYER]: { name: 'Léa', avatar: '🦊', connected: false } } })
    await assertSucceeds(db(HOST).ref(SESSION).update({ [`players/${PLAYER}`]: null }))
    expect(await readAsAdmin(`${SESSION}/players/${PLAYER}`)).toBeNull()
  })

  test('un joueur ne peut pas supprimer un autre joueur', async () => {
    await seedSession({ status: 'lobby', players: { [PLAYER]: { name: 'Léa', avatar: '🦊', connected: false } } })
    await assertFails(db(OTHER).ref(`${SESSION}/players/${PLAYER}`).remove())
  })

  test('joueur retiré : sa présence ne recrée pas une entrée incomplète', async () => {
    await seedSession({ status: 'lobby', players: null })
    const connectedRef = db(PLAYER).ref(`${SESSION}/players/${PLAYER}/connected`)
    await assertFails(connectedRef.set(true))
    await assertFails(connectedRef.onDisconnect().set(false))
  })

  test('joueur retiré : il peut se réinscrire tant que la partie est en lobby', async () => {
    await seedSession({ status: 'lobby', players: null })
    await assertSucceeds(
      db(PLAYER).ref(`${SESSION}/players/${PLAYER}`).update({ name: 'Léa', avatar: '🦊', connected: true }),
    )
  })
})

// D4 : contrôles de l'hôte (Terminer, Changer de jeu, Quitter), exécutés avec l'identité de l'hôte.
describe("Contrôles de l'hôte : Terminer, Changer de jeu, Quitter", () => {
  const twoQuestions = QUESTIONS.slice(0, 2)

  async function readSession(): Promise<Session> {
    return (await readAsAdmin(SESSION)) as Session
  }

  async function applyAsHost(update: SessionUpdate | null): Promise<Session> {
    expect(update).not.toBeNull()
    await assertSucceeds(db(HOST).ref(SESSION).update(update as SessionUpdate))
    return readSession()
  }

  // Partie lancée puis amenée jusqu'à la question 0.
  async function seedQuestion(): Promise<Session> {
    await seed({ sessions: { [CODE]: makeSession({ phaseStartedAt: Date.now() }) } })
    let session = await readSession()
    const launch = launchUpdate(session, twoQuestions, Date.now())
    session = await applyAsHost(launch.ok ? launch.update : null)
    const game = selectGameQuestions(twoQuestions)
    return applyAsHost(transitionUpdate(session, game, { status: 'starting', currentIndex: 0 }, Date.now()))
  }

  test('Terminer pendant une question : accepté, puis plus aucune réponse acceptée', async () => {
    let session = await seedQuestion()
    session = await applyAsHost(endUpdate(session, Date.now()))
    expect(session.status).toBe('ended')
    await assertFails(submitAnswer(PLAYER, 0, 1))
  })

  test('Terminer pendant la pause : accepté, état de pause effacé', async () => {
    let session = await seedQuestion()
    session = await applyAsHost(pauseUpdate(session, Date.now()))
    session = await applyAsHost(endUpdate(session, Date.now()))
    expect(session).toMatchObject({ status: 'ended' })
    expect(session.pausedFrom).toBeUndefined()
  })

  test('Changer de jeu (même jeu) : retour au lobby accepté (questionCount effacé), profil modifiable, relance acceptée', async () => {
    let session = await seedQuestion()
    session = await applyAsHost(endUpdate(session, Date.now()))
    session = await applyAsHost(changeGameUpdate(session, session.quizId, session.settings, Date.now()))
    expect(session.status).toBe('lobby')
    expect(session.questionCount).toBeUndefined()
    expect(session.players[PLAYER].score).toBeUndefined()
    await assertSucceeds(db(PLAYER).ref(`${SESSION}/players/${PLAYER}/avatar`).set('🐼'))
    const relaunch = launchUpdate(session, QUESTIONS.slice(0, 1), Date.now())
    session = await applyAsHost(relaunch.ok ? relaunch.update : null)
    expect(session).toMatchObject({ status: 'starting', questionCount: 1 })
  })

  test('Changer de jeu : attente publique, nouveau quiz au salon, joueurs et exclus gardés', async () => {
    let session = await seedQuestion()
    // Pendant la partie : ni attente, ni changement de quiz.
    await assertFails(db(HOST).ref(`${SESSION}/nextGameAt`).set(SERVER_TIME))
    await assertFails(db(HOST).ref(`${SESSION}/quizId`).set('autre-quiz'))
    session = await applyAsHost(endUpdate(session, Date.now()))
    // Un joueur ne peut pas l'écrire ; l'hôte oui ; tout le monde le lit.
    await assertFails(db(PLAYER).ref(`${SESSION}/nextGameAt`).set(SERVER_TIME))
    session = await applyAsHost(chooseNextGameUpdate(session, Date.now()))
    expect(typeof (await db(PLAYER).ref(`${SESSION}/nextGameAt`).once('value')).val()).toBe('number')
    const chosen = { answerMode: 'bluff', speedBonus: false, control: false, teams: false } as const
    session = await applyAsHost(changeGameUpdate(session, 'bluff-betes', chosen, Date.now()))
    expect(session).toMatchObject({ status: 'lobby', quizId: 'bluff-betes', settings: { answerMode: 'bluff' } })
    expect(session.nextGameAt).toBeUndefined()
    expect(session.players[PLAYER]).toMatchObject({ name: expect.any(String) })
    expect(session.players[PLAYER].score).toBeUndefined()
    // Au salon, l'attente ne peut plus être écrite (seulement à la fin de partie).
    await assertFails(db(HOST).ref(`${SESSION}/nextGameAt`).set(SERVER_TIME))
  })

  test('Ensemble de questions : réglages validés, tirage lisible par l’hôte seul', async () => {
    await seed({ sessions: { [CODE]: makeSession({ phaseStartedAt: Date.now() }) } })
    const settings = `${SESSION}/settings`
    await assertSucceeds(db(HOST).ref(`${settings}/themes`).set(['Culture générale', 'Histoire']))
    await assertSucceeds(db(HOST).ref(`${settings}/questionCount`).set(20))
    await assertFails(db(HOST).ref(`${settings}/questionCount`).set(31))
    await assertSucceeds(db(HOST).ref(`${settings}/quizIds`).set(['bluff-betes', 'bluff-objets']))
    await assertFails(db(HOST).ref(`${settings}/quizIds`).set(['Pas Un Identifiant']))
    // Les réglages restent publics (aucune réponse dedans) ; le tirage, non.
    expect((await db(PLAYER).ref(`${settings}/themes`).once('value')).val()).toEqual(['Culture générale', 'Histoire'])
    await assertSucceeds(db(HOST).ref(`${SESSION}/questionRefs`).set(['culture-generale-1/q1', 'histoire-de-france/q4']))
    await assertFails(db(HOST).ref(`${SESSION}/questionRefs`).set(['sans-barre']))
    // Seulement des identifiants : ni texte d'énoncé ou de proposition, ni réponse.
    await assertFails(db(HOST).ref(`${SESSION}/questionRefs`).set(['culture-generale-1/Mercure']))
    await assertFails(db(HOST).ref(`${SESSION}/questionRefs`).set(['culture-generale-1/la planète Mercure']))
    await assertFails(db(HOST).ref(`${SESSION}/questionRefs`).set([{ text: 'Quelle planète ?', correctIndex: 1 }]))
    await assertFails(db(HOST).ref(`${SESSION}/questionRefs`).set(['culture-generale-1/q1/0']))
    await assertFails(db(PLAYER).ref(`${SESSION}/questionRefs`).once('value'))
    await assertFails(db(PLAYER).ref(`${SESSION}/questionRefs/0`).once('value'))
    await assertFails(db(null).ref(`${SESSION}/questionRefs`).once('value'))
    await assertFails(db(PLAYER).ref(`${SESSION}/questionRefs`).set(['culture-generale-1/q1']))
  })

  test("Quitter : l'hôte supprime toute la session, un joueur ne le peut pas", async () => {
    await seedQuestion()
    await assertFails(db(PLAYER).ref(SESSION).remove())
    await assertSucceeds(db(HOST).ref(SESSION).remove())
    expect(await readAsAdmin(SESSION)).toBeNull()
  })
})

// D5 : hôte absent. hostLeftAt est écrit par l'onDisconnect de l'hôte ; au-delà du délai, un
// joueur ou la TV peut supprimer toute la session (et rien d'autre).
describe('Hôte absent : hostLeftAt et suppression après délai', () => {
  const TIMEOUT_MS = HOST_DISCONNECT_TIMEOUT_S * 1000

  async function waitForNumber(path: string): Promise<number> {
    for (let attempt = 0; attempt < 50; attempt++) {
      const value = await readAsAdmin(path)
      if (typeof value === 'number') return value
      await new Promise((resolve) => setTimeout(resolve, 100))
    }
    throw new Error(`${path} n'a pas été écrit`)
  }

  test('hostLeftAt lisible par un joueur et par la TV, non modifiable par un joueur', async () => {
    await seedSession({ hostLeftAt: Date.now() - 1_000 })
    await assertSucceeds(db(PLAYER).ref(`${SESSION}/hostLeftAt`).once('value'))
    await assertSucceeds(db(OTHER).ref(`${SESSION}/hostLeftAt`).once('value'))
    await assertFails(db(PLAYER).ref(`${SESSION}/hostLeftAt`).set(firebase.database.ServerValue.TIMESTAMP))
  })

  test("l'onDisconnect de l'hôte écrit hostLeftAt (heure du serveur) quand il se déconnecte", OFFLINE_TEST_TIMEOUT, async () => {
    await seedSession()
    const hostDb = db(HOST)
    await assertSucceeds(hostDb.ref(SESSION).onDisconnect().update({ hostLeftAt: SERVER_TIME }))
    hostDb.goOffline()
    const hostLeftAt = await waitForNumber(`${SESSION}/hostLeftAt`)
    expect(Math.abs(hostLeftAt - Date.now())).toBeLessThan(10_000)
  })

  test('départ volontaire : l’hôte note lui-même hostLeftAt (heure du serveur), et lui seul peut supprimer avant le délai', async () => {
    await seedSession({ status: 'paused' })
    await assertSucceeds(db(HOST).ref(SESSION).update({ hostLeftAt: SERVER_TIME }))
    await assertFails(db(PLAYER).ref(SESSION).remove())
    await assertSucceeds(db(HOST).ref(SESSION).remove())
  })

  test('hostLeftAt dans le futur refusé, même pour l’hôte', async () => {
    await seedSession()
    await assertFails(db(HOST).ref(`${SESSION}/hostLeftAt`).set(Date.now() + 60_000))
  })

  test('suppression par un joueur refusée avant le délai (même valeur que la constante)', async () => {
    await seedSession({ hostLeftAt: Date.now() - TIMEOUT_MS + 30_000 })
    await assertFails(db(PLAYER).ref(SESSION).remove())
  })

  test('suppression acceptée après le délai, par un joueur ou par la TV', async () => {
    await seedSession({ hostLeftAt: Date.now() - TIMEOUT_MS - 5_000 })
    await assertSucceeds(db(PLAYER).ref(SESSION).remove())
    await seedSession({ status: 'ended', hostLeftAt: Date.now() - TIMEOUT_MS - 5_000 })
    await assertSucceeds(db(OTHER).ref(SESSION).remove())
  })

  test('suppression refusée sans hostLeftAt (hôte présent ou revenu)', async () => {
    await seedSession()
    await assertFails(db(PLAYER).ref(SESSION).remove())
  })

  test('après le délai, un joueur ne peut toujours rien écrire d’autre que la suppression', async () => {
    await seedSession({ hostLeftAt: Date.now() - TIMEOUT_MS - 5_000 })
    await assertFails(db(PLAYER).ref(`${SESSION}/status`).set('ended'))
    await assertFails(db(PLAYER).ref(SESSION).update({ status: 'ended' }))
    await assertFails(db(PLAYER).ref(`${SESSION}/players`).remove())
  })

  test("retour de l'hôte : pause recalculée et hostLeftAt effacé, accepté", async () => {
    const hostLeftAt = Date.now() - 20_000
    await seedSession({ hostLeftAt, phaseEndsAt: hostLeftAt + 12_000 })
    const session = (await readAsAdmin(SESSION)) as Session
    await assertSucceeds(db(HOST).ref(SESSION).update(hostReturnUpdate(session) ?? {}))
    const after = (await readAsAdmin(SESSION)) as Session
    expect(after).toMatchObject({ status: 'paused', pausedFrom: 'question', remainingMs: 12_000 })
    expect(after.hostLeftAt).toBeUndefined()
  })

  test("Quitter : l'onDisconnect annulé ne recrée pas de hostLeftAt orphelin", OFFLINE_TEST_TIMEOUT, async () => {
    await seedSession()
    const hostDb = db(HOST)
    const sessionRef = hostDb.ref(SESSION)
    await assertSucceeds(sessionRef.onDisconnect().update({ hostLeftAt: SERVER_TIME }))
    await assertSucceeds(sessionRef.onDisconnect().cancel())
    await assertSucceeds(sessionRef.remove())
    hostDb.goOffline()
    await new Promise((resolve) => setTimeout(resolve, 1_000))
    expect(await readAsAdmin(SESSION)).toBeNull()
  })
})

describe('Date de création (createdAt) et nettoyage des parties de plus de 24 h', () => {
  const DAY_MS = 86_400_000
  const lobby = (extra: Data = {}) => ({
    hostUid: HOST,
    quizId: 'culture-generale-1',
    status: 'lobby',
    settings: { answerMode: 'choice', speedBonus: true, control: false, teams: false },
    currentIndex: 0,
    phaseStartedAt: SERVER_TIME,
    phaseEndsAt: 0,
    ...extra,
  })

  test('création avec createdAt à l’heure du serveur acceptée', async () => {
    await assertSucceeds(db(HOST).ref(SESSION).set(lobby({ createdAt: SERVER_TIME })))
    const createdAt = await readAsAdmin(`${SESSION}/createdAt`)
    expect(typeof createdAt).toBe('number')
    expect(Math.abs((createdAt as number) - Date.now())).toBeLessThan(10_000)
  })

  test('création sans createdAt acceptée (anciennes versions de l’app)', async () => {
    await assertSucceeds(db(HOST).ref(SESSION).set(lobby()))
  })

  test('createdAt passé, futur ou qui n’est pas un nombre : refusé à la création', async () => {
    await assertFails(db(HOST).ref(SESSION).set(lobby({ createdAt: Date.now() - DAY_MS })))
    await assertFails(db(HOST).ref(SESSION).set(lobby({ createdAt: Date.now() + 60_000 })))
    await assertFails(db(HOST).ref(SESSION).set(lobby({ createdAt: 'hier' })))
  })

  test('createdAt impossible à modifier ou à effacer, même par l’hôte', async () => {
    await seedSession({ createdAt: Date.now() - 60_000 })
    await assertFails(db(HOST).ref(`${SESSION}/createdAt`).set(SERVER_TIME))
    await assertFails(db(HOST).ref(`${SESSION}/createdAt`).set(Date.now() - DAY_MS))
    await assertFails(db(HOST).ref(`${SESSION}/createdAt`).remove())
    await assertFails(db(HOST).ref(SESSION).update({ createdAt: null }))
    await assertFails(db(HOST).ref(SESSION).set(session()))
  })

  test('createdAt jamais lisible par un joueur ni par un inconnu', async () => {
    await seedSession({ createdAt: Date.now() - 60_000 })
    await assertFails(db(PLAYER).ref(`${SESSION}/createdAt`).once('value'))
    await assertFails(db(OTHER).ref(`${SESSION}/createdAt`).once('value'))
  })

  test('les mises à jour du moteur passent toujours sur une partie qui a createdAt', async () => {
    await seedSession({ createdAt: Date.now() - 60_000 })
    const current = (await readAsAdmin(SESSION)) as Session
    await assertSucceeds(db(HOST).ref(SESSION).update(endUpdate(current, Date.now()) ?? {}))
    expect(await readAsAdmin(`${SESSION}/status`)).toBe('ended')
  })

  test('suppression de toute la partie : permise à l’hôte, refusée à un joueur', async () => {
    await seedSession({ createdAt: Date.now() - 2 * DAY_MS })
    await assertFails(db(PLAYER).ref(SESSION).remove())
    await assertSucceeds(db(HOST).ref(SESSION).remove())
  })

  // Requête du script de nettoyage (scripts/cleanup-sessions.mjs), qui passe outre les règles : startAt(0)
  // écarte les parties sans createdAt, classées en premier par la base.
  test('requête du nettoyage : seulement les parties de plus de 24 h qui ont createdAt', async () => {
    const now = Date.now()
    await seed({
      sessions: {
        AAAA: session({ createdAt: now - DAY_MS - 3_600_000 }),
        BBBB: session({ createdAt: now - 3_600_000 }),
        CCCC: session(),
      },
    })
    let codes: string[] = []
    await env.withSecurityRulesDisabled(async (context) => {
      const snapshot = await context.database().ref('sessions').orderByChild('createdAt').startAt(0).endAt(now - DAY_MS).limitToFirst(100).once('value')
      codes = Object.keys(snapshot.val() ?? {})
    })
    expect(codes).toEqual(['AAAA'])
  })
})

describe('Réponse libre et Contrôle', () => {
  const FREE_SETTINGS = { answerMode: 'free', speedBonus: true, control: false, teams: false }
  const CONTROL_SETTINGS = { ...FREE_SETTINGS, control: true }

  test('saisie de 1 à 60 caractères acceptée, au-delà refusée', async () => {
    await seedSession({ settings: FREE_SETTINGS })
    await assertFails(submitAnswer(PLAYER, 0, 'x'.repeat(61)))
    await assertFails(submitAnswer(PLAYER, 0, ''))
    await assertSucceeds(submitAnswer(PLAYER, 0, 'x'.repeat(60)))
  })

  test('blind test « both » : titre et artiste, ou artiste seul ; pas d’artiste sans texte', async () => {
    await seedSession({ settings: FREE_SETTINGS })
    await assertFails(submitAnswer(PLAYER, 0, 'Satisfaction', { artist: 'y'.repeat(61) }))
    await assertFails(submitAnswer(PLAYER, 0, 1, { artist: 'Stones' }))
    await assertSucceeds(submitAnswer(PLAYER, 0, '', { artist: 'Stones' }))
    expect(await readAsAdmin(`${SESSION}/answers/0/${PLAYER}/artist`)).toBe('Stones')
  })

  test('un joueur ne peut écrire ni correct, ni points, ni partial, ni fullPoints', async () => {
    await seedSession({ settings: FREE_SETTINGS })
    for (const field of [{ partial: true }, { fullPoints: 200 }, { correct: true }, { points: 100 }]) {
      await assertFails(submitAnswer(PLAYER, 0, 'Canberra', field))
    }
  })

  test('aucune réponse pendant la validation', async () => {
    await seedSession({ settings: CONTROL_SETTINGS, status: 'validation', phaseEndsAt: 0 })
    await assertFails(submitAnswer(PLAYER, 0, 'Canberra'))
  })

  test('currentQuestion.ask : titre, artiste ou les deux seulement', async () => {
    await seedSession({ settings: FREE_SETTINGS })
    const ref = db(HOST).ref(`${SESSION}/currentQuestion`)
    const question = { text: 'Quel est ce morceau ?', difficulty: 1, timeLimit: 30 }
    await assertSucceeds(ref.set({ ...question, ask: 'both' }))
    await assertFails(ref.set({ ...question, ask: 'album' }))
  })

  test('révélation : groupes de réponses bien formés seulement, 8 au plus', async () => {
    await seedSession({ settings: FREE_SETTINGS, status: 'reveal' })
    const ref = db(HOST).ref(`${SESSION}/reveal`)
    const group = { value: 'Canberra', playerIds: [PLAYER], verdict: 'correct' }
    await assertSucceeds(ref.set({ correctAnswer: 'Canberra', stats: { freeAnswers: [group] } }))
    await assertFails(ref.set({ correctAnswer: 'Canberra', stats: { freeAnswers: [{ ...group, verdict: 'maybe' }] } }))
    await assertFails(ref.set({ correctAnswer: 'Canberra', stats: { freeAnswers: [{ playerId: PLAYER, value: 'x' }] } }))
    await assertFails(ref.set({ correctAnswer: 'Canberra', stats: { freeAnswers: Array(9).fill(group) } }))
    const partial = { correct: false, points: 75, partial: true, parts: { title: true, artist: false } }
    await assertSucceeds(ref.set({ correctAnswer: 'Canberra', stats: {}, results: { [PLAYER]: partial } }))
    await assertFails(ref.set({ correctAnswer: 'Canberra', stats: {}, results: { [PLAYER]: { ...partial, parts: { title: true } } } }))
  })

  test('moteur : question → validation → révélation → classement, accepté par les règles', async () => {
    const questions = selectGameQuestions(QUESTIONS.slice(0, 2))
    const start = Date.now()
    await seed({
      sessions: {
        [CODE]: makeSession({
          status: 'question',
          settings: { answerMode: 'free', speedBonus: true, control: true, teams: false },
          questionCount: 2,
          phaseStartedAt: start - 5_000,
          phaseEndsAt: start + 25_000,
        }),
      },
    })
    await assertSucceeds(submitAnswer(PLAYER, 0, 'Juste 0'))
    await assertSucceeds(submitAnswer(HOST, 0, 'Juste O'))
    const hostRef = db(HOST).ref(SESSION)

    let session = (await readAsAdmin(SESSION)) as Session
    const toValidation = transitionUpdate(session, questions, { status: 'question', currentIndex: 0 }, Date.now())
    await assertSucceeds(hostRef.update(toValidation ?? {}))
    session = (await readAsAdmin(SESSION)) as Session
    expect(session).toMatchObject({ status: 'validation', phaseEndsAt: 0 })
    expect(session.answers?.[0]?.[PLAYER]?.fullPoints).toBeGreaterThan(100)

    await assertSucceeds(hostRef.update(pauseUpdate(session, Date.now()) ?? {}))
    session = (await readAsAdmin(SESSION)) as Session
    await assertSucceeds(hostRef.update(resumeUpdate(session, Date.now()) ?? {}))
    session = (await readAsAdmin(SESSION)) as Session
    expect(session).toMatchObject({ status: 'validation', phaseEndsAt: 0 })

    await assertSucceeds(hostRef.update(validateUpdate(session, questions, { main: { 'juste o': false } }, Date.now()) ?? {}))
    session = (await readAsAdmin(SESSION)) as Session
    expect(session.status).toBe('reveal')
    expect(session.reveal?.results?.[PLAYER]?.correct).toBe(true)
    expect(session.reveal?.results?.[HOST]).toEqual({ correct: false, points: 0 })
    expect(session.reveal?.stats.freeAnswers).toHaveLength(2)

    const toScores = transitionUpdate(session, questions, { status: 'reveal', currentIndex: 0 }, Date.now())
    await assertSucceeds(hostRef.update(toScores ?? {}))
  })
})

describe('Groupe (équipes)', () => {
  const TEAM_SETTINGS = { answerMode: 'choice', speedBonus: true, control: false, teams: true, teamMode: 'players', teamCount: 2 }
  const lobbyPlayers = {
    [HOST]: { name: 'Hôte', avatar: '🐸', connected: true },
    [PLAYER]: { name: 'Léa', avatar: '🦊', connected: true },
    [OTHER]: { name: 'Tom', avatar: '🐼', connected: true },
  }

  function seedTeamLobby(settings: Data = {}) {
    return seedSession({ status: 'lobby', phaseEndsAt: 0, settings: { ...TEAM_SETTINGS, ...settings }, players: lobbyPlayers })
  }

  test('« Ils choisissent » : un joueur choisit sa propre équipe en lobby, et la change', async () => {
    await seedTeamLobby()
    await assertSucceeds(db(PLAYER).ref(`${SESSION}/players/${PLAYER}/team`).set('pink'))
    await assertSucceeds(db(PLAYER).ref(`${SESSION}/players/${PLAYER}/team`).set('cyan'))
  })

  test('jamais l’équipe d’un autre joueur, ni hors du mode « Ils choisissent »', async () => {
    await seedTeamLobby()
    await assertFails(db(PLAYER).ref(`${SESSION}/players/${OTHER}/team`).set('pink'))
    await seedTeamLobby({ teamMode: 'random' })
    await assertFails(db(PLAYER).ref(`${SESSION}/players/${PLAYER}/team`).set('pink'))
  })

  test('équipe inconnue, ou au-delà du nombre d’équipes (Or dès 3, Vert à 4), refusée', async () => {
    await seedTeamLobby()
    await assertFails(db(PLAYER).ref(`${SESSION}/players/${PLAYER}/team`).set('purple'))
    await assertFails(db(PLAYER).ref(`${SESSION}/players/${PLAYER}/team`).set('gold'))
    await seedTeamLobby({ teamCount: 3 })
    await assertSucceeds(db(PLAYER).ref(`${SESSION}/players/${PLAYER}/team`).set('gold'))
    await assertFails(db(PLAYER).ref(`${SESSION}/players/${PLAYER}/team`).set('green'))
  })

  test('après le lancement, personne ne change d’équipe, pas même l’hôte', async () => {
    await seedSession({ settings: TEAM_SETTINGS, players: { [PLAYER]: { name: 'Léa', avatar: '🦊', score: 0, rank: 1, connected: true, team: 'pink' } } })
    await assertFails(db(PLAYER).ref(`${SESSION}/players/${PLAYER}/team`).set('cyan'))
    await assertFails(db(HOST).ref(`${SESSION}/players/${PLAYER}/team`).set('cyan'))
  })

  test('classement des équipes : forme vérifiée, lisible par les joueurs, écrit par l’hôte seul', async () => {
    await seedSession({ settings: TEAM_SETTINGS })
    await assertSucceeds(db(HOST).ref(`${SESSION}/teams/pink`).set({ score: 75.5, rank: 1 }))
    await assertFails(db(HOST).ref(`${SESSION}/teams/purple`).set({ score: 1, rank: 1 }))
    await assertFails(db(PLAYER).ref(`${SESSION}/teams/pink`).set({ score: 999, rank: 1 }))
    await assertSucceeds(db(PLAYER).ref(`${SESSION}/teams`).once('value'))
    await assertSucceeds(db(PLAYER).ref(`${SESSION}/teamPoints`).once('value'))
  })

  // TV et joueurs lisent la partie champ par champ (PUBLIC_SESSION_FIELDS) : chaque champ doit être
  // lisible par un utilisateur connecté qui n'est pas dans la partie (la TV), sinon son écran reste vide.
  test('chaque champ public, équipes comprises, est lisible par la TV', async () => {
    await seedSession({ settings: TEAM_SETTINGS, teams: { pink: { score: 442, rank: 1 } }, teamPoints: { 0: { pink: 442 } }, teamPresence: { 0: { [PLAYER]: true } }, teamDrawAt: 1 })
    for (const field of PUBLIC_SESSION_FIELDS) {
      await assertSucceeds(db('tv-uid').ref(`${SESSION}/${field}`).once('value'))
    }
    expect(((await db('tv-uid').ref(`${SESSION}/teams/pink`).once('value')).val() as Data).score).toBe(442)
  })

  test('« Au hasard » sans tirage : équipes écrites en lobby, puis lancement, acceptés par les règles', async () => {
    await seedSession({ status: 'lobby', phaseEndsAt: 0, settings: { ...TEAM_SETTINGS, teamMode: 'random' }, players: {
      ...lobbyPlayers,
      'p4-uid': { name: 'Noé', avatar: '🦖', connected: true },
    } })
    const hostRef = db(HOST).ref(SESSION)
    const session = (await readAsAdmin(SESSION)) as Session
    const draw = launchTeamDraw(session)
    expect(draw).not.toBeNull()
    const launch = launchUpdate(draw?.session ?? session, QUESTIONS.slice(0, 2), Date.now())
    expect(launch.ok).toBe(true)
    await assertSucceeds(hostRef.update(draw?.update ?? {}))
    await assertSucceeds(hostRef.update(launch.ok ? launch.update : {}))
    expect(await readAsAdmin(`${SESSION}/players/p4-uid/team`)).toMatch(/^(pink|cyan)$/)
  })

  test('moteur : tirage, lancement, réponses et révélation avec équipes, acceptés par les règles', async () => {
    await seedSession({ status: 'lobby', phaseEndsAt: 0, settings: { ...TEAM_SETTINGS, teamMode: 'random' }, players: {
      ...lobbyPlayers,
      'p4-uid': { name: 'Noé', avatar: '🦖', connected: true },
    } })
    const hostRef = db(HOST).ref(SESSION)
    let session = (await readAsAdmin(SESSION)) as Session
    await assertSucceeds(hostRef.update(teamDrawUpdate(session, Date.now()) ?? {}))
    session = (await readAsAdmin(SESSION)) as Session
    // « Valider les équipes » : l'heure de validation est publiée (son de la TV), lisible par la TV.
    const validated = teamsValidatedUpdate(session, Date.now())
    expect(validated).not.toBeNull()
    await assertSucceeds(hostRef.update(validated ?? {}))
    await assertSucceeds(db('tv-uid').ref(`${SESSION}/teamsValidatedAt`).once('value'))
    session = (await readAsAdmin(SESSION)) as Session
    const launch = launchUpdate(session, QUESTIONS.slice(0, 2), Date.now())
    expect(launch.ok).toBe(true)
    await assertSucceeds(hostRef.update(launch.ok ? launch.update : {}))

    session = (await readAsAdmin(SESSION)) as Session
    const questions = selectGameQuestions(QUESTIONS.slice(0, 2))
    await assertSucceeds(hostRef.update(transitionUpdate(session, questions, { status: 'starting', currentIndex: 0 }, Date.now()) ?? {}))
    await assertSucceeds(submitAnswer(PLAYER, 0, 1))
    session = (await readAsAdmin(SESSION)) as Session
    await assertSucceeds(hostRef.update(transitionUpdate(session, questions, { status: 'question', currentIndex: 0 }, Date.now()) ?? {}))
    session = (await readAsAdmin(SESSION)) as Session
    expect(session.status).toBe('reveal')
    expect(Object.keys(session.teams ?? {}).sort()).toEqual(['cyan', 'pink'])
    expect(session.teamPresence?.[0]).toBeDefined()
  })
})

describe('Bluff', () => {
  const BLUFF_SETTINGS = { answerMode: 'bluff', speedBonus: true, control: false, teams: false }
  const bluffPlayers = {
    [PLAYER]: { name: 'Léa', avatar: '🦊', score: 0, rank: 1, connected: true },
    [OTHER]: { name: 'Tom', avatar: '🐼', score: 0, rank: 1, connected: true },
  }

  function seedWriting(extra: Data = {}) {
    return seedSession({ settings: BLUFF_SETTINGS, players: bluffPlayers, ...extra })
  }

  function writeBluff(uid: string, text: string, index = 0) {
    return db(uid).ref(`${SESSION}/bluffs/${index}/${uid}`).set({ text, submittedAt: SERVER_TIME })
  }

  // Vote et votedBy écrits ensemble, comme le fera le client joueur.
  function castVote(uid: string, value: number, index = 0) {
    return db(uid)
      .ref(SESSION)
      .update({ [`votes/${index}/${uid}`]: { value, submittedAt: SERVER_TIME }, [`votedBy/${index}/${uid}`]: true })
  }

  const voting = {
    status: 'vote',
    settings: BLUFF_SETTINGS,
    players: bluffPlayers,
    currentQuestion: { text: 'Question ?', difficulty: 2, timeLimit: 45, choices: ['Vraie', 'Monopolis', 'Leurre'] },
    bluffChoices: { 0: [{ text: 'Vraie', kind: 'truth' }, { text: 'Monopolis', kind: 'bluff', authors: [PLAYER] }, { text: 'Leurre', kind: 'decoy' }] },
    bluffOwn: { 0: { [PLAYER]: 1 } },
  }

  test('un joueur écrit sa proposition pendant l’écriture d’un Bluff, jamais celle d’un autre ni au-delà de 100 caractères', async () => {
    await seedWriting()
    await assertSucceeds(writeBluff(PLAYER, 'Monopolis'))
    await assertFails(db(PLAYER).ref(`${SESSION}/bluffs/0/${OTHER}`).set({ text: 'Usurpée', submittedAt: SERVER_TIME }))
    await assertFails(writeBluff(OTHER, 'x'.repeat(101)))
    await assertSucceeds(writeBluff(OTHER, 'Il a fini sa vie en vendant des parapluies sur les quais de Seine, ruiné par un pari stupide.'))
    await assertFails(writeBluff(OTHER, 'Mauvaise question', 1))
  })

  test('hors de l’écriture, ou hors d’un Bluff : refusé', async () => {
    await seedWriting({ status: 'vote' })
    await assertFails(writeBluff(PLAYER, 'Monopolis'))
    await seedSession({ players: bluffPlayers })
    await assertFails(writeBluff(PLAYER, 'Monopolis'))
  })

  test('réécriture permise après un refus, jamais après l’acceptation ni après ' + BLUFF_MAX_ATTEMPTS + ' refus', async () => {
    await seedWriting({ bluffChecks: { 0: { [PLAYER]: { verdict: 'truth', refusals: 1, submittedAt: 1 }, [OTHER]: { verdict: 'ok', refusals: 0, submittedAt: 1 } } } })
    await assertSucceeds(writeBluff(PLAYER, 'Monopolis'))
    await assertFails(writeBluff(OTHER, 'Autre idée'))
    await seedWriting({ bluffChecks: { 0: { [PLAYER]: { verdict: 'truth', refusals: BLUFF_MAX_ATTEMPTS, submittedAt: 1 } } } })
    await assertFails(writeBluff(PLAYER, 'Monopolis'))
  })

  test('chacun ne lit que sa proposition, son verdict et son propre choix ; auteurs et votes réservés à l’hôte', async () => {
    await seedSession({
      ...voting,
      bluffs: { 0: { [PLAYER]: { text: 'Monopolis', submittedAt: 1 } } },
      bluffChecks: { 0: { [PLAYER]: { verdict: 'ok', refusals: 0, submittedAt: 1 } } },
      bluffedBy: { 0: { [PLAYER]: true } },
      votes: { 0: { [OTHER]: { value: 1, submittedAt: 1 } } },
      bluffPoints: { 0: { [PLAYER]: 500 } },
    })
    await assertSucceeds(db(PLAYER).ref(`${SESSION}/bluffs/0/${PLAYER}`).once('value'))
    await assertSucceeds(db(PLAYER).ref(`${SESSION}/bluffChecks/0/${PLAYER}`).once('value'))
    await assertSucceeds(db(PLAYER).ref(`${SESSION}/bluffOwn/0/${PLAYER}`).once('value'))
    await assertFails(db(OTHER).ref(`${SESSION}/bluffs/0/${PLAYER}`).once('value'))
    await assertFails(db(OTHER).ref(`${SESSION}/bluffChecks/0/${PLAYER}`).once('value'))
    await assertFails(db(OTHER).ref(`${SESSION}/bluffOwn/0/${PLAYER}`).once('value'))
    for (const node of ['bluffs', 'bluffChecks', 'bluffOwn', 'bluffChoices', 'votes', 'bluffPoints']) {
      await assertFails(db(PLAYER).ref(`${SESSION}/${node}`).once('value'))
    }
    await assertSucceeds(db(OTHER).ref(`${SESSION}/bluffedBy`).once('value'))
    await assertSucceeds(db(OTHER).ref(`${SESSION}/votedBy`).once('value'))
  })

  test('vote : une fois, pendant le vote, pour un choix qui existe et jamais pour sa propre proposition', async () => {
    await seedSession(voting)
    await assertFails(castVote(PLAYER, 1))
    await assertFails(castVote(PLAYER, 7))
    await assertSucceeds(castVote(PLAYER, 0))
    await assertFails(castVote(PLAYER, 2))
    await assertSucceeds(castVote(OTHER, 1))
    await seedSession({ ...voting, status: 'reveal' })
    await assertFails(castVote(OTHER, 0))
  })

  test('vote sans minuteur : accepté longtemps après le début (phaseEndsAt = 0), refusé en pause et une fois le vote clos', async () => {
    await seedSession({ ...voting, phaseStartedAt: Date.now() - 600_000, phaseEndsAt: 0 })
    await assertSucceeds(castVote(PLAYER, 0))
    await seedSession({ ...voting, status: 'paused', pausedFrom: 'vote', phaseEndsAt: 0, remainingMs: 0 })
    await assertFails(castVote(OTHER, 1))
    await seedSession({ ...voting, status: 'reveal', phaseEndsAt: 0 })
    await assertFails(castVote(OTHER, 1))
  })

  test('exemple de fausse réponse : publié par l’hôte, lu par tous, recopié = verdict « example », 100 caractères au plus', async () => {
    const withExample = BLUFF_QUESTIONS.map((question) => ({ ...question, example: 'Le Grand Jeu des Rentiers, vendu en kit.' }))
    await seedSession({ status: 'lobby', phaseEndsAt: 0, settings: BLUFF_SETTINGS, players: bluffPlayers })
    const hostRef = db(HOST).ref(SESSION)
    let session = (await readAsAdmin(SESSION)) as Session
    const launch = launchUpdate(session, withExample, Date.now())
    await assertSucceeds(hostRef.update(launch.ok ? launch.update : {}))
    session = (await readAsAdmin(SESSION)) as Session
    await assertSucceeds(hostRef.update(transitionUpdate(session, withExample, { status: 'starting', currentIndex: 0 }, Date.now()) ?? {}))
    const example = await db(OTHER).ref(`${SESSION}/currentQuestion/example`).once('value')
    expect(example.val()).toBe('Le Grand Jeu des Rentiers, vendu en kit.')
    await assertSucceeds(writeBluff(PLAYER, 'le grand jeu des rentiers vendu en kit'))
    session = (await readAsAdmin(SESSION)) as Session
    await assertSucceeds(hostRef.update(bluffChecksUpdate(session, withExample[0]) ?? {}))
    const check = await db(PLAYER).ref(`${SESSION}/bluffChecks/0/${PLAYER}`).once('value')
    expect(check.val()).toMatchObject({ verdict: 'example', refusals: 1 })
    await assertSucceeds(writeBluff(PLAYER, 'Rente Express'))
    await assertFails(hostRef.child('currentQuestion/example').set('x'.repeat(101)))
    await assertFails(db(PLAYER).ref(`${SESSION}/currentQuestion/example`).set('Triche'))
  })

  test('moteur : vérification, vote et révélation d’un Bluff acceptés par les règles', async () => {
    await seedSession({ status: 'lobby', phaseEndsAt: 0, settings: BLUFF_SETTINGS, players: bluffPlayers })
    const hostRef = db(HOST).ref(SESSION)
    let session = (await readAsAdmin(SESSION)) as Session
    const launch = launchUpdate(session, BLUFF_QUESTIONS, Date.now())
    await assertSucceeds(hostRef.update(launch.ok ? launch.update : {}))
    session = (await readAsAdmin(SESSION)) as Session
    await assertSucceeds(hostRef.update(transitionUpdate(session, BLUFF_QUESTIONS, { status: 'starting', currentIndex: 0 }, Date.now()) ?? {}))
    await assertSucceeds(writeBluff(PLAYER, 'Monopolis'))
    await assertSucceeds(writeBluff(OTHER, "The Landlord's Game"))
    session = (await readAsAdmin(SESSION)) as Session
    await assertSucceeds(hostRef.update(bluffChecksUpdate(session, BLUFF_QUESTIONS[0]) ?? {}))
    await assertSucceeds(writeBluff(OTHER, 'Rue Royale'))
    session = (await readAsAdmin(SESSION)) as Session
    await assertSucceeds(hostRef.update(bluffChecksUpdate(session, BLUFF_QUESTIONS[0]) ?? {}))
    session = (await readAsAdmin(SESSION)) as Session
    await assertSucceeds(hostRef.update(transitionUpdate(session, BLUFF_QUESTIONS, { status: 'question', currentIndex: 0 }, Date.now()) ?? {}))
    session = (await readAsAdmin(SESSION)) as Session
    expect(session.status).toBe('vote')
    const own = session.bluffOwn?.[0] ?? {}
    await assertSucceeds(castVote(PLAYER, own[OTHER]))
    await assertSucceeds(castVote(OTHER, own[PLAYER]))
    session = (await readAsAdmin(SESSION)) as Session
    await assertSucceeds(hostRef.update(transitionUpdate(session, BLUFF_QUESTIONS, { status: 'vote', currentIndex: 0 }, Date.now()) ?? {}))
    session = (await readAsAdmin(SESSION)) as Session
    expect(session.status).toBe('reveal')
    expect(session.bluffPoints?.[0]).toEqual({ [PLAYER]: 750, [OTHER]: 750 })
  })
})

describe('Son de la TV (sound)', () => {
  const sound = { music: true, effects: false, volume: 60 }

  test('écrit par l’hôte à la création et en pleine partie, lisible par la TV', async () => {
    await assertSucceeds(db(HOST).ref(SESSION).set(session({ players: null, sound })))
    await assertSucceeds(db(HOST).ref(`${SESSION}/sound`).set({ ...sound, volume: 100 }))
    expect(((await db('tv-uid').ref(`${SESSION}/sound`).once('value')).val() as Data).volume).toBe(100)
  })

  test('ni joueur ni autre utilisateur ne peut le modifier', async () => {
    await seedSession({ sound })
    await assertFails(db(PLAYER).ref(`${SESSION}/sound`).set({ ...sound, volume: 0 }))
    await assertFails(db(OTHER).ref(`${SESSION}/sound/music`).set(false))
  })

  test('forme invalide refusée', async () => {
    await seedSession({ sound })
    await assertFails(db(HOST).ref(`${SESSION}/sound`).set({ ...sound, volume: 101 }))
    await assertFails(db(HOST).ref(`${SESSION}/sound`).set({ ...sound, volume: 50.5 }))
    await assertFails(db(HOST).ref(`${SESSION}/sound`).set({ music: true, effects: true }))
    await assertFails(db(HOST).ref(`${SESSION}/sound`).set({ ...sound, extra: 1 }))
    await assertFails(db(HOST).ref(`${SESSION}/sound/music`).set('oui'))
  })

  test('partie sans réglage du son (créée avant) : toujours valide', async () => {
    await assertSucceeds(db(HOST).ref(SESSION).set(session({ players: null })))
  })
})

describe('Série (players/{uid}/streak)', () => {
  const STREAK_PATH = `${SESSION}/players/${PLAYER}/streak`

  test('l’hôte écrit un entier de 0 à 50, lisible par un autre joueur et la TV', async () => {
    await seedSession({ status: 'reveal' })
    await assertSucceeds(db(HOST).ref(STREAK_PATH).set(0))
    await assertSucceeds(db(HOST).ref(STREAK_PATH).set(5))
    await assertSucceeds(db(HOST).ref(STREAK_PATH).set(50))
    expect((await db(OTHER).ref(STREAK_PATH).once('value')).val()).toBe(50)
    expect((await db('tv-uid').ref(STREAK_PATH).once('value')).val()).toBe(50)
  })

  test('valeur invalide refusée : négative, décimale, au-delà de 50, texte', async () => {
    await seedSession({ status: 'reveal' })
    for (const value of [-1, 1.5, 51, 'x']) {
      await assertFails(db(HOST).ref(STREAK_PATH).set(value))
    }
  })

  test('un joueur ne peut écrire ni sa série ni celle d’un autre', async () => {
    await seedSession({ status: 'reveal' })
    await assertFails(db(PLAYER).ref(STREAK_PATH).set(3))
    await assertFails(db(OTHER).ref(STREAK_PATH).set(0))
  })

  test('Changer de jeu : l’hôte la supprime', async () => {
    await seedSession({ status: 'ended', players: { [PLAYER]: { name: 'Léa', avatar: '🦊', score: 0, rank: 1, connected: true, streak: 4 } } })
    await assertSucceeds(db(HOST).ref(STREAK_PATH).remove())
  })
})

// Option « Jouer en équipes » proposée au salon dès 4 joueurs connectés (canOfferTeams), jamais coupée d'office ;
// le lancement compte les joueurs connectés. Aucune règle nouvelle : présence et équipes déjà écrites ainsi.
describe('Groupe : 4 joueurs connectés, déconnexion avant le lancement, Changer de jeu', () => {
  const TEAM_SETTINGS = { answerMode: 'choice', speedBonus: true, control: false, teams: true, teamMode: 'host', teamCount: 2 } as const
  const AWAY = 'teams-away-uid'
  const roster = (connected: boolean) => ({
    [HOST]: player('Hôte', { avatar: '🐸', team: 'pink' }),
    [PLAYER]: player('Léa', { team: 'pink' }),
    [OTHER]: player('Tom', { avatar: '🐼', team: 'cyan' }),
    [AWAY]: player('Noé', { avatar: '🦖', team: 'cyan', connected }),
  })
  const read = async () => (await readAsAdmin(SESSION)) as Session

  test('joueur qui se déconnecte juste avant le lancement : connected à false par le serveur, option gardée, lancement refusé ; retour, lancement accepté', OFFLINE_TEST_TIMEOUT, async () => {
    await seed({ sessions: { [CODE]: makeSession({ status: 'lobby', phaseEndsAt: 0, settings: TEAM_SETTINGS, players: roster(true) }) } })
    expect(launchUpdate(await read(), QUESTIONS.slice(0, 1), Date.now()).ok).toBe(true)
    // Présence du joueur (hooks/usePresence.ts), puis coupure réelle (téléphone en veille, réseau perdu).
    const awayDb = db(AWAY)
    const connectedRef = awayDb.ref(`${SESSION}/players/${AWAY}/connected`)
    await assertSucceeds(connectedRef.onDisconnect().set(false))
    awayDb.goOffline()
    for (let attempt = 0; attempt < 50 && (await readAsAdmin(`${SESSION}/players/${AWAY}/connected`)) !== false; attempt++) {
      await new Promise((resolve) => setTimeout(resolve, 100))
    }
    const away = await read()
    expect(away.players[AWAY]).toMatchObject({ connected: false, team: 'cyan' })
    expect(away.settings.teams).toBe(true)
    expect(canOfferTeams(away)).toBe(true)
    expect(lobbyTeamRefusal(away)).toBe('teamsTooFewPlayers')
    expect(launchUpdate(away, QUESTIONS.slice(0, 1), Date.now())).toEqual({ ok: false, reason: 'teamsTooFewPlayers' })
    // Retour du joueur : sa présence repasse à true, son équipe est gardée, le lancement est accepté.
    awayDb.goOnline()
    await assertSucceeds(connectedRef.set(true))
    const back = await read()
    expect(lobbyTeamRefusal(back)).toBeNull()
    const launch = launchUpdate(back, QUESTIONS.slice(0, 1), Date.now())
    expect(launch.ok).toBe(true)
    await assertSucceeds(db(HOST).ref(SESSION).update(launch.ok ? launch.update : {}))
  })

  test('partie revenue de « Changer de jeu » avec des équipes constituées : accepté, Groupe et équipes gardés, relance acceptée', async () => {
    await seed({ sessions: { [CODE]: makeSession({ status: 'ended', phaseEndsAt: 0, settings: TEAM_SETTINGS, players: roster(true), teamsValidatedAt: Date.now() - 60_000 }) } })
    // La fiche ne propose plus Groupe : le jeu choisi arrive sans équipes, le salon garde celles de la partie.
    const chosen = { answerMode: 'choice', speedBonus: true, control: false, teams: false } as const
    await assertSucceeds(db(HOST).ref(SESSION).update(changeGameUpdate(await read(), 'quiz-2', chosen, Date.now()) ?? {}))
    const lobby = await read()
    expect(lobby).toMatchObject({ status: 'lobby', quizId: 'quiz-2', settings: { teams: true, teamMode: 'host', teamCount: 2 } })
    expect(Object.values(lobby.players).map((entry) => entry.team).sort()).toEqual(['cyan', 'cyan', 'pink', 'pink'])
    expect(canOfferTeams(lobby)).toBe(true)
    const launch = launchUpdate(lobby, QUESTIONS.slice(0, 1), Date.now())
    expect(launch.ok).toBe(true)
    await assertSucceeds(db(HOST).ref(SESSION).update(launch.ok ? launch.update : {}))
  })
})

describe('Groupe : validation des équipes (teamsValidatedAt)', () => {
  test('écrit par l’hôte, nombre seulement ; jamais par un joueur', async () => {
    await seedSession({ status: 'lobby', phaseEndsAt: 0 })
    await assertSucceeds(db(HOST).ref(`${SESSION}/teamsValidatedAt`).set(Date.now()))
    await assertFails(db(HOST).ref(`${SESSION}/teamsValidatedAt`).set('maintenant'))
    await assertFails(db(PLAYER).ref(`${SESSION}/teamsValidatedAt`).set(Date.now()))
  })

  test('retardataires placés par l’hôte après la validation (Or et Vert compris) : accepté par les règles', async () => {
    const teams = ['pink', 'cyan', 'gold', 'green'] as const
    const players: Data = {}
    for (let index = 0; index < 8; index++) players[`p${index}`] = { name: `Joueur ${index}`, avatar: '🦊', connected: true, team: teams[index % 4] }
    players.late0 = { name: 'Tard 1', avatar: '🐸', connected: true }
    players.late1 = { name: 'Tard 2', avatar: '🐸', connected: true }
    players.late2 = { name: 'Tard 3', avatar: '🐸', connected: true }
    await seedSession({
      status: 'lobby',
      phaseEndsAt: 0,
      settings: { answerMode: 'choice', speedBonus: true, control: false, teams: true, teamMode: 'random', teamCount: 4 },
      players,
      teamDrawAt: Date.now() - 60_000,
      teamsValidatedAt: Date.now() - 30_000,
    })
    const session = (await readAsAdmin(SESSION)) as Session
    const update = lateJoinerUpdate(session)
    expect(update).toMatchObject({ 'players/late0/team': 'pink', 'players/late1/team': 'cyan', 'players/late2/team': 'gold' })
    await assertSucceeds(db(HOST).ref(SESSION).update(update ?? {}))
    // Un joueur ne se place pas lui-même hors du mode « Ils choisissent ».
    await assertFails(db('late9').ref(`${SESSION}/players/late9/team`).set('green'))
  })

  test('Groupe activé puis coupé depuis la feuille « Réglages » du salon : accepté pour l’hôte seulement', async () => {
    const players: Data = {}
    for (let index = 0; index < 4; index++) players[`p${index}`] = { name: `Joueur ${index}`, avatar: '🦊', connected: true }
    await seedSession({ status: 'lobby', phaseEndsAt: 0, settings: { answerMode: 'choice', speedBonus: true, control: false, teams: false }, players })
    const enable = teamsEnabledUpdate((await readAsAdmin(SESSION)) as Session, true)
    await assertFails(db(PLAYER).ref(SESSION).update(enable ?? {}))
    await assertSucceeds(db(HOST).ref(SESSION).update(enable ?? {}))
    await assertSucceeds(db(HOST).ref(SESSION).update(teamDrawUpdate((await readAsAdmin(SESSION)) as Session, Date.now()) ?? {}))
    const disable = teamsEnabledUpdate((await readAsAdmin(SESSION)) as Session, false)
    await assertSucceeds(db(HOST).ref(SESSION).update(disable ?? {}))
    const after = (await readAsAdmin(SESSION)) as Session
    expect(after.settings.teams).toBe(false)
    expect(Object.values(after.players).some((entry) => entry.team !== undefined)).toBe(false)
  })
})

// Hôte qui joue (2 joueurs : l'hôte + 1) : sa proposition, écrite avec l'heure du serveur, lui arrive
// d'abord avec une estimation locale, puis avec la vraie valeur. Elle doit figurer dans les choix du
// vote comme celle de l'autre joueur ; le joueur ne peut pas voter pour la sienne.
describe('Bluff : hôte qui joue, 2 joueurs', () => {
  test('les deux propositions sont dans les choix ; chacun vote pour l’autre et le piège', async () => {
    const now = Date.now()
    await seedSession({
      settings: { answerMode: 'bluff', speedBonus: false, control: false, teams: false },
      questionCount: 1,
      currentQuestion: { text: BLUFF_QUESTIONS[0].text, difficulty: 2, timeLimit: 60 },
      phaseStartedAt: now - 1_000,
      phaseEndsAt: now + 60_000,
      players: {
        [HOST]: { name: 'Hôte', avatar: '🐸', score: 0, rank: 1, connected: true },
        [PLAYER]: { name: 'Léa', avatar: '🦊', score: 0, rank: 1, connected: true },
      },
    })
    const hostRef = db(HOST).ref(SESSION)
    const stamps: number[] = []
    const refused: string[] = []
    let latest: Session | null = null
    // Comme l'app de l'hôte : session lue en temps réel, chaque nouvelle valeur jugée aussitôt.
    hostRef.on('value', (snapshot) => {
      latest = snapshot.val() as Session
      const stamp = latest.bluffs?.[0]?.[HOST]?.submittedAt
      if (stamp !== undefined && stamps.at(-1) !== stamp) stamps.push(stamp)
      const update = bluffChecksUpdate(latest, BLUFF_QUESTIONS[0])
      if (update) hostRef.update(update).catch((error: unknown) => refused.push(String(error)))
    })
    await db(PLAYER).ref(`${SESSION}/bluffs/0/${PLAYER}`).set({ text: 'Proposition de Léa', submittedAt: SERVER_TIME })
    await hostRef.child(`bluffs/0/${HOST}`).set({ text: 'Proposition de l’hôte', submittedAt: SERVER_TIME })
    await new Promise((resolve) => setTimeout(resolve, 1_000))
    hostRef.off()
    const written = (await readAsAdmin(SESSION)) as Session
    expect(written.bluffChecks?.[0][HOST]).toMatchObject({ verdict: 'ok', submittedAt: written.bluffs?.[0][HOST].submittedAt })

    await assertSucceeds(hostRef.update(transitionUpdate(written, BLUFF_QUESTIONS.slice(0, 1), { status: 'question', currentIndex: 0 }, Date.now()) ?? {}))
    const voting = (await readAsAdmin(SESSION)) as Session
    const choices = voting.bluffChoices?.[0] ?? []
    const own = voting.bluffOwn?.[0] ?? {}
    expect(choices.filter((choice) => choice.kind === 'bluff').map((choice) => choice.text).sort()).toEqual(['Proposition de Léa', 'Proposition de l’hôte'])
    expect(choices[own[HOST]]?.authors).toEqual([HOST])
    expect(choices[own[PLAYER]]?.authors).toEqual([PLAYER])

    const castVote = (uid: string, value: number) =>
      db(uid).ref(SESSION).update({ [`votes/0/${uid}`]: { value, submittedAt: SERVER_TIME }, [`votedBy/0/${uid}`]: true })
    // Le joueur ne peut pas voter pour sa proposition (règles) ; l'hôte, autorité de la partie, n'en est pas
    // empêché par les règles : son écran grise sa proposition et le moteur ignore un tel vote (tests unitaires).
    await assertFails(castVote(PLAYER, own[PLAYER]))
    await assertSucceeds(castVote(HOST, own[PLAYER]))
    await assertSucceeds(castVote(PLAYER, own[HOST]))
    const voted = (await readAsAdmin(SESSION)) as Session
    await assertSucceeds(hostRef.update(transitionUpdate(voted, BLUFF_QUESTIONS.slice(0, 1), { status: 'vote', currentIndex: 0 }, Date.now()) ?? {}))
    // Chacun a piégé l'autre : 500 points chacun.
    expect(((await readAsAdmin(SESSION)) as Session).bluffPoints?.[0]).toEqual({ [HOST]: 750, [PLAYER]: 750 })
    // Le jugement de l'hôte n'a jamais été refusé par les règles (heure recopiée comprise).
    expect(refused).toEqual([])
    // Diagnostic : l'hôte voit sa propre proposition avec une heure estimée, puis celle du serveur.
    expect(stamps.length).toBeGreaterThanOrEqual(1)
  })
})

describe('Dessine-moi (dessin en direct, lot 2)', () => {
  const DRAW_SETTINGS = { answerMode: 'draw', speedBonus: false, control: false, teams: false }
  const twoPlayers = {
    [PLAYER]: { name: 'Léa', avatar: '🦊', score: 0, rank: 1, connected: true },
    [OTHER]: { name: 'Tom', avatar: '🐼', score: 0, rank: 1, connected: true },
  }
  const round = (overrides: Data = {}) => ({
    settings: DRAW_SETTINGS,
    players: twoPlayers,
    currentQuestion: { text: 'Animal', difficulty: 1, timeLimit: 75 },
    drawTurn: { drawer: PLAYER, round: 0, wordLength: 4, category: 'Animal' },
    drawSecret: { word: 'chat', category: 'Animal' },
    ...overrides,
  })
  const chunk = (key: string) => `${SESSION}/drawing/${key}`

  test('catégories de mots dans les réglages : identifiants connus seulement, écrits par l’hôte', async () => {
    await seedSession({ status: 'lobby', settings: DRAW_SETTINGS })
    await assertSucceeds(db(HOST).ref(`${SESSION}/settings/drawCategories`).set(['animal', 'metier', 'vetement']))
    await assertFails(db(HOST).ref(`${SESSION}/settings/drawCategories`).set(['Métier']))
    await assertFails(db(HOST).ref(`${SESSION}/settings/drawCategories`).set(['dinosaure']))
    await assertFails(db(PLAYER).ref(`${SESSION}/settings/drawCategories`).set(['animal']))
  })

  test('nombre de manches (4, 6 ou 8) écrit par l’hôte ; l’hôte qui jouait se retire du salon', async () => {
    await seedSession({ status: 'lobby', settings: DRAW_SETTINGS, players: { ...twoPlayers, [HOST]: { name: 'Hôte', avatar: '🐸', connected: true } } })
    await assertSucceeds(db(HOST).ref(`${SESSION}/settings/drawRounds`).set(6))
    await assertFails(db(HOST).ref(`${SESSION}/settings/drawRounds`).set(5))
    await assertFails(db(PLAYER).ref(`${SESSION}/settings/drawRounds`).set(4))
    await assertSucceeds(db(HOST).ref(`${SESSION}/players/${HOST}`).remove())
  })

  test('le dessinateur envoie ses paquets pendant sa manche ; tout le monde les lit', async () => {
    await seedSession(round())
    await assertSucceeds(db(PLAYER).ref(chunk('0')).set('0:s0,1,1:a,a;1,1'))
    await assertSucceeds(db(PLAYER).ref(chunk('399')).set('b3:u'))
    expect((await db('tv-uid').ref(chunk('0')).once('value')).val()).toBe('0:s0,1,1:a,a;1,1')
    expect((await db(OTHER).ref(`${SESSION}/drawing`).once('value')).exists()).toBe(true)
  })

  test('l’hôte qui joue, dessinateur de la manche (lot C), envoie ses paquets ; les joueurs les lisent', async () => {
    await seedSession(round({ players: { ...twoPlayers, [HOST]: { name: 'Hôte', avatar: '🐸', score: 0, rank: 1, connected: true } }, drawTurn: { drawer: HOST, round: 0, wordLength: 4, category: 'Animal' } }))
    await assertSucceeds(db(HOST).ref(chunk('0')).set('0:s0,1,1:a,a;1,1'))
    await assertFails(db(PLAYER).ref(chunk('1')).set('1:u'))
    expect((await db(PLAYER).ref(chunk('0')).once('value')).val()).toBe('0:s0,1,1:a,a;1,1')
  })

  test('refusé : autre joueur, paquet réécrit, trop long, mauvaise clé ou pas du texte, hors de la manche', async () => {
    await seedSession(round())
    await assertFails(db(OTHER).ref(chunk('0')).set('0:u'))
    await assertSucceeds(db(PLAYER).ref(chunk('1')).set('1:u'))
    await assertFails(db(PLAYER).ref(chunk('1')).set('1:x0'))
    await assertFails(db(PLAYER).ref(chunk('2')).set('2:' + 'a'.repeat(3999)))
    await assertFails(db(PLAYER).ref(chunk('400')).set('400:u'))
    await assertFails(db(PLAYER).ref(chunk('07')).set('7:u'))
    await assertFails(db(PLAYER).ref(chunk('3')).set(42))
    await seedSession(round({ status: 'reveal' }))
    await assertFails(db(PLAYER).ref(chunk('4')).set('4:u'))
  })

  test('le mot : lu par le dessinateur et l’hôte seulement, jamais par un autre joueur ni la TV', async () => {
    await seedSession(round())
    await assertSucceeds(db(PLAYER).ref(`${SESSION}/drawSecret`).once('value'))
    await assertSucceeds(db(HOST).ref(`${SESSION}/drawSecret`).once('value'))
    await assertFails(db(OTHER).ref(`${SESSION}/drawSecret`).once('value'))
    await assertFails(db('tv-uid').ref(`${SESSION}/drawSecret`).once('value'))
    await assertFails(db(PLAYER).ref(`${SESSION}/drawSecret`).set({ word: 'chien', category: 'Animal' }))
  })

  test('manche publique (dessinateur, catégorie, nombre de lettres) : lue par tous, écrite par l’hôte seul', async () => {
    await seedSession(round())
    expect((await db('tv-uid').ref(`${SESSION}/drawTurn`).once('value')).val()).toMatchObject({ drawer: PLAYER, wordLength: 4 })
    await assertFails(db(PLAYER).ref(`${SESSION}/drawTurn/drawer`).set(OTHER))
    await assertFails(db(HOST).ref(`${SESSION}/drawTurn`).set({ drawer: 'inconnu', round: 0, wordLength: 4, category: 'Animal' }))
  })

  const guess = (uid: string, count: number, text = 'chien') =>
    db(uid).ref(`${SESSION}/drawGuess/${uid}`).set({ text, count, at: SERVER_TIME })
  const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

  test('essais : un devineur, numérotés de 1 à 30, 1,5 s d’écart au moins ; jamais le dessinateur', async () => {
    await seedSession(round())
    await assertSucceeds(guess(OTHER, 1))
    await assertFails(guess(OTHER, 2))
    await sleep(1_600)
    await assertFails(guess(OTHER, 3))
    await assertSucceeds(guess(OTHER, 2))
    await assertFails(guess(PLAYER, 1))
    await assertFails(db(OTHER).ref(`${SESSION}/drawGuess/${OTHER}`).set({ text: 'x'.repeat(41), count: 3, at: SERVER_TIME }))
    // Seul l'hôte lit les essais.
    await assertFails(db('tv-uid').ref(`${SESSION}/drawGuess`).once('value'))
    await assertFails(db(PLAYER).ref(`${SESSION}/drawGuess/${OTHER}`).once('value'))
  })

  test('essais : plus rien après avoir trouvé, ni après le 30e, ni hors de la manche', async () => {
    await seedSession(round({ drawFound: { [OTHER]: Date.now() } }))
    await assertFails(guess(OTHER, 1))
    await seedSession(round({ drawGuess: { [OTHER]: { text: 'x', count: 29, at: Date.now() - 5_000 } } }))
    await assertSucceeds(guess(OTHER, 30))
    await assertSucceeds(db(HOST).ref(`${SESSION}/drawHint/${OTHER}`).set({ count: 30, verdict: 'wrong' }))
    await seedSession(round({ drawGuess: { [OTHER]: { text: 'x', count: 30, at: Date.now() - 5_000 } } }))
    await assertFails(guess(OTHER, 31))
    await seedSession(round({ status: 'reveal' }))
    await assertFails(guess(OTHER, 1))
  })

  test('Groupe : seule l’équipe du dessinateur devine', async () => {
    const third = 'third-uid'
    await seedSession(
      round({
        settings: { ...DRAW_SETTINGS, teams: true, teamCount: 2 },
        players: {
          [PLAYER]: { ...twoPlayers[PLAYER], team: 'pink' },
          [OTHER]: { ...twoPlayers[OTHER], team: 'cyan' },
          [third]: { name: 'Zoé', avatar: '🦄', score: 0, rank: 1, connected: true, team: 'pink' },
        },
      }),
    )
    await assertFails(guess(OTHER, 1))
    await assertSucceeds(guess(third, 1))
  })

  test('verdict : lu par le joueur seul ; « a trouvé » lu par tous ; points des manches écrits par l’hôte', async () => {
    await seedSession(round({ drawHint: { [OTHER]: { count: 1, verdict: 'close' } }, drawFound: { [OTHER]: 1 } }))
    await assertSucceeds(db(OTHER).ref(`${SESSION}/drawHint/${OTHER}`).once('value'))
    await assertFails(db(PLAYER).ref(`${SESSION}/drawHint/${OTHER}`).once('value'))
    expect((await db('tv-uid').ref(`${SESSION}/drawFound`).once('value')).val()).toEqual({ [OTHER]: 1 })
    await assertFails(db(OTHER).ref(`${SESSION}/drawFound/${OTHER}`).set(2))
    await assertSucceeds(db(HOST).ref(`${SESSION}/drawPoints/0/${OTHER}`).set(820))
    await assertSucceeds(db(HOST).ref(`${SESSION}/reveal`).set({ correctAnswer: 'chat', stats: { drawCancelled: true } }))
  })

  test('changement de mot : le dessinateur, une fois, avant son premier trait', async () => {
    await seedSession(round())
    await assertFails(db(OTHER).ref(`${SESSION}/drawWordChange`).set(true))
    await assertSucceeds(db(PLAYER).ref(`${SESSION}/drawWordChange`).set(true))
    await assertFails(db(PLAYER).ref(`${SESSION}/drawWordChange`).set(true))
    await seedSession(round({ drawing: { 0: '0:u' } }))
    await assertFails(db(PLAYER).ref(`${SESSION}/drawWordChange`).set(true))
    await seedSession(round({ drawTurn: { drawer: PLAYER, round: 0, wordLength: 4, category: 'Animal', changedWord: true } }))
    await assertFails(db(PLAYER).ref(`${SESSION}/drawWordChange`).set(true))
  })

  test('l’hôte annule la manche : réponse sans points et dessin effacé de la base (moteur et règles)', async () => {
    const questions = drawGameQuestions(CODE)
    await seed({ sessions: { [CODE]: makeSession({ settings: DRAW_SETTINGS as Session['settings'], phaseStartedAt: Date.now() }) } })
    const asHost = async (update: SessionUpdate | null) => {
      expect(update).not.toBeNull()
      await assertSucceeds(db(HOST).ref(SESSION).update(update as SessionUpdate))
      return (await readAsAdmin(SESSION)) as Session
    }
    let session = (await readAsAdmin(SESSION)) as Session
    const launch = launchUpdate(session, questions, Date.now())
    session = await asHost(launch.ok ? launch.update : null)
    session = await asHost(transitionUpdate(session, questions, { status: session.status, currentIndex: session.currentIndex }, Date.now()))
    const drawer = session.drawTurn?.drawer as string
    await assertSucceeds(db(drawer).ref(chunk('0')).set('0:u'))
    session = (await readAsAdmin(SESSION)) as Session
    session = await asHost(drawCancelUpdate(session, questions, Date.now()))
    expect(session.status).toBe('reveal')
    expect(session.reveal?.stats).toEqual({ drawCancelled: true })
    expect((await db('tv-uid').ref(`${SESSION}/drawing`).once('value')).exists()).toBe(false)
  })

  test('partie réelle : lancement, manche, paquets du dessinateur, révélation, manche suivante (moteur et règles)', async () => {
    const questions = drawGameQuestions(CODE)
    await seed({ sessions: { [CODE]: makeSession({ settings: DRAW_SETTINGS as Session['settings'], phaseStartedAt: Date.now() }) } })
    const asHost = async (update: SessionUpdate | null) => {
      expect(update).not.toBeNull()
      await assertSucceeds(db(HOST).ref(SESSION).update(update as SessionUpdate))
      return (await readAsAdmin(SESSION)) as Session
    }
    let session = (await readAsAdmin(SESSION)) as Session
    const launch = launchUpdate(session, questions, Date.now())
    session = await asHost(launch.ok ? launch.update : null)
    const step = async () => (session = await asHost(transitionUpdate(session, questions, { status: session.status, currentIndex: session.currentIndex }, Date.now())))
    await step()
    expect(session.status).toBe('question')
    const drawer = session.drawTurn?.drawer as string
    // L'hôte qui joue dessine à son tour (lot C) : le dessinateur est un des joueurs inscrits.
    expect(Object.keys(session.players)).toContain(drawer)
    // Le dessinateur dessine ; la TV lit le dessin et le reconstruit.
    const writer = new DrawingWriter()
    writer.beginStroke(1, 1, 10, 10)
    writer.extendStroke(200, 10)
    writer.endStroke()
    writer.fill(5, [3, 4, 10])
    for (const { seq, data } of writer.flush()) await assertSucceeds(db(drawer).ref(chunk(String(seq))).set(data))
    const seen = (await db('tv-uid').ref(`${SESSION}/drawing`).once('value')).val() as Record<string, string> | string[]
    const doc = new DrawingDoc()
    for (const data of Object.values(seen)) if (typeof data === 'string') doc.applyChunk(data)
    expect(doc.ops.map((op) => op.kind)).toEqual(['stroke', 'fill'])
    // Un devineur trouve le mot ; l'hôte juge son essai (verdict et « a trouvé »).
    const guesser = [PLAYER, OTHER].find((uid) => uid !== drawer) as string
    await assertSucceeds(db(guesser).ref(`${SESSION}/drawGuess/${guesser}`).set({ text: questions[0].word, count: 1, at: SERVER_TIME }))
    session = (await readAsAdmin(SESSION)) as Session
    session = await asHost(drawHintsUpdate(session))
    expect(session.drawHint?.[guesser]).toEqual({ count: 1, verdict: 'found' })
    await step()
    expect(session.reveal?.correctAnswer).toBe(questions[0].word)
    expect(session.drawPoints?.[0]?.[guesser]).toBeGreaterThanOrEqual(200)
    // Classement, puis manche suivante.
    await step()
    expect(session.status).toBe('scores')
    await step()
    expect(session).toMatchObject({ status: 'question', currentIndex: 1 })
    expect(session.drawing).toBeUndefined()
  })

  test('hôte inscrit qui devine : la réponse relue par l’hôte n’a pas de stats (objet vide non stocké), complétée avant usage', async () => {
    const questions = drawGameQuestions(CODE)
    const players = { [HOST]: player('Hôte'), [PLAYER]: player('Tablette') }
    await seed({ sessions: { [CODE]: makeSession({ settings: DRAW_SETTINGS as Session['settings'], phaseStartedAt: Date.now(), players }) } })
    // L'hôte lit sa session d'un bloc, comme l'écran de l'app (useLiveValue), puis la complète.
    const hostRead = async () => (await db(HOST).ref(SESSION).once('value')).val() as Session
    let session = withStoredDefaults(await hostRead())
    // L'hôte qui joue dessine aussi à son tour (lot C) : tirage choisi pour que la tablette dessine la
    // première manche (l'hôte devine).
    const launchWith = (value: number) => launchUpdate(session, questions, Date.now(), undefined, undefined, () => value)
    const launch = [0, 0.25, 0.5, 0.75, 0.99].map(launchWith).find((result) => result.ok && result.update.drawOrder?.[0] === PLAYER)
    expect(launch).toBeDefined()
    await assertSucceeds(db(HOST).ref(SESSION).update(launch?.ok ? launch.update : {}))
    const step = async () => {
      session = withStoredDefaults(await hostRead())
      const update = transitionUpdate(session, questions, { status: session.status, currentIndex: session.currentIndex }, Date.now())
      await assertSucceeds(db(HOST).ref(SESSION).update(update as SessionUpdate))
    }
    await step()
    session = withStoredDefaults(await hostRead())
    expect(session.drawTurn?.drawer).toBe(PLAYER)
    // L'hôte devine, puis juge son propre essai.
    await assertSucceeds(db(HOST).ref(`${SESSION}/drawGuess/${HOST}`).set({ text: questions[0].word, count: 1, at: SERVER_TIME }))
    await assertSucceeds(db(HOST).ref(SESSION).update(drawHintsUpdate(withStoredDefaults(await hostRead())) as SessionUpdate))
    await step()
    const raw = await hostRead()
    expect(raw.status).toBe('reveal')
    // Cause de l'erreur de rendu : reveal.stats ({} à l'écriture) n'existe pas à la lecture.
    expect(raw.reveal?.stats).toBeUndefined()
    const read = withStoredDefaults(raw)
    expect(read.reveal?.stats).toEqual({})
    expect(read.reveal?.stats.drawCancelled === true).toBe(false)
    expect(read.reveal?.results?.[HOST]?.correct).toBe(true)
  })
})

describe('Présence de la TV (tvPresence)', () => {
  const TV = 'tv-uid'
  const presence = (uid: string) => `${SESSION}/tvPresence/${uid}`

  test('la TV écrit puis retire son propre nœud ; lecture par les joueurs', async () => {
    await seedSession()
    await assertSucceeds(db(TV).ref(presence(TV)).set(true))
    expect((await db(PLAYER).ref(`${SESSION}/tvPresence`).once('value')).val()).toEqual({ [TV]: true })
    await assertSucceeds(db(TV).ref(presence(TV)).remove())
  })

  test('retrait automatique à la déconnexion (onDisconnect) autorisé', async () => {
    await seedSession()
    await assertSucceeds(db(TV).ref(presence(TV)).onDisconnect().remove())
  })

  test("écriture du nœud d'une autre TV refusée, y compris son retrait", async () => {
    await seedSession({ tvPresence: { [OTHER]: true } })
    await assertFails(db(TV).ref(presence(OTHER)).set(true))
    await assertFails(db(TV).ref(presence(OTHER)).remove())
    await assertFails(db(PLAYER).ref(`${SESSION}/tvPresence`).set({ [PLAYER]: true }))
  })

  test('un joueur inscrit ou l’hôte ne se déclarent pas TV', async () => {
    await seedSession()
    await assertFails(db(PLAYER).ref(presence(PLAYER)).set(true))
    await assertFails(db(HOST).ref(presence(HOST)).set(true))
    await assertFails(db(HOST).ref(presence(TV)).set(false))
    // L'hôte, autorité de la partie, peut écrire tout nœud valide de sa session (comme partout ailleurs).
    await assertSucceeds(db(HOST).ref(presence(TV)).set(true))
  })

  test('valeur autre que true refusée ; non connecté refusé', async () => {
    await seedSession()
    await assertFails(db(TV).ref(presence(TV)).set('oui'))
    await assertFails(db(TV).ref(presence(TV)).set({ since: 1 }))
    await assertFails(db(null).ref(presence(TV)).set(true))
    await assertFails(db(null).ref(`${SESSION}/tvPresence`).once('value'))
  })

  test('pas de présence sur une partie inexistante (la session n’est pas recréée)', async () => {
    await assertFails(db(TV).ref(presence(TV)).set(true))
    expect(await readAsAdmin(SESSION)).toBeNull()
  })

  test('partie supprimée par l’hôte : le retrait tardif de la TV reste accepté', async () => {
    await seedSession({ tvPresence: { [TV]: true } })
    await assertSucceeds(db(HOST).ref(SESSION).remove())
    await assertSucceeds(db(TV).ref(presence(TV)).remove())
    expect(await readAsAdmin(SESSION)).toBeNull()
  })

  test('les champs publics, tvPresence compris, restent lisibles un par un par la TV', async () => {
    await seedSession({ tvPresence: { [TV]: true } })
    expect(PUBLIC_SESSION_FIELDS).toContain('tvPresence')
    for (const field of PUBLIC_SESSION_FIELDS) await assertSucceeds(db(TV).ref(`${SESSION}/${field}`).once('value'))
  })
})

describe('Statistiques anonymes (/stats) : compteurs + 1 seulement, lus par le compte admin seul', () => {
  const ADMIN = 'admin-uid'
  const PLUS_ONE = firebase.database.ServerValue.increment(1)
  const QUIZ = 'animaux-du-monde'
  const seedStats = (stats: Data = {}) =>
    seed({ quizzes: { [QUIZ]: { title: 'Les animaux du monde' } }, admins: { [ADMIN]: true }, stats })

  // Tous les compteurs que l'app écrit, un par famille.
  const COUNTERS = [
    'modes/quiz/started',
    'modes/bluff/completed',
    'modes/draw/reached/0',
    'modes/quiz/reached/29',
    `quizzes/${QUIZ}/started`,
    `quizzes/${QUIZ}/completed`,
    'pools/themes/started',
    'pools/mix/completed',
    'playerCounts/1',
    'playerCounts/20',
    `questions/${QUIZ}/am-01/answered`,
    `questions/${QUIZ}/am-01/correct`,
    'daily/2026-10-22/started',
    'daily/2026-10-22/completed',
  ]

  test('increment(1) accepté sur chaque compteur, même absent (0 + 1)', async () => {
    await seedStats()
    for (const path of COUNTERS) await assertSucceeds(db(HOST).ref(`stats/${path}`).set(PLUS_ONE))
    for (const path of COUNTERS) expect(await readAsAdmin(`stats/${path}`)).toBe(1)
  })

  test('increment(1) sur un compteur existant : ancienne valeur + 1', async () => {
    await seedStats({ modes: { quiz: { started: 41 } } })
    await assertSucceeds(db(PLAYER).ref('stats/modes/quiz/started').set(PLUS_ONE))
    expect(await readAsAdmin('stats/modes/quiz/started')).toBe(42)
  })

  test('une seule écriture multi-chemins (comme l’app) : acceptée', async () => {
    await seedStats({ daily: { '2026-10-22': { started: 3 } } })
    const paths = Object.fromEntries(['modes/quiz/started', `quizzes/${QUIZ}/started`, 'playerCounts/4', 'daily/2026-10-22/started', 'modes/quiz/reached/0'].map((p) => [p, PLUS_ONE]))
    await assertSucceeds(db(HOST).ref('stats').update(paths))
    expect(await readAsAdmin('stats/daily/2026-10-22/started')).toBe(4)
    expect(await readAsAdmin('stats/playerCounts/4')).toBe(1)
  })

  test('20 increment(1) simultanés de 20 comptes : 20 au total, aucun refusé', async () => {
    await seedStats()
    const writers = Array.from({ length: 20 }, (_, i) => db(`host-${i}`).ref('stats/modes/quiz/started').set(PLUS_ONE))
    await Promise.all(writers.map((write) => assertSucceeds(write)))
    expect(await readAsAdmin('stats/modes/quiz/started')).toBe(20)
  })

  test('+ 2, valeur fixée, valeur qui baisse, texte : refusés', async () => {
    await seedStats({ modes: { quiz: { started: 5 } } })
    const ref = db(HOST).ref('stats/modes/quiz/started')
    await assertFails(ref.set(firebase.database.ServerValue.increment(2)))
    await assertFails(ref.set(6000))
    await assertFails(ref.set(4))
    await assertFails(ref.set(firebase.database.ServerValue.increment(-1)))
    await assertFails(ref.set('6'))
    await assertFails(db(HOST).ref('stats/playerCounts/3').set(1.5))
    expect(await readAsAdmin('stats/modes/quiz/started')).toBe(5)
  })

  test('suppression d’un compteur ou d’une branche : refusée', async () => {
    await seedStats({ modes: { quiz: { started: 5 } } })
    await assertFails(db(HOST).ref('stats/modes/quiz/started').remove())
    await assertFails(db(HOST).ref('stats/modes').remove())
    await assertFails(db(HOST).ref('stats').remove())
    await assertFails(db(HOST).ref('stats/modes/quiz/started').set(null))
  })

  test('écriture d’une branche entière (et non d’un compteur) : refusée', async () => {
    await seedStats()
    await assertFails(db(HOST).ref('stats/modes/quiz').set({ started: 1 }))
    await assertFails(db(HOST).ref('stats').set({ modes: { quiz: { started: 1 } } }))
  })

  test('clés inconnues ou hors des limites : refusées', async () => {
    await seedStats()
    const refused = [
      'modes/blindTest/started',
      'modes/quiz/abandoned',
      'modes/quiz/reached/30',
      'modes/quiz/reached/-1',
      'quizzes/quiz-inexistant/started',
      `quizzes/${QUIZ}/abandoned`,
      'pools/autre/started',
      'playerCounts/0',
      'playerCounts/21',
      'playerCounts/deux',
      `questions/${QUIZ}/AM-01/answered`,
      'questions/quiz-inexistant/am-01/answered',
      `questions/${QUIZ}/am-01/wrong`,
      'daily/22-10-2026/started',
      'daily/2026-13-01/started',
      'daily/2026-10-22/abandoned',
      'autre/started',
    ]
    for (const path of refused) await assertFails(db(HOST).ref(`stats/${path}`).set(PLUS_ONE))
  })

  test('non connecté : aucune écriture', async () => {
    await seedStats()
    await assertFails(db(null).ref('stats/modes/quiz/started').set(PLUS_ONE))
  })

  test('lecture : refusée à l’hôte, aux joueurs, aux non connectés ; acceptée pour le compte admin', async () => {
    await seedStats({ modes: { quiz: { started: 5 } } })
    await assertFails(db(HOST).ref('stats').once('value'))
    await assertFails(db(HOST).ref('stats/modes/quiz/started').once('value'))
    await assertFails(db(PLAYER).ref('stats/daily').once('value'))
    await assertFails(db(null).ref('stats').once('value'))
    await assertSucceeds(db(ADMIN).ref('stats').once('value'))
  })

  test('liste des admins : ni lisible ni modifiable par un client, même pour s’ajouter', async () => {
    await seedStats()
    await assertFails(db(ADMIN).ref('admins').once('value'))
    await assertFails(db(HOST).ref(`admins/${HOST}`).set(true))
    await assertFails(db(HOST).ref('stats').once('value'))
  })

  test('vrai chemin : toutes les écritures de shared/stats.ts (lancement, question, révélation du moteur, fin) acceptées', async () => {
    await seed({ quizzes: { 'quiz-1': { title: 'Quiz' } }, admins: { [ADMIN]: true } })
    const now = Date.now()
    const lobbyGame = makeSession()
    const playing = makeSession({
      status: 'question',
      currentIndex: 0,
      phaseEndsAt: now,
      answers: { 0: { [HOST]: { value: 1, answeredAt: now - 1000 }, [PLAYER]: { value: 0, answeredAt: now - 1000 } } },
    } as Partial<Session>)
    const reveal = transitionUpdate(playing, QUESTIONS, { status: 'question', currentIndex: 0 }, now)
    const events = [
      startStatsEvent(lobbyGame, QUESTIONS, now),
      transitionStatsEvent(makeSession({ status: 'starting' }), { status: 'question', currentIndex: 0 }, QUESTIONS, now),
      transitionStatsEvent(playing, reveal!, QUESTIONS, now),
      transitionStatsEvent(makeSession({ status: 'reveal', currentIndex: 9 }), { status: 'ended' }, QUESTIONS, now),
    ]
    for (const event of events) {
      expect(event).not.toBeNull()
      for (const paths of event!.writes) {
        await assertSucceeds(db(HOST).ref('stats').update(Object.fromEntries(paths.map((path) => [path, PLUS_ONE]))))
      }
    }
    expect(await readAsAdmin('stats/questions/quiz-1/q-0')).toEqual({ answered: 2, correct: 1 })
    expect(await readAsAdmin('stats/quizzes/quiz-1')).toEqual({ started: 1, completed: 1 })
    expect(await readAsAdmin('stats/playerCounts/3')).toBe(1)
  })

  test('interrupteur config/statsEnabled : lisible par tout utilisateur connecté, jamais modifiable', async () => {
    await seed({ config: { statsEnabled: false } })
    await assertSucceeds(db(HOST).ref('config/statsEnabled').once('value'))
    await assertFails(db(HOST).ref('config/statsEnabled').set(true))
  })

  test('config/appVersion (mise à jour disponible) : lisible connecté, jamais sans compte ; jamais modifiable par un client', async () => {
    const android = { latest: '1.1.0', minimum: '1.0.0', storeUrl: 'https://play.google.com/store/apps/details?id=com.herocorp.quizin', enabled: true }
    await seed({ config: { appVersion: { android, ios: { ...android, storeUrl: 'https://apps.apple.com/app/id6820975402', enabled: false } } } })
    for (const reader of [HOST, PLAYER, 'tv-uid']) await assertSucceeds(db(reader).ref('config/appVersion').once('value'))
    expect((await db(PLAYER).ref('config/appVersion/android/latest').once('value')).val()).toBe('1.1.0')
    await assertFails(db(null).ref('config/appVersion').once('value'))
    for (const writer of [HOST, PLAYER]) {
      await assertFails(db(writer).ref('config/appVersion/android/minimum').set('9.9.9'))
      await assertFails(db(writer).ref('config/appVersion').set(null))
      await assertFails(db(writer).ref('config/appVersion/android').update({ enabled: false }))
    }
    // Un hôte de partie n'a pas plus de droits : sa partie ne lui ouvre pas config/.
    await seedSession({ status: 'lobby' })
    await assertFails(db(HOST).ref('config/appVersion/android/latest').set('2.0.0'))
  })
})

describe('Présence après « Quitter la partie » (shared/presence.ts sur l’émulateur)', () => {
  const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
  const CONNECTED = (uid: string) => `${SESSION}/players/${uid}/connected`

  // Même branchement que app/src/hooks/usePresence.ts, avec le SDK des tests. Un uid par test : goOffline()
  // coupe la connexion de ce compte pour la suite.
  function presence(uid: string): { tracker: PresenceTracker; client: ReturnType<typeof db> } {
    const client = db(uid)
    const connectedRef = client.ref(CONNECTED(uid))
    const tracker = trackPresence({
      watchConnection: (onConnected) => {
        const infoRef = client.ref('.info/connected')
        const listener = infoRef.on('value', (snapshot) => {
          if (snapshot.val() === true) onConnected()
        })
        return () => infoRef.off('value', listener)
      },
      armDisconnect: () => connectedRef.onDisconnect().set(false),
      cancelDisconnect: () => connectedRef.onDisconnect().cancel(),
      setConnected: (connected) => connectedRef.set(connected),
      warn: () => undefined,
    })
    return { tracker, client }
  }

  async function until(path: string, expected: unknown) {
    for (let i = 0; i < 40 && (await readAsAdmin(path)) !== expected; i++) await wait(50)
    return readAsAdmin(path)
  }

  const lobbyWith = (uid: string) =>
    seedSession({ status: 'lobby', phaseEndsAt: 0, players: { [HOST]: { name: 'Hôte', avatar: '🐸', connected: true }, [uid]: { name: 'Tom', avatar: '🐼', connected: true } } })

  test('reproduction du bug : sans départ explicite, le joueur reste connecté tant que l’app garde sa connexion', OFFLINE_TEST_TIMEOUT, async () => {
    const uid = 'ghost-uid'
    await lobbyWith(uid)
    const { tracker, client } = presence(uid)
    expect(await until(CONNECTED(uid), true)).toBe(true)
    tracker.stop() // ancien comportement : l'écran se démonte, rien n'est écrit
    await wait(300)
    expect(await readAsAdmin(CONNECTED(uid))).toBe(true)
    client.goOffline() // seule une coupure faisait passer à false
    expect(await until(CONNECTED(uid), false)).toBe(false)
  })

  test('« Quitter » : absent tout de suite, plus compté ; une coupure plus tard ne change plus rien', OFFLINE_TEST_TIMEOUT, async () => {
    const uid = 'quit-uid'
    await lobbyWith(uid)
    const { tracker, client } = presence(uid)
    expect(await until(CONNECTED(uid), true)).toBe(true)
    tracker.leave()
    expect(await until(CONNECTED(uid), false)).toBe(false)
    const players = (await readAsAdmin(`${SESSION}/players`)) as Session['players']
    expect(startStatsEvent(makeSession({ players }), QUESTIONS, Date.now())?.writes[0]).toContain('playerCounts/1')
    // Le joueur revient avec le code (nouvel écran) : de nouveau présent.
    const back = presence(uid)
    expect(await until(CONNECTED(uid), true)).toBe(true)
    back.tracker.leave()
    expect(await until(CONNECTED(uid), false)).toBe(false)
    client.goOffline()
    await wait(300)
    expect(await readAsAdmin(CONNECTED(uid))).toBe(false)
    expect(await readAsAdmin(`${SESSION}/players/${uid}/name`)).toBe('Tom')
  })

  test('un joueur écrit son propre connected = false dans tous les états de la partie, jamais celui d’un autre', async () => {
    for (const status of ['lobby', 'starting', 'question', 'vote', 'validation', 'reveal', 'scores', 'paused', 'ended']) {
      await seedSession({ status, players: { [PLAYER]: { name: 'Léa', avatar: '🦊', score: 0, rank: 1, connected: true }, [OTHER]: { name: 'Tom', avatar: '🐼', score: 0, rank: 2, connected: true } } })
      await assertSucceeds(db(PLAYER).ref(CONNECTED(PLAYER)).set(false))
      await assertFails(db(PLAYER).ref(CONNECTED(OTHER)).set(false))
    }
  })

  test('entrée retirée (exclusion, « Je joue aussi » arrêté) : départ refusé sans recréer d’entrée', OFFLINE_TEST_TIMEOUT, async () => {
    const uid = 'removed-uid'
    await lobbyWith(uid)
    const { tracker, client } = presence(uid)
    expect(await until(CONNECTED(uid), true)).toBe(true)
    await assertSucceeds(db(HOST).ref(SESSION).update(removePlayerUpdate((await readAsAdmin(SESSION)) as Session, uid) as SessionUpdate))
    tracker.leave()
    await wait(300)
    expect(await readAsAdmin(`${SESSION}/players/${uid}`)).toBeNull()
    await assertFails(db(uid).ref(CONNECTED(uid)).set(false))
    client.goOffline()
    await wait(300)
    expect(await readAsAdmin(`${SESSION}/players/${uid}`)).toBeNull()
  })
})

// Départ de l'hôte après « Changer de jeu » et au salon (spec 6.6) : vrai chemin sur l'émulateur (onDisconnect
// de l'hôte déclenché par goOffline()), puis lectures d'un joueur et de la TV (champ par champ) et de l'app de
// l'hôte (« Reprendre la partie »).
describe("Départ de l'hôte pendant le choix du prochain jeu et au salon", () => {
  const TIMEOUT_MS = HOST_DISCONNECT_TIMEOUT_S * 1000
  const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
  // Un compte d'hôte par test : goOffline() coupe sa connexion pour la suite.
  let hostCount = 0
  const nextHost = () => `departing-host-${++hostCount}`

  async function readPublicSession(uid: string): Promise<PublicSession> {
    const values: Partial<Record<PublicField, unknown>> = {}
    for (const field of PUBLIC_SESSION_FIELDS) {
      values[field] = (await db(uid).ref(`${SESSION}/${field}`).once('value')).val() ?? undefined
    }
    const publicSession = toPublicSession(values)
    expect(publicSession).not.toBeNull()
    return publicSession as PublicSession
  }

  // Mêmes lectures que app/src/lib/readHostedGame.ts.
  async function readHostedGame(uid: string): Promise<ResumeRead> {
    const read = async (field: string) => (await db(uid).ref(`${SESSION}/${field}`).once('value')).val() as unknown
    const [hostUid, status, hostLeftAt, nextGameAt] = await Promise.all(['hostUid', 'status', 'hostLeftAt', 'nextGameAt'].map(read))
    if (hostUid === null) return { kind: 'missing' }
    return {
      kind: 'found',
      game: {
        hostUid: hostUid as string,
        status: status as GameStatus,
        hostLeftAt: typeof hostLeftAt === 'number' ? hostLeftAt : undefined,
        nextGameAt: typeof nextGameAt === 'number' ? nextGameAt : undefined,
      },
    }
  }

  async function waitForHostLeftAt(): Promise<number> {
    for (let attempt = 0; attempt < 50; attempt++) {
      const value = await readAsAdmin(`${SESSION}/hostLeftAt`)
      if (typeof value === 'number') return value
      await wait(100)
    }
    throw new Error("hostLeftAt n'a pas été écrit")
  }

  // Coupure brutale (app fermée) : l'écriture préparée par armHostAbsenceMarker part du serveur.
  async function disconnectHost(host: string): Promise<number> {
    const hostDb = db(host)
    await assertSucceeds(hostDb.ref(SESSION).onDisconnect().update({ hostLeftAt: SERVER_TIME }))
    hostDb.goOffline()
    return waitForHostLeftAt()
  }

  // L'app rouverte se reconnecte avec le même compte : un autre compte de test, qui devient l'hôte de la partie.
  async function reopenAs(host: string): Promise<string> {
    const reopened = `${host}-rouvert`
    await env.withSecurityRulesDisabled(async (context) => {
      await context.database().ref(`${SESSION}/hostUid`).set(reopened)
    })
    return reopened
  }

  test('cas A : fin de partie, Changer de jeu, app fermée → absence affichée aux joueurs et à la TV, reprise proposée', OFFLINE_TEST_TIMEOUT, async () => {
    const host = nextHost()
    await seedSession({ hostUid: host, status: 'ended', phaseEndsAt: 0 })
    let current = (await readAsAdmin(SESSION)) as Session
    await assertSucceeds(db(host).ref(SESSION).update(chooseNextGameUpdate(current, Date.now()) ?? {}))
    const hostLeftAt = await disconnectHost(host)

    for (const viewer of [PLAYER, OTHER]) {
      const seen = await readPublicSession(viewer)
      expect(seen).toMatchObject({ status: 'ended', nextGameAt: expect.any(Number), hostLeftAt })
      expect(isHostAway(seen)).toBe(true)
      expect(abandonedGameDeletableAt(seen)).toBe(hostLeftAt + TIMEOUT_MS)
    }
    // Avant le délai, ni un joueur ni la TV ne peuvent supprimer la partie.
    await assertFails(db(PLAYER).ref(SESSION).remove())
    await assertFails(db(OTHER).ref(SESSION).remove())

    const reopened = await reopenAs(host)
    expect(resumeDecision(await readHostedGame(reopened), reopened, Date.now())).toBe('resume')

    // Retour de l'hôte : hostLeftAt effacé, puis choix annulé (écran de fin) ; plus d'absence.
    current = (await readAsAdmin(SESSION)) as Session
    await assertSucceeds(db(reopened).ref(SESSION).update(hostReturnUpdate(current) ?? {}))
    current = (await readAsAdmin(SESSION)) as Session
    await assertSucceeds(db(reopened).ref(SESSION).update(cancelNextGameUpdate(current) ?? {}))
    const back = await readPublicSession(PLAYER)
    expect(back.hostLeftAt).toBeUndefined()
    expect(back.nextGameAt).toBeUndefined()
    expect(isHostAway(back)).toBe(false)
  })

  test('cas A, hôte jamais revenu : supprimée par un joueur après le délai, puis plus rien à reprendre', async () => {
    const host = nextHost()
    await seedSession({
      hostUid: host,
      status: 'ended',
      phaseEndsAt: 0,
      nextGameAt: Date.now() - TIMEOUT_MS - 10_000,
      hostLeftAt: Date.now() - TIMEOUT_MS - 5_000,
    })
    expect(resumeDecision(await readHostedGame(host), host, Date.now())).toBe('delete')
    await assertSucceeds(db(PLAYER).ref(SESSION).remove())
    expect(resumeDecision(await readHostedGame(host), host, Date.now())).toBe('forget')
  })

  test('fin de partie sans choix en cours, app fermée : podium gardé, pas d’absence affichée, rien à reprendre', OFFLINE_TEST_TIMEOUT, async () => {
    const host = nextHost()
    await seedSession({ hostUid: host, status: 'ended', phaseEndsAt: 0 })
    const hostLeftAt = await disconnectHost(host)
    const seen = await readPublicSession(PLAYER)
    expect(seen.hostLeftAt).toBe(hostLeftAt)
    expect(isHostAway(seen)).toBe(false)
    expect(resumeDecision(await readHostedGame(host), host, Date.now())).toBe('forget')
  })

  test('cas B : départ du salon noté par l’app de l’hôte → absence affichée, reprise, retour accepté', async () => {
    const host = nextHost()
    await seedSession({ hostUid: host, status: 'lobby', phaseEndsAt: 0 })
    // Même écriture que markHostLeft : onDisconnect annulé, heure du serveur.
    await assertSucceeds(db(host).ref(SESSION).onDisconnect().cancel())
    await assertSucceeds(db(host).ref(SESSION).update({ hostLeftAt: SERVER_TIME }))
    expect(isHostAway(await readPublicSession(PLAYER))).toBe(true)
    await assertFails(db(PLAYER).ref(`${SESSION}/hostLeftAt`).remove())
    await assertFails(db(PLAYER).ref(SESSION).remove())
    expect(resumeDecision(await readHostedGame(host), host, Date.now())).toBe('resume')
    const current = (await readAsAdmin(SESSION)) as Session
    await assertSucceeds(db(host).ref(SESSION).update(hostReturnUpdate(current) ?? {}))
    expect(await readAsAdmin(`${SESSION}/hostLeftAt`)).toBeNull()
    expect(await readAsAdmin(`${SESSION}/status`)).toBe('lobby')
  })

  test('cas B, app fermée au salon : l’onDisconnect suffit, absence affichée', OFFLINE_TEST_TIMEOUT, async () => {
    const host = nextHost()
    await seedSession({ hostUid: host, status: 'lobby', phaseEndsAt: 0 })
    await disconnectHost(host)
    expect(isHostAway(await readPublicSession(OTHER))).toBe(true)
  })

  test('cas C : nouveau jeu lancé, départ confirmé → pause et absence, reprise, retour en pause', async () => {
    const host = nextHost()
    await seedSession({ hostUid: host, status: 'question' })
    let current = (await readAsAdmin(SESSION)) as Session
    await assertSucceeds(db(host).ref(SESSION).update(pauseUpdate(current, Date.now()) ?? {}))
    await assertSucceeds(db(host).ref(SESSION).update({ hostLeftAt: SERVER_TIME }))
    const seen = await readPublicSession(PLAYER)
    expect(seen.status).toBe('paused')
    expect(isHostAway(seen)).toBe(true)
    expect(resumeDecision(await readHostedGame(host), host, Date.now())).toBe('resume')
    current = (await readAsAdmin(SESSION)) as Session
    await assertSucceeds(db(host).ref(SESSION).update(hostReturnUpdate(current) ?? {}))
    expect(await readAsAdmin(`${SESSION}/status`)).toBe('paused')
    expect(await readAsAdmin(`${SESSION}/hostLeftAt`)).toBeNull()
  })
})
