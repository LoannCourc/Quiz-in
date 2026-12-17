import { AVATARS } from '@shared/avatars'
import { DEFAULT_SESSION_SETTINGS } from '@shared/constants'
import { imageCancelUpdate, launchUpdate, nextDeadline, pauseUpdate, resumeUpdate, transitionUpdate, type SessionUpdate } from '@shared/hostEngine'
import { withStoredDefaults } from '@shared/publicFields'
import { settingsForGameType } from '@shared/quizCatalog'
import { activeTeams } from '@shared/teams'
import type { Player, PlayerId, Session, TvImage } from '@shared/types'
import { tvImagesFor } from '@shared/zoomGame'
import { useEffect, useMemo, useState } from 'react'

import { PerfPanel } from '../components/PerfPanel'
import { ZoomImagesProvider } from '../components/ZoomImagesProvider'
import { usePerfEnabled } from '../hooks/usePerfEnabled'
import { perfMonitor } from '../lib/perf/perfMonitor'
import { ReceiverScreen } from '../screens/ReceiverScreen'
import { brokenImage, readImageProblem, useTrialQuestions, type TrialQuestion } from './zoomTrialImages'

// Partie d'essai de Blur sur la box (?blurtest=1) : vrais écrans, vrai moteur de l'hôte et vrai
// chargement des images, sans base Firebase ni téléphone. De faux joueurs répondent au hasard, tout avance seul.
// Réglages : &players=2 à 20, &teams=1, &img=late (chaque image arrive 4 s après le début de la question),
// &img=broken (la 2e image est illisible, puis annulée), &pause=1 (pause de 6 s pendant la 2e image).

const ROOM_CODE = 'K7TM'
const LOBBY_MS = 4_000
const TICK_MS = 250
const LATE_MS = 4_000
// Numéro (à partir de 0) de l'image illisible ou mise en pause, et temps écoulé avant d'agir.
const SPECIAL_INDEX = 1
const CANCEL_AFTER_MS = 9_000
const PAUSE_AFTER_MS = 6_000
const PAUSE_MS = 6_000
const TV = 'tv'
const NAMES = ['Léa', 'Tom', 'Mamie Jo', 'Karim', 'Inès', 'Hugo', 'Zoé', 'Papa', 'Nina', 'Lucas', 'Emma', 'Noé', 'Jade', 'Sacha', 'Lou', 'Max', 'Alice', 'Paul', 'Rose', 'Ali']

interface PlannedAnswer {
  id: PlayerId
  index: number
  choice: number
  atMs: number
}

interface TrialGame {
  session: Session
  answers: readonly PlannedAnswer[]
  // Essai de la pause : une seule.
  isPauseDone: boolean
}

function applyUpdate(session: Session, update: SessionUpdate | null): Session {
  if (!update) return session
  const next = structuredCloneOf(session) as unknown as Record<string, unknown>
  for (const [path, value] of Object.entries(update)) {
    const keys = path.split('/')
    const last = keys.pop() as string
    let node = next
    for (const key of keys) node = (node[key] ??= {}) as Record<string, unknown>
    if (value === null) delete node[last]
    else node[last] = value
  }
  return withStoredDefaults(next as unknown as Session)
}

// structuredClone n'existe pas dans Chrome 92 ; la session ne contient que du JSON, comme dans la base.
const structuredCloneOf = (session: Session) => JSON.parse(JSON.stringify(session)) as Session

function createGame(questions: readonly TrialQuestion[], playerCount: number, withTeams: boolean): TrialGame {
  const teams = activeTeams(Math.min(4, Math.floor(playerCount / 2)))
  const players = Object.fromEntries(
    NAMES.slice(0, playerCount).map((name, index): [PlayerId, Player] => [
      `p${index}`,
      { name, avatar: AVATARS[index % AVATARS.length], score: 0, rank: 1, connected: true, ...(withTeams && { team: teams[index % teams.length] }) },
    ]),
  )
  const session: Session = {
    hostUid: 'host',
    quizId: 'blur-essai',
    status: 'lobby',
    settings: {
      ...settingsForGameType(DEFAULT_SESSION_SETTINGS, 'zoom'),
      stepByStep: false,
      questionCount: questions.length,
      teams: withTeams,
      ...(withTeams && { teamMode: 'host', teamCount: teams.length }),
    },
    currentIndex: 0,
    phaseStartedAt: Date.now(),
    phaseEndsAt: 0,
    players,
    tvPresence: { [TV]: true },
    tvImages: tvImagesFor(questions, [0], questions.length),
  }
  // Deux réponses sur trois sont justes ; un joueur sur dix ne répond pas.
  const answers = questions.flatMap((question, index) =>
    Object.keys(players).flatMap((id): PlannedAnswer[] =>
      Math.random() < 0.1 ? [] : [{ id, index, atMs: 3_000 + Math.random() * 15_000, choice: Math.random() < 0.66 ? question.correctIndex : Math.floor(Math.random() * 4) }],
    ),
  )
  return { session, answers, isPauseDone: false }
}

// Un pas de la partie, comme le téléphone de l'hôte : réponses arrivées, puis étape suivante à son heure.
function step(game: TrialGame, questions: readonly TrialQuestion[], options: { isBroken: boolean; hasPause: boolean }): TrialGame {
  const { session, answers } = game
  const now = Date.now()
  const to = (update: SessionUpdate | null): TrialGame => ({ ...game, session: applyUpdate(session, update) })
  const elapsedMs = now - session.phaseStartedAt
  const isSpecial = session.currentIndex === SPECIAL_INDEX && session.status === 'question'
  if (session.status === 'lobby') {
    if (elapsedMs < LOBBY_MS) return game
    const launch = launchUpdate(session, questions, now, undefined, undefined, Math.random, false, true)
    if (!launch.ok) throw new Error(`Partie d'essai refusée : ${launch.reason}`)
    return to(launch.update)
  }
  if (session.status === 'paused') {
    // Heure de la pause : fin prévue moins temps restant.
    const pausedAt = session.phaseEndsAt - (session.remainingMs ?? 0)
    return now - pausedAt < PAUSE_MS ? game : to(resumeUpdate(session, now))
  }
  if (options.isBroken && isSpecial && elapsedMs >= CANCEL_AFTER_MS) return to(imageCancelUpdate(session, questions, now))
  if (options.hasPause && !game.isPauseDone && isSpecial && elapsedMs >= PAUSE_AFTER_MS) return { ...to(pauseUpdate(session, now)), isPauseDone: true }
  let next = session
  if (session.status === 'question') {
    const due = answers.filter(({ id, index, atMs }) => index === session.currentIndex && atMs <= elapsedMs && !session.answers?.[index]?.[id])
    for (const { id, index, choice, atMs } of due) {
      next = applyUpdate(next, { [`answers/${index}/${id}`]: { value: choice, submittedAt: session.phaseStartedAt + Math.round(atMs) }, [`answeredBy/${index}/${id}`]: true })
    }
  }
  const deadline = nextDeadline(next)
  if (deadline !== null && now >= deadline) next = applyUpdate(next, transitionUpdate(next, questions, { status: next.status, currentIndex: next.currentIndex }, now))
  return next === session ? game : { ...game, session: next }
}

export function ZoomTrial({ search }: { search: string }) {
  const [params] = useState(() => new URLSearchParams(search))
  const questions = useTrialQuestions(true)
  const playerCount = Math.min(20, Math.max(2, Number(params.get('players')) || 8))
  const withTeams = params.get('teams') === '1' && playerCount >= 4
  const problem = readImageProblem(params.get('img'))
  const hasPause = params.get('pause') === '1'
  const [game, setGame] = useState<TrialGame | null>(null)
  const isPerfEnabled = usePerfEnabled()

  useEffect(() => {
    if (!questions) return
    let current: TrialGame | null = null
    const id = setInterval(() => {
      const next = current ? step(current, questions, { isBroken: problem === 'broken', hasPause }) : createGame(questions, playerCount, withTeams)
      if (next === current) return
      current = next
      setGame(next)
    }, TICK_MS)
    return () => clearInterval(id)
  }, [questions, playerCount, withTeams, problem, hasPause])

  const images = useTrialImages(game?.session ?? null, problem)
  if (!game) return null
  perfMonitor.noteSession(game.session)
  perfMonitor.noteRender()
  return (
    <ZoomImagesProvider images={images}>
      <ReceiverScreen session={game.session} roomCode={ROOM_CODE} />
      {isPerfEnabled && <PerfPanel serverOffsetMs={0} />}
    </ZoomImagesProvider>
  )
}

// Images que la TV prépare : celles publiées par le moteur, retardées ou illisibles selon l'essai.
function useTrialImages(session: Session | null, problem: ReturnType<typeof readImageProblem>): Record<number, TvImage> | null {
  const key = JSON.stringify(session?.tvImages ?? null)
  const published = useMemo(() => JSON.parse(key) as Record<number, TvImage> | null, [key])
  const [lateReadyIndex, setLateReadyIndex] = useState(-1)
  const isQuestion = session?.status === 'question'
  const index = session?.currentIndex ?? 0
  useEffect(() => {
    if (problem !== 'late' || !isQuestion) return
    const timer = setTimeout(() => setLateReadyIndex(index), LATE_MS)
    return () => clearTimeout(timer)
  }, [problem, isQuestion, index])
  return useMemo(() => {
    if (!published) return null
    if (problem === 'late') return published[lateReadyIndex] ? { [lateReadyIndex]: published[lateReadyIndex] } : null
    if (problem === 'broken' && published[SPECIAL_INDEX]) return { ...published, [SPECIAL_INDEX]: brokenImage(published[SPECIAL_INDEX]) }
    return published
  }, [published, problem, lateReadyIndex])
}
