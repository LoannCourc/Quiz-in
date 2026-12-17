import { nextQuestionCountdown } from '@shared/gameFlow'
import { voteShares } from '@shared/revealGauge'
import { trackOptionParts } from '@shared/trackOption'
import type { ChoiceOptions, PublicSession, Reveal } from '@shared/types'
import { isImageCancelled } from '@shared/zoomGame'

import { AnswerPills, type AnswerPill } from '../components/AnswerPills'
import { Avatar } from '../components/Avatar'
import { Countdown } from '../components/Countdown'
import { GameHeader } from '../components/GameHeader'
import { HostWaitBanner } from '../components/HostWaitBanner'
import { TeamAvatarGroups } from '../components/TeamBoards'
import { TrackOptionText } from '../components/TrackOptionText'
import { NextQuestionLine } from '../components/TransitionInfo'
import { ZoomImage } from '../components/ZoomImage'
import { useAvatarRowFit } from '../hooks/useAvatarRowFit'
import { useFitScale } from '../hooks/useFitScale'
import { headerProgress } from '../lib/answerLayout'
import { countConnected, countConnectedAnswered, hasAnswered, sortForGame } from '../lib/players'
import { strings } from '../strings'
import './QuestionScreen.css'
import './ZoomScreen.css'

// Barre des joueurs réduite d'abord (équipes : toutes sur une ligne), puis le texte des propositions et du crédit :
// rien ne déborde jamais. Deux réglages séparés : un texte long ne rapetisse pas les avatars.
const BAR_FIT = { variables: ['--bar-scale'], boxes: '.question-answered', texts: '.team-avatar-groups' }
const TEXT_FIT = { variables: ['--text-scale'], boxes: '.zoom-options, .zoom-options .choice, .zoom-answer' }

interface ZoomScreenProps {
  session: PublicSession
  roomCode: string
}

// Blur, question puis révélation (spec 23) : un seul écran pour les deux, l'image reste en place dans son cadre à
// gauche et devient entière ; à droite, les quatre propositions gardent leur ordre. Jamais de points ici.
export function ZoomScreen({ session, roomCode }: ZoomScreenProps) {
  const { currentQuestion: question, currentIndex } = session
  const reveal = session.status === 'reveal' ? session.reveal : undefined
  const fitKey = `${session.status}|${currentIndex}|${question?.options?.join('|')}|${Object.keys(session.players).length}|${session.settings.teams}|${reveal?.image?.title}`
  const barRef = useFitScale(fitKey, BAR_FIT)
  const textRef = useFitScale(fitKey, TEXT_FIT)
  if (!question?.options) return null

  return (
    <main className={reveal ? 'screen question zoom-screen is-reveal' : 'screen question zoom-screen'} ref={textRef}>
      <GameHeader roomCode={roomCode} {...headerProgress(session)} difficulty={question.difficulty} />
      <ZoomImage index={currentIndex} phaseStartedAt={session.phaseStartedAt} phaseEndsAt={session.phaseEndsAt} isWhole={reveal !== undefined} />
      {reveal ? (
        <ZoomAnswer session={session} options={question.options} reveal={reveal} />
      ) : (
        <>
          <section className="zoom-side">
            <div className="zoom-question-prompt">
              <Countdown phaseStartedAt={session.phaseStartedAt} phaseEndsAt={session.phaseEndsAt} />
              <h1 className="question-card">{strings.zoom.question}</h1>
            </div>
            <ol className="zoom-options">
              {question.options.map((option, index) => (
                <li key={option} className={`choice choice-${index}`}>
                  <span className="choice-letter">{strings.choiceLetters[index]}</span>
                  <TrackOptionText option={option} />
                </li>
              ))}
            </ol>
          </section>
          <AnsweredBar session={session} fitRef={barRef} />
        </>
      )}
    </main>
  )
}

// Qui a répondu, jamais quoi.
function AnsweredBar({ session, fitRef }: { session: PublicSession; fitRef: (element: HTMLElement | null) => void }) {
  const players = sortForGame(session)
  const avatarRow = useAvatarRowFit(players.length)
  const connectedCount = countConnected(players)
  return (
    <footer className="question-answered" ref={fitRef}>
      <span className="question-answered-count">
        {connectedCount > 0 ? strings.question.answeredCount(countConnectedAnswered(session, players), connectedCount) : strings.question.noConnectedPlayers}
      </span>
      {session.settings.teams ? (
        <TeamAvatarGroups session={session} players={players} />
      ) : (
        <div ref={avatarRow} className="question-avatars">
          {players.map((player) => (
            <Avatar key={player.id} player={player} state={hasAnswered(session, player.id) ? 'lit' : 'dimmed'} showName={false} />
          ))}
        </div>
      )}
    </footer>
  )
}

// Révélation : la bonne réponse en cyan, le nombre de joueurs par proposition, le crédit complet de l'image (ses
// adresses sont dans « À propos et crédits »). Image annulée : la réponse seule, sans aucun nombre.
function ZoomAnswer({ session, options, reveal }: { session: PublicSession; options: ChoiceOptions; reveal: Reveal }) {
  const isCancelled = isImageCancelled(session)
  const counts = isCancelled ? undefined : reveal.stats.choiceCounts
  const shares = voteShares(options.map((_, index) => counts?.[index] ?? 0))
  const pills: AnswerPill[] = options.map((option, index) => ({
    key: option,
    letter: strings.choiceLetters[index],
    isCorrect: option === reveal.correctAnswer,
    count: counts && (counts[index] ?? 0),
    share: shares[index],
    text: <TrackOptionText option={option} className="zoom-answer-text" />,
  }))
  const countdown = nextQuestionCountdown(session)
  return (
    <>
      <section className="zoom-side zoom-answer">
        <h1 className="zoom-answer-title">{isCancelled ? strings.zoom.cancelledTitle : strings.reveal.title}</h1>
        {isCancelled && <p className="zoom-answer-note">{strings.zoom.cancelledNote}</p>}
        <AnswerPills pills={pills} />
        {reveal.image && <p className="zoom-credit">{strings.zoom.credit(reveal.image, trackOptionParts(reveal.correctAnswer).artist !== null)}</p>}
      </section>
      {countdown && (
        <div className="screen-bottom-line">
          <NextQuestionLine countdown={countdown} unit="image" />
        </div>
      )}
      <HostWaitBanner session={session} />
    </>
  )
}
