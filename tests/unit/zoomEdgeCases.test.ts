// Blur (spec 23), cas limites : grandes équipes, départs et arrivées, quatre équipes, annulation, Suspense et
// statistiques d'une partie complète.
import { describe, expect, test } from 'vitest'

import { DEFAULT_SESSION_SETTINGS } from '../../shared/constants'
import { imageCancelUpdate, launchUpdate, transitionUpdate, type SessionUpdate } from '../../shared/hostEngine'
import { settingsForGameType } from '../../shared/quizCatalog'
import { createStatsRecorder } from '../../shared/stats'
import { lateJoinerUpdate, teamLaunchRefusal } from '../../shared/teams'
import type { Player, Session, SessionSettings, TeamId } from '../../shared/types'
import { makeSession, player } from './engineFixtures'
import { ZOOM_QUESTIONS } from './zoomFixtures'

const START = 1_000_000
const SOLO: SessionSettings = { ...settingsForGameType(DEFAULT_SESSION_SETTINGS, 'zoom'), questionCount: 10 }
const teamsOf = (teamCount: number): SessionSettings => ({ ...SOLO, teams: true, teamCount })

function apply(session: Session, update: SessionUpdate | null): Session {
  if (!update) throw new Error('aucune écriture')
  const next = structuredClone(session) as unknown as Record<string, unknown>
  for (const [path, value] of Object.entries(update)) {
    const keys = path.split('/')
    let node = next
    for (const key of keys.slice(0, -1)) node = (node[key] ??= {}) as Record<string, unknown>
    if (value === null) delete node[keys.at(-1)!]
    else node[keys.at(-1)!] = structuredClone(value)
  }
  return next as unknown as Session
}

const transition = (session: Session, now: number, questions = ZOOM_QUESTIONS) =>
  transitionUpdate(session, questions, { status: session.status, currentIndex: session.currentIndex }, now)

function launch(players: Record<string, Player>, settings: SessionSettings, questions = ZOOM_QUESTIONS): Session {
  const lobby = makeSession({ settings, players, tvPresence: { tv: true } })
  const result = launchUpdate(lobby, questions, START, undefined, undefined, undefined, false, true)
  if (!result.ok) throw new Error(result.reason)
  return apply(lobby, result.update)
}

// Réponses : joueur → [lettre, secondes]. Bonne réponse : 1.
function answer(session: Session, answers: Record<string, [number, number]>): Session {
  return apply(session, Object.fromEntries(Object.entries(answers).map(([id, [value, s]]) => [`answers/${session.currentIndex}/${id}`, { value, submittedAt: session.phaseStartedAt + s * 1000 }])))
}

const members = (team: TeamId, count: number, prefix: string) => Object.fromEntries(Array.from({ length: count }, (_, i) => [`${prefix}${i}`, player(`${prefix}${i}`, { team })]))
const firstQuestion = (players: Record<string, Player>, settings: SessionSettings) => {
  const session = launch(players, settings)
  return apply(session, transition(session, START + 3_000))
}
const reveal = (session: Session) => apply(session, transition(session, session.phaseEndsAt))

describe('équipes, cas limites', () => {
  test('deux équipes de 10 : même lettre touchée par neuf joueurs, une seule pénalité ; jamais moins de 25 %', () => {
    const session = firstQuestion({ ...members('pink', 10, 'r'), ...members('cyan', 10, 'c') }, teamsOf(2))
    const pink = Object.fromEntries(Array.from({ length: 9 }, (_, i): [string, [number, number]] => [`r${i + 1}`, [2, 3]]))
    const cyan = Object.fromEntries(Array.from({ length: 10 }, (_, i): [string, [number, number]] => [`c${i}`, [i % 4, 0]]))
    const after = reveal(answer(session, { r0: [1, 2], ...pink, ...cyan }))
    expect(after.teamPoints![0]).toEqual({ pink: 683, cyan: 250 })
    expect(after.reveal!.teamErrors).toEqual({ pink: 1, cyan: 3 })
    expect(after.players.r0.score).toBe(910)
  })

  test('joueur parti sans répondre : son équipe n’y perd rien ; fin anticipée sans l’attendre', () => {
    const session = firstQuestion({ ...members('pink', 3, 'r'), ...members('cyan', 2, 'c') }, teamsOf(2))
    const left = apply(answer(session, { r0: [1, 5], r1: [1, 8], c0: [0, 2] }), { 'players/r2/connected': false, 'players/c1/connected': false })
    const after = reveal(left)
    expect(after.teamPoints![0]).toEqual({ pink: 775, cyan: 0 })
    expect(after.teams).toMatchObject({ pink: { score: 775, rank: 1 }, cyan: { score: 0, rank: 2 } })
  })

  test('équipe entière déconnectée : 0 sans réponse ; sa réponse déjà envoyée compte', () => {
    const session = firstQuestion({ ...members('pink', 2, 'r'), ...members('cyan', 2, 'c') }, teamsOf(2))
    const gone = { 'players/c0/connected': false, 'players/c1/connected': false }
    expect(reveal(apply(answer(session, { r0: [1, 5] }), gone)).teamPoints![0]).toEqual({ pink: 775, cyan: 0 })
    expect(reveal(apply(answer(session, { r0: [1, 5], c0: [1, 2] }), gone)).teamPoints![0]).toEqual({ pink: 775, cyan: 910 })
  })

  test('retardataire : placé dans l’équipe la moins nombreuse avant le lancement, ses réponses comptent', () => {
    const players = { ...members('pink', 3, 'r'), ...members('cyan', 2, 'c') }
    const lobby = makeSession({ settings: teamsOf(2), players: { ...players, late: player('Tard') }, teamsValidatedAt: START, tvPresence: { tv: true } })
    expect(teamLaunchRefusal(lobby)).toBe('teamsUnassigned')
    const placed = apply(lobby, lateJoinerUpdate(lobby))
    expect(placed.players.late.team).toBe('cyan')
    const session = firstQuestion(placed.players, teamsOf(2))
    expect(reveal(answer(session, { late: [1, 10], r0: [1, 15] })).teamPoints![0]).toEqual({ pink: 325, cyan: 550 })
  })

  test('quatre équipes : chacune son frein, égalité au classement, annulation qui remet tout', () => {
    const teams = { ...members('pink', 2, 'r'), ...members('cyan', 2, 'c'), ...members('gold', 2, 'o'), ...members('green', 2, 'v') }
    const session = firstQuestion(teams, teamsOf(4))
    const after = reveal(answer(session, { r0: [1, 5], r1: [1, 6], c0: [1, 5], c1: [0, 1], o0: [0, 1], o1: [3, 1], v0: [1, 5] }))
    expect(after.teamPoints![0]).toEqual({ pink: 775, cyan: 581, gold: 0, green: 775 })
    expect(after.teams).toEqual({ pink: { score: 775, rank: 1 }, green: { score: 775, rank: 1 }, cyan: { score: 581, rank: 3 }, gold: { score: 0, rank: 4 } })
    const cancelled = apply(after, imageCancelUpdate(after, ZOOM_QUESTIONS, START + 40_000))
    expect(Object.values(cancelled.teams!)).toEqual(Array(4).fill({ score: 0, rank: 1 }))
    expect(Object.values(cancelled.players).every(({ score }) => score === 0)).toBe(true)
  })

  test('Suspense en équipes : jamais d’étape Classement, l’annulation reste possible à la révélation', () => {
    let session = launch({ ...members('pink', 2, 'r'), ...members('cyan', 2, 'c') }, { ...teamsOf(2), suspense: true, stepByStep: false })
    let now = START
    const seen = new Set<string>()
    for (let guard = 0; guard < 100 && session.status !== 'ended'; guard++) {
      seen.add(session.status)
      if (session.status === 'question') session = answer(session, { r0: [1, 5], c0: [1, 2], c1: [2, 3] })
      if (session.status === 'reveal' && session.currentIndex === 9) {
        session = apply(session, imageCancelUpdate(session, ZOOM_QUESTIONS, now))
        expect(session.teams!.pink!.score).toBe(9 * 775)
      }
      now += 30_000
      session = apply(session, transition(session, now))
    }
    expect([...seen]).not.toContain('scores')
    expect(session.currentIndex).toBe(10)
    expect(session.teams).toEqual({ pink: { score: 7750, rank: 1 }, cyan: { score: 6830, rank: 2 } })
  })
})

describe('statistiques anonymes', () => {
  // Joue une partie complète ; cancelAt : états où l'hôte annule l'image de ce numéro interne.
  async function play(cancelAt: Record<number, 'question' | 'reveal' | 'scores'>, questions = ZOOM_QUESTIONS, stopAfter = 1_000) {
    const counts: Record<string, number> = {}
    const stats = createStatsRecorder({
      isEnabled: async () => true,
      write: async (paths) => paths.forEach((path) => (counts[path] = (counts[path] ?? 0) + 1)),
    })
    let session = apply(launch({ a: player('Anna'), b: player('Ben'), c: player('Cléo') }, SOLO, questions), { questionRefs: questions.map(({ id }) => `blur-sport/${id}`) })
    stats.gameStart('ABCD', session, questions, START)
    let now = START
    for (let guard = 0; guard < stopAfter && session.status !== 'ended'; guard++) {
      if (session.status === 'question') session = answer(session, { a: [1, 2], b: [0, 1] })
      if (cancelAt[session.currentIndex] === session.status) session = apply(session, imageCancelUpdate(session, questions, now))
      now += 30_000
      const changes = transition(session, now, questions)
      if (!changes) throw new Error('partie bloquée')
      stats.transition('ABCD', session, changes, questions, now)
      // Transition rejouée (reconnexion) : jamais comptée deux fois.
      stats.transition('ABCD', session, changes, questions, now)
      session = apply(session, changes)
    }
    await new Promise((resolve) => setTimeout(resolve, 0))
    return counts
  }

  test('partie complète : dix images, une bonne et une mauvaise réponse chacune', async () => {
    const counts = await play({})
    expect(counts).toMatchObject({ 'modes/zoom/started': 1, 'modes/zoom/completed': 1, 'modes/zoom/images': 10, 'modes/zoom/correct': 10, 'modes/zoom/wrong': 10, 'playerCounts/3': 1 })
    expect(counts['questions/blur-sport/q-0/answered']).toBe(2)
    expect(counts['questions/blur-sport/q-0/correct']).toBe(1)
    expect(Object.keys(counts).filter((path) => path.startsWith('modes/zoom/reached/'))).toHaveLength(10)
    expect(Object.keys(counts).some((path) => /^(pools|quizzes)/.test(path))).toBe(false)
  })

  test('images annulées (question, révélation, classement) : jamais comptées, leurs réponses non plus', async () => {
    const counts = await play({ 2: 'question', 5: 'reveal' })
    expect(counts).toMatchObject({ 'modes/zoom/images': 10, 'modes/zoom/correct': 10, 'modes/zoom/wrong': 10, 'modes/zoom/completed': 1 })
    for (const index of [2, 5]) expect(Object.keys(counts).some((path) => path.startsWith(`questions/blur-sport/q-${index}/`))).toBe(false)
    // Courbe d'abandon : dix images affichées, la remplaçante garde le numéro de l'annulée.
    expect(Object.entries(counts).filter(([path]) => path.startsWith('modes/zoom/reached/')).map(([, value]) => value)).toEqual(Array(10).fill(1))
    const atScores = await play({ 4: 'scores' }, ZOOM_QUESTIONS.slice(0, 10))
    expect(atScores).toMatchObject({ 'modes/zoom/images': 9, 'modes/zoom/correct': 9 })
  })

  test('partie abandonnée : l’image en cours n’est pas comptée, ni la fin', async () => {
    const counts = await play({}, ZOOM_QUESTIONS, 3)
    expect(counts['modes/zoom/completed']).toBeUndefined()
    expect(counts['modes/zoom/images'] ?? 0).toBe(0)
    expect(counts['modes/zoom/reached/0']).toBe(1)
  })
})
