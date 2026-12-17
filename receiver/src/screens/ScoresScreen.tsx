import { isAnnouncingNextQuestion, nextQuestionCountdown, upcomingQuestionNumber } from '@shared/gameFlow'
import { scoresEntryMs, scoresRowCount } from '@shared/rankingTimeline'
import { rankingStreakBadges } from '@shared/streak'
import type { PublicSession } from '@shared/types'
import { nextImageProgress } from '@shared/zoomGame'

import { ExtraStreaks } from '../components/ExtraStreaks'
import { GameHeader } from '../components/GameHeader'
import { HostWaitBanner } from '../components/HostWaitBanner'
import { InterimRankingBoard } from '../components/InterimRankingBoard'
import { TeamRankingBoard } from '../components/TeamBoards'
import { NextQuestionLine } from '../components/TransitionInfo'
import { useEntryDelay } from '../hooks/useEntryDelay'
import { useRemainingMs } from '../hooks/useRemainingMs'
import { headerProgress, progressUnitOf } from '../lib/answerLayout'
import { estimateServerNow, useServerTimeOffset } from '../lib/serverTime'
import { strings } from '../strings'
import './ScoresScreen.css'

interface ScoresScreenProps {
  session: PublicSession
  roomCode: string
}

// Classement entre deux questions (maquette « 1er avec une couronne » ; Groupe : classement des équipes).
// Pendant les 2 dernières secondes, annonce plein écran de la question suivante (même durée).
export function ScoresScreen({ session, roomCode }: ScoresScreenProps) {
  const offsetMs = useServerTimeOffset()
  // Rafraîchi plusieurs fois par seconde : bascule vers l'annonce au bon moment.
  useRemainingMs(session.phaseEndsAt)
  const upcoming = upcomingQuestionNumber(session)
  // Dessine-moi : « manche » au lieu de « question » ; Blur : « image », sans compter les images annulées.
  const unit = progressUnitOf(session)
  const progress = headerProgress(session)
  // Lignes de la dernière à la première, chacune avec son son (shared/rankingTimeline.ts).
  const entryDelay = useEntryDelay(session.phaseStartedAt)
  const rowCount = scoresRowCount(session)
  const delays = Array.from({ length: rowCount }, (_, position) => entryDelay(scoresEntryMs(position, rowCount)))

  if (upcoming !== null && session.questionCount && isAnnouncingNextQuestion(session, estimateServerNow(offsetMs))) {
    return (
      <main className="screen announce">
        {/* Sans la pastille « QUESTION n/N » de la question finie : seule l'annonce compte. */}
        <GameHeader roomCode={roomCode} />
        <div className="announce-center">
          <h1 className="hero-title announce-title">{unit === 'image' ? announceImage(session) : strings.transition.announce[unit](upcoming, session.questionCount)}</h1>
          <p className="announce-hint">{strings.transition.announceHint}</p>
        </div>
      </main>
    )
  }

  const countdown = nextQuestionCountdown(session)

  return (
    <main className="screen scores">
      <GameHeader roomCode={roomCode} {...progress} />
      {session.settings.teams ? (
        // Groupe : classement des équipes à la place du classement des joueurs (maquette G3).
        <>
          <div className="scores-title-row">
            <h1 className="screen-title">{strings.teams.rankingTitle}</h1>
            <span className="scores-subtitle">{strings.teams.after[unit](progress.questionIndex + 1, progress.questionCount)}</span>
          </div>
          <div className="scores-side">
            <TeamRankingBoard session={session} delays={delays} streaks={rankingStreakBadges(session)} />
            <ExtraStreaks session={session} delay={delays[0]} />
          </div>
        </>
      ) : (
        <>
          <h1 className="hero-title scores-title">{strings.scores.title}</h1>
          <InterimRankingBoard session={session} delays={delays} />
        </>
      )}
      {countdown && (
        <div className="screen-bottom-line">
          <NextQuestionLine countdown={countdown} unit={unit} />
        </div>
      )}
      <HostWaitBanner session={session} />
    </main>
  )
}

function announceImage(session: PublicSession): string {
  const { number, total } = nextImageProgress(session)
  return strings.transition.announce.image(number, total)
}
