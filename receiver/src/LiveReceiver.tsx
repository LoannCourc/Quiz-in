import { isHostAway } from '@shared/hostAbsence'
import type { PublicSession } from '@shared/types'
import { isImageGame } from '@shared/zoomGame'
import { useLayoutEffect, type ReactNode } from 'react'

import { AudioUnlockBanner } from './components/AudioUnlockBanner'
import { ConnectionLostBanner } from './components/ConnectionLostBanner'
import { DebugPanel } from './components/DebugPanel'
import { PerfPanel } from './components/PerfPanel'
import { HostAwayStatus } from './components/HostAwayStatus'
import { ZoomImagesProvider } from './components/ZoomImagesProvider'
import { useAbandonedGameCleanup } from './hooks/useAbandonedGameCleanup'
import { useBlindTestInfo } from './hooks/useBlindTestInfo'
import { GameAudioStateContext, useGameAudio } from './hooks/useGameAudio'
import { useDebugDisplayed, useDebugEnabled } from './hooks/useDebug'
import { useKeepAwake } from './hooks/useKeepAwake'
import { useLiveSession } from './hooks/useLiveSession'
import { useNextAudio } from './hooks/useNextAudio'
import { usePerfEnabled } from './hooks/usePerfEnabled'
import { usePhaseStale } from './hooks/usePhaseStale'
import { usePlayedQuizName } from './hooks/usePlayedQuizName'
import { useTvImages } from './hooks/useTvImages'
import { useTvMusic } from './hooks/useTvMusic'
import { useTvPresence } from './hooks/useTvPresence'
import { useTvSound } from './hooks/useTvSound'
import { perfMonitor } from './lib/perf/perfMonitor'
import { ServerTimeOffsetContext } from './lib/serverTime'
import { ReceiverScreen } from './screens/ReceiverScreen'
import { StatusScreen } from './screens/StatusScreen'
import { strings } from './strings'

interface LiveReceiverProps {
  roomCode: string
  // Mode Cast : la box joue le son sans geste. Sinon (plan B, navigateur d'un PC), un clic est demandé.
  isCastMode?: boolean
}

// Mode réel : affiche la partie sessions/{code} lue en temps réel dans Firebase.
export function LiveReceiver({ roomCode, isCastMode = false }: LiveReceiverProps) {
  const { state, hasConnectedOnce, isConnected, serverTimeOffsetMs } = useLiveSession(roomCode)
  const isConnectionLost = hasConnectedOnce && !isConnected
  const isPerfEnabled = usePerfEnabled()
  const isDebugEnabled = useDebugEnabled()
  useAbandonedGameCleanup(roomCode, state.kind === 'ready' ? state.session : null, serverTimeOffsetMs)
  const isTvPresent = useTvPresence(roomCode, state.kind === 'ready' && isConnected)
  // Pas de veille de la box du salon à la fin de partie, ni pendant 15 min sur l'écran de fin (podium,
  // Changer de jeu) ; toujours éveillée pendant le choix du prochain jeu ; coupé sans partie.
  useKeepAwake(state.kind === 'ready' ? state.session : null, serverTimeOffsetMs)

  switch (state.kind) {
    case 'loading':
      return <StatusScreen title={strings.status.loadingTitle} isLoading />
    case 'notFound':
      return state.wasRemoved ? (
        <StatusScreen title={strings.status.gameOverTitle} hint={strings.status.gameOverHint} />
      ) : (
        <StatusScreen title={strings.status.notFoundTitle} hint={strings.status.notFoundHint(roomCode)} />
      )
    case 'error':
      return (
        <StatusScreen
          title={strings.status.errorTitle}
          hint={strings.status.errorHints[state.errorKind]}
          detail={state.detail}
        />
      )
    case 'ready':
      return (
        <ServerTimeOffsetContext value={serverTimeOffsetMs}>
          <GameAudio session={state.session} roomCode={roomCode} isTvPresent={isTvPresent} serverOffsetMs={serverTimeOffsetMs} isCastMode={isCastMode}>
            <GameImages session={state.session} roomCode={roomCode} isTvPresent={isTvPresent}>
              <LiveSessionScreen session={state.session} roomCode={roomCode} />
            </GameImages>
          </GameAudio>
          {isConnectionLost && <ConnectionLostBanner />}
          {isPerfEnabled && <PerfPanel serverOffsetMs={serverTimeOffsetMs} />}
          {isDebugEnabled && <DebugPanel serverOffsetMs={serverTimeOffsetMs} />}
        </ServerTimeOffsetContext>
      )
  }
}

interface GameAudioProps {
  session: PublicSession
  roomCode: string
  // Présence de la TV écrite : l'extrait suivant (nextAudio) est alors lisible.
  isTvPresent: boolean
  serverOffsetMs: number
  isCastMode: boolean
  children: ReactNode
}

// Son de la TV, monté pour toute la partie (il continue d'un écran à l'autre) : extrait du blind test,
// effets et musiques (spec 17). Plan B : bandeau « Cliquez pour activer le son » tant que le navigateur
// n'a pas autorisé le son (avant un blind test, ou dès que l'hôte a activé musique ou effets).
function GameAudio({ session, roomCode, isTvPresent, serverOffsetMs, isCastMode, children }: GameAudioProps) {
  const { isEnabled, isBlindTest } = useBlindTestInfo(session.quizId)
  const nextAudio = useNextAudio(roomCode, isTvPresent && isBlindTest)
  const audioState = useGameAudio(session, isEnabled, serverOffsetMs, nextAudio)
  const sound = useTvSound(session, serverOffsetMs)
  useTvMusic(session, isBlindTest, serverOffsetMs, audioState === 'playing')
  const isBeforeGame = session.status === 'lobby' || session.status === 'starting'
  const needsBlindTestUnlock = isEnabled && ((isBlindTest && isBeforeGame) || audioState === 'blocked')
  const needsUnlock = !isCastMode && (needsBlindTestUnlock || (sound.isWanted && sound.state === 'suspended'))
  return (
    <GameAudioStateContext value={audioState}>
      {children}
      {needsUnlock && <AudioUnlockBanner />}
    </GameAudioStateContext>
  )
}

// Blur : images préparées dès le salon, puis à chaque révélation. Rien à lire pour un autre jeu.
function GameImages({ session, roomCode, isTvPresent, children }: { session: PublicSession; roomCode: string; isTvPresent: boolean; children: ReactNode }) {
  const isImages = isImageGame(session.settings)
  const images = useTvImages(roomCode, isTvPresent && isImages)
  return <ZoomImagesProvider images={isImages ? images : null}>{children}</ZoomImagesProvider>
}

// Hôte absent (hostLeftAt, avec le temps avant suppression) en priorité ; sinon, phase bloquée
// depuis plus de 5 s : « En attente de l'hôte… » à la place du chrono figé.
function LiveSessionScreen({ session, roomCode }: { session: PublicSession; roomCode: string }) {
  const isStale = usePhaseStale(session)
  const quizName = usePlayedQuizName(session)
  usePerfDisplayed(session.phaseStartedAt)
  useDebugDisplayed()
  perfMonitor.noteRender()
  if (isHostAway(session)) return <HostAwayStatus session={session} />
  if (isStale) return <StatusScreen title={strings.waitingHost.title} hint={strings.waitingHost.message} />
  return <ReceiverScreen session={session} roomCode={roomCode} quizName={quizName} />
}

// Panneau ?perf=1 : heure de la première image qui montre une nouvelle phase. L'effet de mise en page
// s'exécute avant que l'image soit peinte ; requestAnimationFrame tombe juste avant cette peinture.
function usePerfDisplayed(phaseStartedAt: number): void {
  useLayoutEffect(() => {
    const frameId = requestAnimationFrame(() => perfMonitor.noteDisplayed(phaseStartedAt))
    return () => cancelAnimationFrame(frameId)
  }, [phaseStartedAt])
}
