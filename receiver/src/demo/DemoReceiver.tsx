import { isBlindTestAsk } from '@shared/quizValidation'
import { STREAK_MAX } from '@shared/streak'
import type { AnswerMode, GameStatus, PublicSession } from '@shared/types'
import { useState } from 'react'

import { PerfPanel } from '../components/PerfPanel'
import { ZoomImagesProvider } from '../components/ZoomImagesProvider'
import { GameAudioStateContext, type GameAudioState } from '../hooks/useGameAudio'
import { usePerfEnabled } from '../hooks/usePerfEnabled'
import { useTvMusic } from '../hooks/useTvMusic'
import { useTvSound } from '../hooks/useTvSound'
import { perfMonitor } from '../lib/perf/perfMonitor'
import { ReceiverScreen } from '../screens/ReceiverScreen'
import { strings } from '../strings'
import { DevPanel } from './DevPanel'
import { SoundGallery } from './SoundGallery'
import {
  buildDemoSession,
  DEMO_CURRENT_INDEX,
  DEMO_MAX_ANSWERS,
  DEMO_ROOM_CODE,
  demoExtraPlayerCount,
  toDemoBlindTest,
  withDemoBluff,
  withDemoDraw,
  withDemoStreaks,
  withDemoTeams,
  withDemoZoom,
  withLongNames,
  withLongOptions,
  type DemoOptions,
} from './demoSession'
import { demoZoomQuestion, useTrialQuestions } from './zoomTrialImages'
import { useDemoZoomImages } from './useDemoZoomImages'

const DEMO_STATUSES: GameStatus[] = ['lobby', 'starting', 'question', 'vote', 'validation', 'reveal', 'scores', 'paused', 'ended']

// Comme la maquette : 7 réponses sur 9 joueurs connectés.
const INITIAL_ANSWERED_COUNT = 7

function isDemoStatus(value: string | null): value is GameStatus {
  return value !== null && (DEMO_STATUSES as string[]).includes(value)
}

// Adresse : ?status=question pour ouvrir un état ; &elapsed=4.5 fait démarrer la phase 4,5 s plus tôt ;
// &capture=1 masque le panneau (captures d'écran) ; &last=1 : dernière question ; &unassigned=12 : 12 joueurs
// sans équipe (Groupe, salon) ; &players=20 remplit la partie, &players=0 à 8 la vide
// (salon).
// &blindtest=1 : question musicale (sans son) ; &audio=unavailable : « Extrait indisponible » ;
// &long=1 : propositions longues (mise en page) ; &long=one : une seule de 80 caractères ; &step=1 : Pas à pas (révélation et classement en attente de l'hôte) ;
// &suspense=1 : Suspense (pas de classement en cours de partie) ; &mode=free : Réponse libre ;
// &ask=title|artist|both : blind test en Réponse libre (ce qu'il faut écrire) ; &answered=10 : réponses reçues ;
// &teams=1 : Groupe (3 équipes) ; &draw=1 : écran du tirage des équipes ; &qlen=140 : énoncé de 140 caractères.
// &streaks=5,3,0,4 : séries des joueurs dans l'ordre du classement (badge flamme à partir de 3 ; son à la
// révélation pour une série de 3 ou 5 tout juste).
// &choosing=1 (avec status=ended) : Changer de jeu, l'hôte choisit le prochain jeu (salon d'attente).
// &mode=zoom : Blur (status=question ou reveal, &elapsed= : niveau du recul) ; &image=4 : image d'essai n° 4 ;
// &img=late|missing|broken : image en retard, jamais reçue ou illisible ; &cancelled=1 : image annulée ; &options=A|B|C|D.
// &mode=bluff : Bluff (status=question : écriture, status=vote, status=reveal) ; &choices=21 : nombre de
// choix (avec &players=20) ; &long=1 : phrases de 100 caractères.
function initialOptions(params: URLSearchParams): DemoOptions {
  const status = params.get('status')
  return {
    status: isDemoStatus(status) ? status : 'lobby',
    answerMode: demoAnswerMode(params.get('mode')),
    answeredCount: Math.min(Number(params.get('answered')) || INITIAL_ANSWERED_COUNT, DEMO_MAX_ANSWERS),
    isToggleablePlayerConnected: true,
    startedAt: Date.now() - (Number(params.get('elapsed')) || 0) * 1000,
    extraPlayerCount: demoExtraPlayerCount(Number(params.get('players')) || 0),
  }
}

// Mode démo (sans code dans l'URL) : session fictive pilotée par le panneau ; ?sounds=1 : galerie des sons.
// &quizname=1 : quiz fixe ou blind test joué (salon, fin) ; &quizname=long : titre long.
function demoQuizName(param: string | null): string | null {
  if (param === '1') return strings.playedQuiz('Électro des années 80', 'medium')
  if (param === 'long') return strings.playedQuiz('Rap français des années 2000 et 2010, faces cachées', 'impossible')
  return null
}

export function DemoReceiver() {
  const [params] = useState(() => new URLSearchParams(window.location.search))
  return params.get('sounds') === '1' ? <SoundGallery withSelfTest={params.get('selftest') === '1'} /> : <DemoGame params={params} />
}

// Les effets sonores suivent aussi les changements d'état du panneau (après un premier clic).
function DemoGame({ params }: { params: URLSearchParams }) {
  const [options, setOptions] = useState<DemoOptions>(() => initialOptions(params))
  const demoSession = buildDemoSession(options)
  const isBlindTest = params.get('blindtest') === '1'
  const baseSession = isBlindTest ? toDemoBlindTest(demoSession) : demoSession
  const long = params.get('long')
  const isBluff = options.answerMode === 'bluff'
  const choiceParam = Number(params.get('choices'))
  const withLong = isBluff
    ? withDemoBluff(baseSession, {
        choiceCount: choiceParam > 0 ? choiceParam : undefined,
        long: long === '1',
        answeredCount: options.answeredCount,
        example: params.get('example') ?? undefined,
      })
    : long === '1' || long === 'one'
      ? withLongOptions(baseSession, isBlindTest, long === 'one' ? 'one' : 'all')
      : baseSession
  // Pas à pas (&step=1) : la révélation et le classement attendent l'hôte, sans fin programmée ; 3-2-1 avant
  // la question suivante (« Question 3 / 10 »).
  const isStepByStep = params.get('step') === '1'
  const stepped = isStepByStep
    ? {
        ...withLong,
        settings: { ...withLong.settings, stepByStep: true },
        currentIndex: withLong.status === 'starting' ? DEMO_CURRENT_INDEX : withLong.currentIndex,
        phaseEndsAt: withLong.status === 'reveal' || withLong.status === 'scores' ? 0 : withLong.phaseEndsAt,
      }
    : withLong
  // Suspense (&suspense=1) : avatars triés par pseudo, étapes sans Classement.
  const withSuspense =
    params.get('suspense') === '1' ? { ...stepped, settings: { ...stepped.settings, suspense: true } } : stepped
  const ask = params.get('ask')
  const withAsk =
    isBlindTestAsk(ask) && withSuspense.currentQuestion
      ? { ...withSuspense, currentQuestion: { ...withSuspense.currentQuestion, ask } }
      : withSuspense
  // Groupe (&teams=1) ; &draw=1 : tirage à l'ouverture de la page.
  const [drawAt] = useState(() => (params.get('draw') === '1' ? Date.now() : undefined))
  const withTeams = params.get('teams') === '1' ? withDemoTeams(withAsk, drawAt, demoTeamCount(params.get('teamcount'))) : withAsk
  // &qlen=140 : énoncé de cette longueur (mise en page des questions longues, jusqu'à 4 lignes).
  const questionLength = Number(params.get('qlen'))
  const withQuestion =
    questionLength > 0 && withTeams.currentQuestion
      ? { ...withTeams, currentQuestion: { ...withTeams.currentQuestion, text: demoQuestionText(questionLength) } }
      : withTeams
  const limited = withUnassigned(withPlayerLimit(withQuestion, params.get('players')), Number(params.get('unassigned')) || 0)
  // &last=1 : dernière question de la partie (révélation suivie directement de l'écran de fin).
  const lastQuestion = params.get('last') === '1' ? { ...limited, currentIndex: (limited.questionCount ?? 1) - 1 } : limited
  // &names=long : pseudos longs (10 à 12 caractères) : une seule ligne, taille réduite, puis « … ».
  const named = params.get('names') === 'long' ? withLongNames(lastQuestion) : lastQuestion
  const streaked = withDemoStreaks(named, demoStreaks(params.get('streaks')))
  const [choosingAt] = useState(() => (params.get('choosing') === '1' ? Date.now() : undefined))
  const withStreaks = choosingAt === undefined ? streaked : { ...streaked, nextGameAt: choosingAt }
  // &mode=draw : Dessine-moi, la maison du banc d'essai déjà dessinée (manche ou révélation).
  const isZoom = params.get('mode') === 'zoom'
  const trial = useTrialQuestions(isZoom)
  const zoomQuestion = isZoom ? demoZoomQuestion(trial, params) : null
  const otherSession = options.answerMode === 'draw' ? withDemoDraw(withStreaks, params.get('word') ?? undefined, Number(params.get('found')) || 0, params.get('cancelled') === '1', params.get('drawername') ?? undefined) : withStreaks
  const answeredCount = Number(params.get('answered')) || Math.ceil(Object.keys(otherSession.players).length * 0.7)
  const session = zoomQuestion ? withDemoZoom(otherSession, zoomQuestion, answeredCount, params.get('cancelled') === '1') : otherSession
  const zoomImages = useDemoZoomImages(session.currentIndex, zoomQuestion, params.get('img'))
  const audioState: GameAudioState = params.get('audio') === 'unavailable' ? 'unavailable' : 'playing'
  const isCapture = params.get('capture') === '1'
  useTvSound(session, 0)
  useTvMusic(session, isBlindTest, 0)
  // &perf=1 : panneau de mesures sur les écrans de démo (son aspect, et le coût des animations).
  const isPerfEnabled = usePerfEnabled()
  perfMonitor.noteSession(session)
  perfMonitor.noteRender()

  // Changer d'état relance le chrono de la phase, comme le ferait l'hôte.
  function selectStatus(status: GameStatus) {
    setOptions((current) => ({ ...current, status, startedAt: Date.now() }))
  }

  function toggleMode() {
    const answerMode: AnswerMode = options.answerMode === 'choice' ? 'free' : 'choice'
    setOptions((current) => ({ ...current, answerMode, startedAt: Date.now() }))
  }

  function addAnswer() {
    setOptions((current) => ({ ...current, answeredCount: Math.min(current.answeredCount + 1, DEMO_MAX_ANSWERS) }))
  }

  function resetAnswers() {
    setOptions((current) => ({ ...current, answeredCount: 0 }))
  }

  function togglePlayerConnection() {
    setOptions((current) => ({
      ...current,
      isToggleablePlayerConnected: !current.isToggleablePlayerConnected,
    }))
  }

  return (
    <>
      <GameAudioStateContext value={audioState}>
        <ZoomImagesProvider images={zoomImages}>
          <ReceiverScreen session={session} roomCode={DEMO_ROOM_CODE} quizName={demoQuizName(params.get('quizname'))} />
        </ZoomImagesProvider>
      </GameAudioStateContext>
      {isPerfEnabled && <PerfPanel serverOffsetMs={0} />}
      {!isCapture && (
        <DevPanel
          status={options.status}
          answerMode={options.answerMode}
          answeredCount={options.answeredCount}
          isToggleablePlayerConnected={options.isToggleablePlayerConnected}
          onSelectStatus={selectStatus}
          onToggleMode={toggleMode}
          onAddAnswer={addAnswer}
          onResetAnswers={resetAnswers}
          onTogglePlayerConnection={togglePlayerConnection}
        />
      )}
    </>
  )
}

// Énoncé de démonstration d'exactement length caractères, en mots de longueur ordinaire.
function demoQuestionText(length: number): string {
  const words = 'Quel personnage célèbre a inventé ce drôle de jeu de société pendant une longue soirée familiale'.split(' ')
  let text = ''
  for (let index = 0; text.length < length; index++) text += (text ? ' ' : '') + words[index % words.length]
  return text.slice(0, Math.max(1, length - 2)).trimEnd() + ' ?'
}

// &players=0 à 8 : moins de joueurs que la démo n'en a (les premiers gardés).
function withPlayerLimit(session: PublicSession, requested: string | null): PublicSession {
  const entries = Object.entries(session.players)
  const count = requested === null ? entries.length : Number(requested)
  return count < entries.length ? { ...session, players: Object.fromEntries(entries.slice(0, Math.max(0, count))) } : session
}

// &mode=free, bluff ou draw (Dessine-moi) ; choix multiples sinon (dont zoom : Blur).
function demoAnswerMode(value: string | null): AnswerMode {
  return value === 'free' || value === 'bluff' || value === 'draw' ? value : 'choice'
}

// &streaks=5,3,0,4 : liste de séries (entiers de 0 à 50), une par joueur dans l'ordre du classement.
function demoStreaks(value: string | null): number[] {
  if (!value) return []
  return value.split(',').map((item) => Math.min(STREAK_MAX, Math.max(0, Math.round(Number(item)) || 0)))
}

// &teamcount=2 à 4 : nombre d'équipes de la démo (3 par défaut).
function demoTeamCount(value: string | null): number {
  const count = Number(value)
  return count >= 2 && count <= 4 ? count : 3
}

// &unassigned=N : les N derniers joueurs sans équipe (arrivés après le tirage).
function withUnassigned(session: PublicSession, count: number): PublicSession {
  if (count <= 0) return session
  const entries = Object.entries(session.players)
  const players = Object.fromEntries(
    entries.map(([id, player], index) => [id, index >= entries.length - count ? { ...player, team: undefined } : player]),
  )
  return { ...session, players }
}
