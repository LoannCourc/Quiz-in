import { withHiddenBluffChoices } from '@shared/bluff'
import { withDisplayTypography } from '@shared/typography'
import type { PublicSession } from '@shared/types'
import { isImageGame } from '@shared/zoomGame'

import { PlayedQuizNameContext } from '../lib/playedQuizName'
import { strings } from '../strings'

import { DrawRevealScreen, DrawRoundScreen } from './DrawRoundScreen'
import { ValidationScreen } from './ValidationScreen'
import { EndScreen } from './EndScreen'
import { LobbyScreen } from './LobbyScreen'
import { PausedScreen } from './PausedScreen'
import { QuestionScreen } from './QuestionScreen'
import { RevealScreen } from './RevealScreen'
import { ScoresScreen } from './ScoresScreen'
import { StartingScreen } from './StartingScreen'
import { ZoomScreen } from './ZoomScreen'

interface ReceiverScreenProps {
  session: PublicSession
  roomCode: string
  // Quiz fixe ou blind test joué (salon, bandeau en jeu, fin) ; null : rien à afficher.
  quizName?: string | null
}

// Un écran par état de la partie (spec 4.3 et 5). Bluff : propositions masquées par l'hôte en « ••• ».
export function ReceiverScreen({ quizName = null, ...props }: ReceiverScreenProps) {
  return (
    <PlayedQuizNameContext value={quizName}>
      <ScreenForStatus {...props} />
    </PlayedQuizNameContext>
  )
}

function ScreenForStatus({ session: received, roomCode }: ReceiverScreenProps) {
  const session = withDisplayTypography(withHiddenBluffChoices(received))
  // Blur : un seul écran pour la question et sa révélation, l'image ne bouge pas de son cadre.
  if (isImageGame(session.settings) && (session.status === 'question' || session.status === 'reveal')) {
    return <ZoomScreen session={session} roomCode={roomCode} />
  }
  switch (session.status) {
    case 'lobby':
      return <LobbyScreen session={session} roomCode={roomCode} />
    case 'starting':
      return <StartingScreen session={session} />
    case 'question':
      // Dessine-moi : le dessin en direct à la place de la question.
      if (session.settings.answerMode === 'draw') return <DrawRoundScreen session={session} roomCode={roomCode} />
      return <QuestionScreen session={session} roomCode={roomCode} />
    case 'vote':
      // Bluff : l'écriture des fausses réponses, puis le vote, sur le même écran que la question.
      return <QuestionScreen session={session} roomCode={roomCode} />
    case 'reveal':
      if (session.settings.answerMode === 'draw') return <DrawRevealScreen session={session} roomCode={roomCode} />
      return <RevealScreen session={session} roomCode={roomCode} />
    case 'scores':
      return <ScoresScreen session={session} roomCode={roomCode} />
    case 'paused':
      return <PausedScreen />
    case 'ended':
      // Changer de jeu : salon d'attente (code, QR, joueurs) pendant que l'hôte choisit.
      if (session.nextGameAt != null) return <LobbyScreen session={session} roomCode={roomCode} message={strings.lobby.choosingNextGame} />
      return <EndScreen session={session} />
    case 'validation':
      // Contrôle : l'énoncé reste affiché pendant que l'hôte valide les réponses (maquette T1).
      return <ValidationScreen session={session} roomCode={roomCode} />
  }
}
