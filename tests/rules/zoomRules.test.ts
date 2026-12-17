// Règles du jeu d'image dézoomée (spec 23) sur l'émulateur : qui lit l'image, attaques d'un joueur, annulation,
// interrupteur, parties complètes écrites par le vrai moteur de l'hôte.
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import firebase from 'firebase/compat/app'
import 'firebase/compat/database'
import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest'

import { DEFAULT_SESSION_SETTINGS, ZOOM_ENABLED_PATH } from '../../shared/constants'
import { changeGameUpdate, imageCancelUpdate, launchUpdate, pauseUpdate, resumeUpdate, transitionUpdate, type SessionUpdate } from '../../shared/hostEngine'
import { PUBLIC_SESSION_FIELDS, TV_SESSION_FIELDS, withStoredDefaults } from '../../shared/publicFields'
import { blindTestSwitch, gameAccess, gameTileState, settingsForGameType } from '../../shared/quizCatalog'
import { createStatsRecorder, startStatsEvent } from '../../shared/stats'
import type { Session, SessionSettings } from '../../shared/types'
import { imageProgress, tvImagesFor } from '../../shared/zoomGame'
import { HOST, makeSession, OTHER, player, PLAYER } from '../unit/engineFixtures'
import { ZOOM_QUESTIONS } from '../unit/zoomFixtures'

const PROJECT_ID = 'demo-quiz-in-zoom'
const SESSION = 'sessions/K7PX'
const TV = 'tv-uid'
const SERVER_TIME = firebase.database.ServerValue.TIMESTAMP
const SETTINGS: SessionSettings = { ...settingsForGameType(DEFAULT_SESSION_SETTINGS, 'zoom'), questionCount: 10 }
const ANSWER = ZOOM_QUESTIONS[0].options[ZOOM_QUESTIONS[0].correctIndex]
const PLAYERS = { [PLAYER]: player('Léa'), [OTHER]: player('Tom', { avatar: '🐼' }) }

let env: RulesTestEnvironment

function db(uid: string | null) {
  return (uid === null ? env.unauthenticatedContext() : env.authenticatedContext(uid)).database()
}

async function admin<T>(run: (root: firebase.database.Reference) => Promise<T>): Promise<T> {
  let result: T | undefined
  await env.withSecurityRulesDisabled(async (context) => {
    result = await run(context.database().ref())
  })
  return result as T
}

const read = async (): Promise<Session> => withStoredDefaults((await admin((root) => root.child(SESSION).once('value'))).val() as Session)

// Question en cours depuis 5 s : image et suivante envoyées à la TV, propositions publiées.
function asking(overrides: Partial<Session> = {}): Session {
  const { text, options, difficulty } = ZOOM_QUESTIONS[0]
  return makeSession({
    status: 'question',
    settings: SETTINGS,
    questionCount: 10,
    players: PLAYERS,
    phaseStartedAt: Date.now() - 5_000,
    phaseEndsAt: Date.now() + 15_000,
    currentQuestion: { text, options, difficulty, timeLimit: 20 },
    questionRefs: ZOOM_QUESTIONS.map((question) => `blur-1/${question.id}`),
    tvImages: tvImagesFor(ZOOM_QUESTIONS, [0, 1], 10),
    tvPresence: { [TV]: true },
    ...overrides,
  })
}

const seed = (session: Session, enabled: unknown = true) => admin((root) => root.set({ config: { zoomEnabled: enabled }, sessions: { K7PX: session } }))

// Réponse d'un joueur, comme l'application : answers et answeredBy ensemble.
const answer = (uid: string, index: number, value: unknown, extra: Record<string, unknown> = {}) =>
  db(uid).ref(SESSION).update({ [`answers/${index}/${uid}`]: { value, submittedAt: SERVER_TIME, ...extra }, [`answeredBy/${index}/${uid}`]: true })

const write = (update: SessionUpdate | null) => {
  if (!update) throw new Error('aucune écriture')
  return assertSucceeds(db(HOST).ref(SESSION).update(update))
}

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    database: { host: '127.0.0.1', port: 9000, rules: readFileSync(new URL('../../database.rules.json', import.meta.url), 'utf8') },
  })
})
beforeEach(() => env.clearDatabase())
afterAll(() => env.cleanup())

describe('Blur : qui lit l’image', () => {
  test('la TV présente et l’hôte la lisent ; ni un joueur, ni un inconnu, ni un visiteur sans compte', async () => {
    await seed(asking())
    expect(TV_SESSION_FIELDS).toContain('tvImages')
    for (const path of ['tvImages', 'tvImages/0', 'tvImages/0/full']) {
      await assertSucceeds(db(TV).ref(`${SESSION}/${path}`).once('value'))
      await assertSucceeds(db(HOST).ref(`${SESSION}/${path}`).once('value'))
      for (const uid of [PLAYER, OTHER, 'inconnu', null]) await assertFails(db(uid).ref(`${SESSION}/${path}`).once('value'))
    }
  })

  test('TV qui a perdu sa présence : refusée', async () => {
    await seed(asking())
    await assertSucceeds(db(TV).ref(`${SESSION}/tvPresence/${TV}`).remove())
    await assertFails(db(TV).ref(`${SESSION}/tvImages`).once('value'))
  })

  test('l’hôte seul écrit les images ; adresse qui donnerait la réponse, champ ou valeur inconnus : refusés', async () => {
    await seed(asking())
    const image = tvImagesFor(ZOOM_QUESTIONS, [0], 1)[0]
    const ref = db(HOST).ref(`${SESSION}/tvImages/0`)
    await assertSucceeds(ref.set(image))
    for (const uid of [PLAYER, TV]) await assertFails(db(uid).ref(`${SESSION}/tvImages/0`).set(image))
    const refused = [
      { ...image, full: 'https://images.test/tour-eiffel.webp' },
      { ...image, full: image.full.replace('https', 'http') },
      { ...image, title: ANSWER },
      { ...image, zoom: 4 },
      { ...image, focusX: 1.2 },
      { ...image, detailArea: { x: 0, y: 0, width: 1 } },
    ]
    for (const value of refused) await assertFails(ref.set(value))
  })

  test('les quatre autres jeux n’ont jamais d’image', async () => {
    for (const answerMode of ['choice', 'free', 'bluff', 'draw'] as const) {
      await seed(asking({ settings: { answerMode, speedBonus: false, control: false, teams: false } }))
      await assertFails(db(HOST).ref(`${SESSION}/tvImages/1`).set(tvImagesFor(ZOOM_QUESTIONS, [1], 2)[1]))
      await assertFails(db(HOST).ref(`${SESSION}/cancelledImages/0`).set(true))
    }
  })
})

describe('Blur : attaques d’un joueur', () => {
  test('lire la bonne réponse avant la révélation : rien dans la partie ne la donne', async () => {
    await seed(asking({ answers: { 0: { [OTHER]: { value: 1, submittedAt: 1 } } }, streakBefore: { [OTHER]: 2 } }))
    for (const path of ['', '/questionRefs', '/answers', '/answers/0', `/answers/0/${OTHER}`, '/tvImages', '/streakBefore']) {
      await assertFails(db(PLAYER).ref(SESSION + path).once('value'))
    }
    // Tout ce que le joueur a le droit de lire : ni adresse d'image, ni crédit, ni bonne réponse désignée.
    const visible: Record<string, unknown> = {}
    for (const field of PUBLIC_SESSION_FIELDS) visible[field] = (await assertSucceeds(db(PLAYER).ref(`${SESSION}/${field}`).once('value'))).val()
    const text = JSON.stringify(visible)
    expect(text).not.toContain('.webp')
    expect(text).not.toContain(ZOOM_QUESTIONS[0].image.credit.title)
    expect(text).not.toContain('correct')
    expect(text.split(ANSWER)).toHaveLength(2) // une seule fois : parmi les quatre propositions
    expect(visible.reveal).toBeNull()
  })

  test('se déclarer TV, changer d’hôte ou lancer l’interrupteur : refusé', async () => {
    await seed(asking(), false)
    await assertFails(db(PLAYER).ref(`${SESSION}/tvPresence/${PLAYER}`).set(true))
    await assertFails(db(PLAYER).ref(`${SESSION}/hostUid`).set(PLAYER))
    await assertFails(db(PLAYER).ref(ZOOM_ENABLED_PATH).set(true))
  })

  test('compte déclaré TV avant de s’inscrire : une fois joueur, il ne lit plus l’image', async () => {
    const lobby = asking({ status: 'lobby', players: { [OTHER]: player('Tom') } })
    await seed(JSON.parse(JSON.stringify(lobby)))
    await assertSucceeds(db(PLAYER).ref(`${SESSION}/tvPresence/${PLAYER}`).set(true))
    await assertSucceeds(db(PLAYER).ref(`${SESSION}/players/${PLAYER}`).update({ name: 'Léa', avatar: '🦊', connected: true }))
    await assertFails(db(PLAYER).ref(`${SESSION}/tvImages`).once('value'))
  })

  test('répondre après la fin du temps : refusé (au-delà de la seconde laissée au réseau)', async () => {
    await seed(asking({ phaseStartedAt: Date.now() - 22_000, phaseEndsAt: Date.now() - 1_500 }))
    await assertFails(answer(PLAYER, 0, 1))
  })

  test('répondre hors de la question (révélation, pause, image suivante, image annulée) : refusé', async () => {
    for (const status of ['starting', 'reveal', 'scores', 'paused'] as const) {
      await seed(asking({ status, pausedFrom: 'question' }))
      await assertFails(answer(PLAYER, 0, 1))
    }
    await seed(asking())
    await assertFails(answer(PLAYER, 1, 1))
  })

  test('répondre deux fois, changer ou effacer sa réponse, répondre pour un autre : refusé', async () => {
    await seed(asking())
    await assertSucceeds(answer(PLAYER, 0, 2))
    await assertFails(answer(PLAYER, 0, 1))
    await assertFails(db(PLAYER).ref(`${SESSION}/answers/0/${PLAYER}/value`).set(1))
    await assertFails(db(PLAYER).ref(`${SESSION}/answers/0/${PLAYER}`).remove())
    await assertFails(db(PLAYER).ref(`${SESSION}/answers/0/${OTHER}`).set({ value: 2, submittedAt: SERVER_TIME }))
    expect((await read()).answers?.[0][PLAYER].value).toBe(2)
  })

  test('mentir sur l’heure ou se donner des points : refusé', async () => {
    await seed(asking())
    await assertFails(answer(PLAYER, 0, 1, { submittedAt: Date.now() - 4_000 }))
    for (const extra of [{ points: 1000 }, { fullPoints: 1000 }, { correct: true }, { bonus: 1 }]) await assertFails(answer(PLAYER, 0, 1, extra))
    for (const [path, value] of [
      [`players/${PLAYER}/score`, 9_999],
      [`players/${PLAYER}/streak`, 9],
      [`players/${PLAYER}/rank`, 1],
      [`answers/0/${PLAYER}/fullPoints`, 1000],
      [`streakBefore/${PLAYER}`, 9],
      ['teams/pink', { score: 9_999, rank: 1 }],
      ['teamPoints/0/pink', 1000],
      ['reveal', { correctAnswer: ANSWER, results: { [PLAYER]: { correct: true, points: 1000 } } }],
      ['reveal/teamErrors/cyan', 3],
    ] as const) await assertFails(db(PLAYER).ref(`${SESSION}/${path}`).set(value))
  })

  test('changer le nombre d’images, annuler une image, changer l’étape ou les réglages : refusé', async () => {
    for (const status of ['question', 'reveal', 'scores'] as const) {
      await seed(asking({ status }))
      await assertFails(db(PLAYER).ref(`${SESSION}/questionCount`).set(11))
      await assertFails(db(PLAYER).ref(`${SESSION}/settings/questionCount`).set(20))
      await assertFails(db(PLAYER).ref(`${SESSION}/cancelledImages/0`).set(true))
      await assertFails(db(PLAYER).ref(SESSION).update({ questionCount: 11, 'cancelledImages/0': true }))
      await assertFails(db(PLAYER).ref(`${SESSION}/status`).set('ended'))
    }
  })

  test('LIMITE CONNUE, la même pour tous les jeux : le catalogue questions/ est lisible par tout compte connecté', async () => {
    await admin((root) => root.child('questions/blur-1/0').set({ text: 'Quelle est cette image ?' }))
    await assertSucceeds(db(PLAYER).ref('questions/blur-1').once('value'))
    await assertFails(db(null).ref('questions/blur-1').once('value'))
    await assertFails(db(PLAYER).ref('questions/blur-1/0/text').set('X'))
  })
})

describe('Blur : annulation, crédit et mauvaises lettres', () => {
  test('crédit et mauvaises lettres : refusés pendant la question, lus par tous à la révélation', async () => {
    const credit = ZOOM_QUESTIONS[0].image.credit
    const reveal = { correctAnswer: ANSWER, image: credit, teamErrors: { pink: 0, cyan: 3 } }
    await seed(asking())
    await assertFails(db(HOST).ref(`${SESSION}/reveal`).set(reveal))
    await seed(asking({ status: 'reveal' }))
    await assertSucceeds(db(HOST).ref(`${SESSION}/reveal`).set(reveal))
    for (const uid of [PLAYER, TV]) expect((await db(uid).ref(`${SESSION}/reveal`).once('value')).val()).toMatchObject(reveal)
    for (const bad of [{ ...reveal, teamErrors: { pink: 4 } }, { ...reveal, teamErrors: { bleu: 1 } }, { ...reveal, image: { ...credit, sourceUrl: 'javascript:1' } }, { ...reveal, image: { title: 'T' } }, { ...reveal, image: { ...credit, shortTitle: '' } }, { ...reveal, image: { ...credit, shortTitle: 'x'.repeat(141) } }]) {
      await assertFails(db(HOST).ref(`${SESSION}/reveal`).set(bad))
    }
    // Titre court, facultatif.
    await assertSucceeds(db(HOST).ref(`${SESSION}/reveal`).set({ ...reveal, image: { ...credit, shortTitle: 'La Ronde de nuit' } }))
  })

  test('images annulées : lues par tous ; nombre d’images + 1 seulement avec l’annulation de l’image en cours', async () => {
    await seed(asking({ status: 'reveal' }))
    const ref = db(HOST).ref(SESSION)
    await assertFails(ref.update({ questionCount: 11 }))
    await assertFails(ref.update({ questionCount: 12, 'cancelledImages/0': true }))
    await assertFails(ref.update({ questionCount: 9, 'cancelledImages/0': true }))
    await assertFails(ref.update({ questionCount: 11, 'cancelledImages/3': true }))
    await assertFails(ref.update({ 'cancelledImages/0': false }))
    await assertSucceeds(ref.update({ questionCount: 11, 'cancelledImages/0': true }))
    // La même annulation ne sert pas deux fois.
    await assertFails(ref.update({ questionCount: 12, 'cancelledImages/0': true }))
    for (const uid of [PLAYER, TV]) await assertSucceeds(db(uid).ref(`${SESSION}/cancelledImages`).once('value'))
    await assertFails(db(null).ref(`${SESSION}/cancelledImages`).once('value'))
  })
})

describe('Blur : interrupteur config/zoomEnabled', () => {
  const lobby = () => asking({ status: 'lobby', currentQuestion: null as never, questionCount: null as never, tvImages: null as never })

  test('ouvert seulement si la valeur est exactement true : création, choix du jeu et lancement', async () => {
    for (const [value, isOpen] of [[true, true], [false, false], ['true', false], [1, false], [null, false]] as const) {
      const check = isOpen ? assertSucceeds : assertFails
      // Création d'une partie.
      await admin((root) => root.set({ config: { zoomEnabled: value, drawEnabled: true } }))
      await check(db(HOST).ref(SESSION).set({ hostUid: HOST, quizId: 'blur-1', status: 'lobby', settings: SETTINGS }))
      // « Changer de jeu » depuis un quiz.
      await seed(asking({ status: 'ended', settings: { answerMode: 'choice', speedBonus: true, control: false, teams: false } }), value)
      await check(db(HOST).ref(SESSION).update({ status: 'lobby', quizId: 'blur-1', settings: SETTINGS }))
      // Jeu fermé pendant que l'hôte est au salon : lancement refusé, par le moteur et par les règles.
      await seed(lobby(), value)
      const launch = launchUpdate(await read(), ZOOM_QUESTIONS, Date.now(), undefined, undefined, undefined, false, blindTestSwitch({ kind: 'ready', value }, null) === true)
      expect(launch.ok).toBe(isOpen)
      await check(db(HOST).ref(SESSION).update({ status: 'starting', questionCount: 10 }))
      // Accueil et accès direct au catalogue.
      const zoom = blindTestSwitch({ kind: 'ready', value }, null)
      expect(gameTileState('zoom', { blindTest: null, draw: null, zoom })).toBe(isOpen ? 'open' : 'soon')
      expect(gameAccess('zoom', { blindTest: null, draw: null, zoom })).toBe(isOpen ? 'open' : 'closed')
    }
  })

  test('fermé en pleine partie : elle va jusqu’au bout, annulation comprise ; la suivante est refusée', async () => {
    await seed(asking())
    await admin((root) => root.child(ZOOM_ENABLED_PATH).set(false))
    let cancelled = false
    for (let guard = 0; guard < 80 && (await read()).status !== 'ended'; guard++) {
      const session = await read()
      if (session.status === 'question' && session.currentIndex === 3 && !cancelled) {
        cancelled = true
        await write(imageCancelUpdate(session, ZOOM_QUESTIONS, Date.now()))
        continue
      }
      await write(transitionUpdate(session, ZOOM_QUESTIONS, { status: session.status, currentIndex: session.currentIndex }, Date.now()))
    }
    const ended = await read()
    expect([ended.status, ended.currentIndex, ended.questionCount]).toEqual(['ended', 10, 11])
    // Rejouer sur le même code : retour au salon possible, lancement refusé.
    await write(changeGameUpdate(ended, ended.quizId, ended.settings, Date.now(), ended.questionRefs))
    await assertFails(db(HOST).ref(SESSION).update({ status: 'starting', questionCount: 10 }))
  }, 60_000)

  test('vrai chemin des statistiques : chaque écriture d’une partie est acceptée par les règles', async () => {
    await seed(asking({ status: 'lobby', currentQuestion: null as never, questionCount: null as never, tvImages: null as never }))
    await admin((root) => root.child('quizzes/blur-1').set({ title: 'Blur' }))
    const writes: Promise<unknown>[] = []
    const stats = createStatsRecorder({
      isEnabled: async () => true,
      write: (paths) => {
        const sent = assertSucceeds(db(HOST).ref('stats').update(Object.fromEntries(paths.map((path) => [path, firebase.database.ServerValue.increment(1)]))))
        writes.push(sent)
        return sent as Promise<void>
      },
    })
    const launched = launchUpdate(await read(), ZOOM_QUESTIONS, Date.now(), undefined, undefined, undefined, false, true)
    if (!launched.ok) throw new Error(launched.reason)
    stats.gameStart('K7PX', await read(), ZOOM_QUESTIONS, Date.now())
    await assertSucceeds(db(HOST).ref(SESSION).update(launched.update))
    for (let guard = 0; guard < 80 && (await read()).status !== 'ended'; guard++) {
      const session = await read()
      if (session.status === 'question') {
        session.answers = { ...session.answers, [session.currentIndex]: { [PLAYER]: { value: 1, submittedAt: session.phaseStartedAt }, [OTHER]: { value: 2, submittedAt: session.phaseStartedAt } } }
        await admin((root) => root.child(`${SESSION}/answers`).set(session.answers))
      }
      const changes = transitionUpdate(session, ZOOM_QUESTIONS, { status: session.status, currentIndex: session.currentIndex }, Date.now())!
      stats.transition('K7PX', session, changes, ZOOM_QUESTIONS, Date.now())
      await assertSucceeds(db(HOST).ref(SESSION).update(changes))
    }
    await new Promise((resolve) => setTimeout(resolve, 50))
    await Promise.all(writes)
    const zoom = (await admin((root) => root.child('stats/modes/zoom').once('value'))).val()
    expect(zoom).toMatchObject({ started: 1, completed: 1, images: 10, correct: 10, wrong: 10 })
  }, 60_000)

  test('lisible connecté, jamais modifiable ; une partie déjà lancée continue si le jeu est fermé', async () => {
    await seed(asking(), false)
    expect((await assertSucceeds(db(PLAYER).ref(ZOOM_ENABLED_PATH).once('value'))).val()).toBe(false)
    for (const uid of [HOST, PLAYER, TV]) await assertFails(db(uid).ref(ZOOM_ENABLED_PATH).set(true))
    await write(transitionUpdate(await read(), ZOOM_QUESTIONS, { status: 'question', currentIndex: 0 }, Date.now()))
    expect((await read()).status).toBe('reveal')
  })
})

test('Blur, statistiques : compteurs zoom + 1 seulement, jamais lus par un joueur', async () => {
  await seed(asking())
  const plusOne = firebase.database.ServerValue.increment(1)
  for (const path of ['modes/zoom/started', 'modes/zoom/completed', 'modes/zoom/reached/0', 'modes/zoom/reached/21', 'modes/zoom/images', 'modes/zoom/correct', 'modes/zoom/wrong']) {
    await assertSucceeds(db(HOST).ref(`stats/${path}`).set(plusOne))
    await assertFails(db(HOST).ref(`stats/${path}`).set(50))
    await assertFails(db(PLAYER).ref(`stats/${path}`).once('value'))
  }
  // Compteurs d'images réservés à Blur ; aucun autre nom.
  for (const path of ['modes/quiz/images', 'modes/bluff/correct', 'modes/draw/wrong', 'modes/zoom/cancelled', 'modes/zoom/images/0']) {
    await assertFails(db(HOST).ref(`stats/${path}`).set(plusOne))
  }
  expect(JSON.stringify(startStatsEvent(asking({ status: 'lobby' }), ZOOM_QUESTIONS, Date.now()))).toContain('zoom')
})

describe('Blur : parties complètes, écrites par le vrai moteur et lues par la TV', () => {
  // Joue jusqu'à la fin ; act : ce que fait l'hôte ou un joueur à chaque étape.
  async function play(start: Session, act: (session: Session) => Promise<void>) {
    await seed(JSON.parse(JSON.stringify(start)))
    const launched = launchUpdate(await read(), ZOOM_QUESTIONS, Date.now(), undefined, undefined, undefined, false, true)
    if (!launched.ok) throw new Error(launched.reason)
    await write(launched.update)
    for (let guard = 0; guard < 120; guard++) {
      const session = await read()
      if (session.status === 'ended') return session
      await act(session)
      const now = await read()
      await write(transitionUpdate(now, ZOOM_QUESTIONS, { status: now.status, currentIndex: now.currentIndex }, Date.now()))
    }
    throw new Error('partie sans fin')
  }
  const start = (settings: SessionSettings, players: Session['players']): Session =>
    makeSession({ settings, players, tvPresence: { [TV]: true }, questionRefs: ZOOM_QUESTIONS.map((question) => `blur-1/${question.id}`) })

  test('solo : réponses des téléphones, pause et reprise, annulation après la révélation, Changer de jeu', async () => {
    const ended = await play(start(SETTINGS, PLAYERS), async (session) => {
      const index = session.currentIndex
      if (session.status === 'question') {
        // La TV lit l'image en cours ; jamais la suivante avant la révélation, jamais un joueur.
        const images = (await assertSucceeds(db(TV).ref(`${SESSION}/tvImages`).once('value'))).val()
        expect(images[index].full).toBe(ZOOM_QUESTIONS[index].image.full)
        await assertFails(db(PLAYER).ref(`${SESSION}/tvImages`).once('value'))
        await assertSucceeds(answer(PLAYER, index, 1))
        await assertSucceeds(answer(OTHER, index, 0))
        if (index === 1) {
          await write(pauseUpdate(await read(), Date.now()))
          await assertFails(answer(PLAYER, index, 1))
          await write(resumeUpdate(await read(), Date.now() + 60_000))
          expect((await read()).answers?.[index][PLAYER].fullPoints).toBeGreaterThan(900)
        }
      }
      if (session.status === 'reveal' && index === 2) {
        await write(imageCancelUpdate(session, ZOOM_QUESTIONS, Date.now()))
        expect((await read()).questionCount).toBe(11)
      }
    })
    expect(imageProgress(ended)).toEqual({ number: 10, total: 10 })
    expect(ended.players[PLAYER].streak).toBe(10)
    expect(ended.players[OTHER].score).toBe(0)
    expect(ended.tvImages).toBeUndefined()
    await write(changeGameUpdate(ended, 'quiz-2', { answerMode: 'choice', speedBonus: true, control: false, teams: false }, Date.now()))
    const lobby = await read()
    expect([lobby.status, lobby.cancelledImages, lobby.streakBefore, lobby.settings.images]).toEqual(['lobby', undefined, undefined, undefined])
  }, 60_000)

  test('équipes (5 contre 2) : mauvaises lettres, texte envoyé par un tricheur, annulations pendant la question et la pause', async () => {
    const pink = ['p1', 'p2', 'p3', 'p4', 'p5']
    const players = {
      ...Object.fromEntries(pink.map((id) => [id, player(id, { team: 'pink' })])),
      c1: player('c1', { team: 'cyan' }),
      c2: player('c2', { team: 'cyan' }),
    }
    const ended = await play(start({ ...SETTINGS, teams: true, teamCount: 2, teamMode: 'host' }, players), async (session) => {
      const index = session.currentIndex
      if (session.status === 'reveal' && session.cancelledImages?.[index] !== true) expect(session.reveal?.teamErrors).toEqual({ pink: 2, cyan: 0 })
      if (session.status !== 'question') return
      for (const [id, value] of [['p1', 1], ['p2', 2], ['p3', 2], ['p4', 3], ['p5', 'triche'], ['c1', 1]] as const) await assertSucceeds(answer(id, index, value))
      // Déconnexion après l'envoi.
      if (index === 0) await assertSucceeds(db('p1').ref(`${SESSION}/players/p1/connected`).set(false))
      if (index === 4) await write(imageCancelUpdate(await read(), ZOOM_QUESTIONS, Date.now()))
      if (index === 6) {
        await write(pauseUpdate(await read(), Date.now()))
        await write(imageCancelUpdate(await read(), ZOOM_QUESTIONS, Date.now()))
        expect(await read()).toMatchObject({ status: 'paused', pausedFrom: 'reveal', questionCount: 12 })
        await write(resumeUpdate(await read(), Date.now()))
      }
    })
    expect(imageProgress(ended)).toEqual({ number: 10, total: 10 })
    expect(ended.teams!.cyan!.score).toBeGreaterThan(ended.teams!.pink!.score)
    expect(ended.teams!.pink!.score).toBeGreaterThan(4_000)
    expect(ended.teams!.pink!.score).toBeLessThanOrEqual(5_000)
  }, 60_000)
})
