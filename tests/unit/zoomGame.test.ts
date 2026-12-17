// Image dézoomée (spec 23) : points, équipes, pause, annulation, tirage, et parties complètes par le moteur.
import { describe, expect, test } from 'vitest'

import { DEFAULT_SESSION_SETTINGS } from '../../shared/constants'
import { hostControls, imageCancelUpdate, launchUpdate, pauseUpdate, resumeUpdate, transitionUpdate, type SessionUpdate } from '../../shared/hostEngine'
import { settingsForGameType } from '../../shared/quizCatalog'
import { parseQuizSummary, parseZoomQuestions } from '../../shared/quizValidation'
import type { Session, SessionSettings } from '../../shared/types'
import { mustNoteCrop } from '../../shared/zoom'
import { drawZoomGame, imageCountFor, imageProgress, nextImageProgress, parseTvImages, tvImagesFor, zoomPoints } from '../../shared/zoomGame'
import { makeQuestion, makeSession, player } from './engineFixtures'
import { ZOOM_QUESTIONS, zoomImage } from './zoomFixtures'

const QUESTIONS = ZOOM_QUESTIONS
const SETTINGS: SessionSettings = { ...settingsForGameType(DEFAULT_SESSION_SETTINGS, 'zoom'), questionCount: 10 }
const START = 1_000_000

function apply(session: Session, update: SessionUpdate | null): Session {
  if (!update) throw new Error('aucune écriture')
  // Comme la base : un chemin et son parent dans la même écriture sont refusés.
  const paths = Object.keys(update)
  for (const path of paths) if (paths.some((other) => path.startsWith(`${other}/`))) throw new Error(`chemins en conflit : ${path}`)
  const next = structuredClone(session) as unknown as Record<string, unknown>
  for (const [path, value] of Object.entries(update)) {
    if (value === undefined) throw new Error(`undefined : ${path}`)
    const keys = path.split('/')
    let node = next
    for (const key of keys.slice(0, -1)) node = (node[key] ??= {}) as Record<string, unknown>
    if (value === null) delete node[keys.at(-1)!]
    else node[keys.at(-1)!] = structuredClone(value)
  }
  return next as unknown as Session
}

const step = (session: Session, now: number, questions = QUESTIONS) =>
  apply(session, transitionUpdate(session, questions, { status: session.status, currentIndex: session.currentIndex }, now))

// Réponses : joueur → [lettre, secondes].
function answer(session: Session, answers: Record<string, [number, number]>): Session {
  return apply(session, Object.fromEntries(Object.entries(answers).map(([id, [value, s]]) => [`answers/${session.currentIndex}/${id}`, { value, submittedAt: session.phaseStartedAt + s * 1000 }])))
}

function launch(players: Session['players'], settings = SETTINGS, questions = QUESTIONS): Session {
  const lobby = makeSession({ settings, players, tvPresence: { tv: true } })
  const result = launchUpdate(lobby, questions, START, undefined, undefined, undefined, false, true)
  if (!result.ok) throw new Error(result.reason)
  return apply(lobby, result.update)
}
const SOLO = { a: player('Anna'), b: player('Ben') }
const question = (session: Session, now = START + 3_000) => step(session, now)

test('crédit : le recadrage est signalé en CC BY seulement', () => {
  expect(mustNoteCrop({ license: 'CC-BY-2.0', modified: true })).toBe(true)
  expect(mustNoteCrop({ license: 'CC-BY-4.0' })).toBe(false)
  for (const license of ['CC0-1.0', 'PDM-1.0']) expect(mustNoteCrop({ license, modified: true })).toBe(false)
})

describe('points et pause', () => {
  test('1 000 à 100 selon le temps', () => {
    expect([0, 2, 5, 10, 15, 20, 21, -1].map((s) => zoomPoints(s * 1000, 20_000))).toEqual([1000, 910, 775, 550, 325, 100, 100, 1000])
  })

  test('une pause ne fait jamais gagner de points, même deux pauses', () => {
    let session = answer(question(launch(SOLO)), { a: [1, 10] })
    for (let count = 0; count < 2; count++) {
      const pausedAt = session.phaseStartedAt + 12_000
      session = apply(session, pauseUpdate(session, pausedAt))
      session = apply(session, resumeUpdate(session, pausedAt + 60_000))
    }
    session = answer(session, { b: [1, 15] })
    const reveal = step(session, session.phaseEndsAt).reveal!
    expect(reveal.results).toEqual({ a: { correct: true, points: 550 }, b: { correct: true, points: 325 } })
  })
})

test('équipe : un texte envoyé par un tricheur n’est pas une lettre, les points ne deviennent jamais négatifs', () => {
  const ids = ['p1', 'p2', 'p3', 'p4', 'p5']
  const players = { ...Object.fromEntries(ids.map((id) => [id, player(id, { team: 'pink' })])), c1: player('c1', { team: 'cyan' }), c2: player('c2', { team: 'cyan' }) }
  const session = question(launch(players, { ...SETTINGS, teams: true, teamCount: 2 }))
  const texts = Object.fromEntries(ids.slice(1).map((id) => [`answers/0/${id}`, { value: `texte ${id}`, submittedAt: session.phaseStartedAt }]))
  const reveal = step(apply(answer(session, { p1: [1, 0] }), texts), START + 30_000)
  expect(reveal.teamPoints![0]).toEqual({ pink: 1000, cyan: 0 })
  expect(reveal.reveal!.teamErrors!.pink).toBe(0)
})

describe('lancement, lecture, tirage', () => {
  test('refusé sans interrupteur, sans TV ou sans assez d’images', () => {
    const lobby = makeSession({ settings: SETTINGS, players: SOLO, tvPresence: { tv: true } })
    const refusal = (session: Session, questions = QUESTIONS, enabled = true) => launchUpdate(session, questions, START, undefined, undefined, undefined, false, enabled)
    expect(refusal(lobby, QUESTIONS, false)).toEqual({ ok: false, reason: 'zoomDisabled' })
    expect(refusal(makeSession({ settings: SETTINGS, players: SOLO }))).toEqual({ ok: false, reason: 'tvMissing' })
    expect(refusal(lobby, QUESTIONS.slice(0, 9))).toEqual({ ok: false, reason: 'notEnoughImages' })
  })

  test('images mal formées ignorées ; type de jeu inconnu toujours ignoré', () => {
    const bad = { ...QUESTIONS[0], image: { ...zoomImage(0), full: 'https://images.test/tour-eiffel.webp' } }
    expect(parseZoomQuestions([QUESTIONS[0], bad, makeQuestion(1)])).toMatchObject({ valid: [{ id: 'q-0' }], ignoredCount: 2 })
    expect(parseQuizSummary({ title: 'T', theme: 'Sport', gameType: 'inconnu', language: 'fr', difficulty: 1, difficultyLabel: 'Facile', questionCount: 10, estimatedMinutes: 5 })).toBeNull()
  })

  test('10, 15 ou 20 images ; un thème seul : 10 au plus et aucune réserve ; jamais de doublon', () => {
    const candidates = ['Sport', 'Histoire'].flatMap((theme) => Array.from({ length: 10 }, (_, i) => ({ ref: `${theme}/${i}`, theme, level: 'easy' as const })))
    expect([imageCountFor(20, 10), imageCountFor(15, 20), imageCountFor(10, 9)]).toEqual([10, 15, null])
    expect(drawZoomGame(candidates, ['Sport'], 10, {})?.refs).toHaveLength(10)
    expect(drawZoomGame(candidates, ['Sport'], 15, {})).toBeNull()
    const two = drawZoomGame(candidates, ['Sport', 'Histoire'], 15, {})!
    expect([two.questionCount, two.refs.length, new Set(two.refs).size]).toEqual([15, 17, 17])
  })

  // Hasard reproductible : le test donne toujours le même résultat.
  function seededRandom(): () => number {
    let seed = 7
    return () => (seed = (seed * 16_807) % 2_147_483_647) / 2_147_483_647
  }

  test.each([[8, 10], [15, 10], [30, 20]])('« Mélange » de %i thèmes, %i images : parts égales, aucun thème favorisé', (themeCount, count) => {
    const themes = Array.from({ length: themeCount }, (_, index) => `Thème ${index + 1}`)
    const candidates = themes.flatMap((theme) => Array.from({ length: 10 }, (_, index) => ({ ref: `${theme}/${index}`, theme, level: 'easy' as const })))
    const random = seededRandom()
    const GAMES = 600
    const totals = new Map(themes.map((theme) => [theme, 0]))
    for (let game = 0; game < GAMES; game += 1) {
      const perGame = new Map(themes.map((theme) => [theme, 0]))
      for (const ref of drawZoomGame(candidates, themes, count, {}, random)!.refs.slice(0, count)) {
        const theme = ref.split('/')[0]
        perGame.set(theme, perGame.get(theme)! + 1)
        totals.set(theme, totals.get(theme)! + 1)
      }
      expect(Math.max(...perGame.values()) - Math.min(...perGame.values())).toBeLessThanOrEqual(1)
    }
    const expected = (GAMES * count) / themeCount
    for (const total of totals.values()) expect(Math.abs(total - expected) / expected).toBeLessThan(0.25)
  })
})

describe('partie complète', () => {
  test('solo : image annulée après la révélation, réserve jouée à la fin, image suivante préparée', () => {
    let session = launch(SOLO)
    expect(Object.keys(session.tvImages!)).toEqual(['0'])
    let now = START
    let shown = 0
    for (let guard = 0; guard < 100 && session.status !== 'ended'; guard++) {
      if (session.status === 'question') {
        shown++
        session = answer(session, { a: [1, 2], b: [0, 1] })
      }
      now += 30_000
      session = step(session, now)
      if (session.status !== 'reveal') continue
      const index = session.currentIndex
      expect(session.tvImages![index + 1] !== undefined).toBe(index + 1 < session.questionCount!)
      expect(JSON.stringify(session.tvImages)).not.toContain('Auteur')
      if (index === 3) {
        expect(session.players.a).toMatchObject({ score: 3640, streak: 4 })
        session = apply(session, imageCancelUpdate(session, QUESTIONS, now))
        expect(session.players.a).toMatchObject({ score: 2730, streak: 3 })
        expect(session).toMatchObject({ status: 'reveal', questionCount: 11 })
        expect(imageCancelUpdate(session, QUESTIONS, now)).toBeNull()
      }
    }
    expect(shown).toBe(11)
    expect(session.players.a.score).toBe(9100)
    expect(imageProgress(session)).toEqual({ number: 10, total: 10 })
    expect(session.tvImages).toBeUndefined()
  })

  test('équipe de 5 : mauvaises lettres distinctes, déconnexion après envoi, annulation', () => {
    const ids = ['p1', 'p2', 'p3', 'p4', 'p5']
    const players = { ...Object.fromEntries(ids.map((id) => [id, player(id, { team: 'pink' })])), c1: player('c1', { team: 'cyan' }), c2: player('c2', { team: 'cyan' }) }
    let session = question(launch(players, { ...SETTINGS, teams: true, teamCount: 2 }))
    session = answer(session, { p1: [1, 2], p2: [2, 3], p3: [2, 4], p4: [2, 5], p5: [3, 6], c1: [0, 1] })
    session = step(apply(session, { 'players/p1/connected': false }), START + 30_000)
    expect(session.teamPoints![0]).toEqual({ pink: 455, cyan: 0 })
    expect(session.reveal!.teamErrors).toEqual({ pink: 2, cyan: 1 })
    expect(session.players.p1.score).toBe(910)
    session = apply(session, imageCancelUpdate(session, QUESTIONS, START + 31_000))
    expect(session.teams).toEqual({ pink: { score: 0, rank: 1 }, cyan: { score: 0, rank: 1 } })
    expect(session.players.p1.score).toBe(0)
  })
})

describe('partie complète en équipes', () => {
  test('dix images, du lancement à la fin : frein, déconnexion après envoi, pause, deux annulations', () => {
    const pink = ['p1', 'p2', 'p3', 'p4', 'p5']
    const players = {
      ...Object.fromEntries(pink.map((id) => [id, player(id, { team: 'pink' })])),
      c1: player('c1', { team: 'cyan' }),
      c2: player('c2', { team: 'cyan' }),
    }
    let session = launch(players, { ...SETTINGS, teams: true, teamCount: 2 })
    let now = START
    // Points d'équipe attendus, image par image (0 : image annulée).
    const expected = { pink: 0, cyan: 0 }
    const played: number[] = []
    for (let guard = 0; guard < 200 && session.status !== 'ended'; guard++) {
      const index = session.currentIndex
      if (session.status === 'question') {
        played.push(index)
        // Rose : B à 2 s, quatre autres sur C, C, C et D. Cyan : d'accord sur B à 5 s.
        session = answer(session, { p1: [1, 2], p2: [2, 3], p3: [2, 4], p4: [2, 5], p5: [3, 6], c1: [1, 5], c2: [1, 8] })
        if (index === 1) session = apply(session, { 'players/p1/connected': false })
        if (index === 2) {
          const pausedAt = session.phaseStartedAt + 9_000
          session = apply(session, pauseUpdate(session, pausedAt))
          session = apply(session, resumeUpdate(session, pausedAt + 120_000))
          now = pausedAt + 120_000
        }
        if (index === 4) {
          session = apply(session, imageCancelUpdate(session, QUESTIONS, now))
          expect(session.status).toBe('reveal')
          expect(session.teams!.pink!.score).toBe(expected.pink)
          continue
        }
      }
      now = Math.max(now, session.phaseEndsAt) + 2_000
      const wasQuestion = session.status === 'question'
      session = step(session, now)
      if (wasQuestion) {
        expect(session.teamPoints![index]).toEqual({ pink: 455, cyan: 775 })
        expect(session.reveal!.teamErrors).toEqual({ pink: 2, cyan: 0 })
        expected.pink += 455
        expected.cyan += 775
      }
      // Annulée au classement : les points déjà comptés repartent.
      if (session.status === 'scores' && index === 6) {
        session = apply(session, imageCancelUpdate(session, QUESTIONS, now))
        expected.pink -= 455
        expected.cyan -= 775
        expect(session.status).toBe('scores')
      }
      if (session.status === 'scores') expect(session.teams).toEqual({ pink: { score: expected.pink, rank: 2 }, cyan: { score: expected.cyan, rank: 1 } })
    }
    expect(session.status).toBe('ended')
    expect(played).toEqual(Array.from({ length: 12 }, (_, index) => index))
    expect(imageProgress(session)).toEqual({ number: 10, total: 10 })
    expect(session.teams).toEqual({ pink: { score: 4550, rank: 2 }, cyan: { score: 7750, rank: 1 } })
    expect(session.players.p1).toMatchObject({ score: 9100, streak: 10 })
    expect(session.players.c2.score).toBe(6400)
    expect(session.players.p5).toMatchObject({ score: 0, streak: 0 })
  })
})

describe('annuler pendant la question ou la pause', () => {
  test('pendant la question, sans réserve : réponse montrée, séries intactes, une image de moins', () => {
    const ten = QUESTIONS.slice(0, 10)
    let session = answer(question(launch(SOLO, SETTINGS, ten)), { a: [1, 1] })
    session = apply(session, { 'players/a/streak': 4 })
    expect(hostControls(session).canCancelImage).toBe(true)
    session = apply(session, imageCancelUpdate(session, ten, START + 5_000))
    expect(session).toMatchObject({ status: 'reveal', questionCount: 10, reveal: { results: {} }, players: { a: { score: 0, streak: 4 } } })
    expect(imageProgress(session).total).toBe(9)
  })

  test('en pause : la partie reste en pause, puis reprend sur la réponse', () => {
    const session = question(launch(SOLO, { ...SETTINGS, stepByStep: false }))
    const paused = apply(session, pauseUpdate(session, START + 6_000))
    const cancelled = apply(paused, imageCancelUpdate(paused, QUESTIONS, START + 9_000))
    expect(cancelled).toMatchObject({ status: 'paused', pausedFrom: 'reveal', remainingMs: 6_000 })
    expect(apply(cancelled, resumeUpdate(cancelled, START + 50_000))).toMatchObject({ status: 'reveal', phaseStartedAt: START + 50_000, phaseEndsAt: START + 56_000 })
  })
})

describe('images lues par la TV', () => {
  const images = tvImagesFor(QUESTIONS, [0, 1], 10)

  test('objet ou tableau de la base, trous compris', () => {
    expect(parseTvImages(images)).toEqual(images)
    expect(parseTvImages([images[0], images[1]])).toEqual(images)
    expect(parseTvImages([null, images[1]])).toEqual({ 1: images[1] })
  })

  test('rien, ou une image mal formée : ignorée sans perdre les autres', () => {
    for (const value of [null, undefined, 'x', 3]) expect(parseTvImages(value) ?? {}).toEqual({})
    const refused = [{ ...images[0], full: 'https://images.test/tour-eiffel.webp' }, { ...images[0], full: 'http://images.test/aaaaaaaaaaaa.webp' }, { ...images[0], focusX: 2 }, { ...images[0], zoom: 9 }]
    for (const image of refused) expect(parseTvImages({ 0: image, 1: images[1] })).toEqual({ 1: images[1] })
  })
})

test('numéro de l’image annoncée : une image annulée ne compte pas', () => {
  const base = makeSession({ settings: SETTINGS, questionCount: 10, currentIndex: 2 })
  expect(imageProgress(base)).toEqual({ number: 3, total: 10 })
  const cancelled = { ...base, questionCount: 10, cancelledImages: { 1: true as const } }
  const { number, total } = imageProgress(cancelled)
  expect(nextImageProgress(cancelled)).toEqual({ number: number + 1, total })
})
