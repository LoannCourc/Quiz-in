import { END_APP_CARD_DELAY_MS, showsEndAppCard } from '@shared/appDownload'
import { podiumEntryMs } from '@shared/rankingTimeline'
import { SUSPENSE_DRUMROLL_MS } from '@shared/sound'
import type { PublicSession } from '@shared/types'
import { useEffect, useState } from 'react'

import { Confetti, ConfettiRain } from '../components/Confetti'
import { EndAppCard } from '../components/EndAppCard'
import { Podium } from '../components/Podium'
import { QuizNameLine } from '../components/QuizNameLine'
import { RankingList } from '../components/RankingList'
import { TeamPodium } from '../components/TeamBoards'
import { useEntryDelay } from '../hooks/useEntryDelay'
import { sortByRank } from '../lib/players'
import { estimateServerNow, useServerTimeOffset } from '../lib/serverTime'
import { teamEndTitle } from '../lib/teamTitles'
import { strings } from '../strings'
import './EndDance.css'
import './EndScreen.css'

const PODIUM_SIZE = 3
// Au-delà, les lignes suivant le podium passent sur deux colonnes pour tenir à l'écran.
const SINGLE_COLUMN_MAX_ROWS = 6
// Avec la carte de l'appli (jusqu'à 12 joueurs) : liste en haut de sa colonne, deux colonnes dès 5 lignes, pour
// laisser le coin bas droit libre dès l'arrivée de l'écran (rien ne bouge quand la carte apparaît).
const SINGLE_COLUMN_MAX_ROWS_WITH_APP_CARD = 4
// La danse de fin commence quand le 1er a fini de monter sur le podium (animation d'arrivée de 500 ms).
const DANCE_START_DELAY_MS = 500

// Vrai une fois passé delayMs après startedAt (heure du serveur) : un seul minuteur, pas de
// rafraîchissement continu sur la box. Après un rechargement de la TV, le délai déjà écoulé compte.
function useDelayPassed(startedAt: number, delayMs: number): boolean {
  const offsetMs = useServerTimeOffset()
  // Phase dont le délai est passé (startedAt), lue une fois à l'affichage, puis par le minuteur.
  const [passedFor, setPassedFor] = useState<number | null>(() =>
    estimateServerNow(offsetMs) >= startedAt + delayMs ? startedAt : null,
  )
  useEffect(() => {
    const remainingMs = startedAt + delayMs - estimateServerNow(offsetMs)
    const timer = setTimeout(() => setPassedFor(startedAt), Math.max(0, remainingMs))
    return () => clearTimeout(timer)
  }, [startedAt, delayMs, offsetMs])
  return delayMs <= 0 || passedFor === startedAt
}

// Fin de partie. Suspense : « Et le grand gagnant est… » pendant le roulement de tambour (spec 17),
// puis le podium (même durée que le son, SUSPENSE_DRUMROLL_MS).
export function EndScreen({ session }: { session: PublicSession }) {
  const podiumStartMs = session.settings.suspense === true ? SUSPENSE_DRUMROLL_MS : 0
  const isDrumrollOver = useDelayPassed(session.phaseStartedAt, podiumStartMs)

  if (!isDrumrollOver) {
    return (
      <main className="screen end end-suspense">
        <QuizNameLine place="end" />
        <h1 className="hero-title end-suspense-title">{session.settings.teams ? strings.end.suspenseTeams : strings.end.suspense}</h1>
      </main>
    )
  }
  return <EndPodium session={session} podiumStartMs={podiumStartMs} />
}

// Podium final : le 3e, le 2e, puis le 1er arrivent l'un après l'autre (PODIUM_ENTRY_STEP_MS d'écart),
// chacun avec son son ; le reste du classement est déjà là, les confettis partent avec le 1er. Monté
// après le roulement en Suspense.
function EndPodium({ session, podiumStartMs }: { session: PublicSession; podiumStartMs: number }) {
  const entryDelay = useEntryDelay(session.phaseStartedAt)
  const delays = [0, 1, 2].map((place) => entryDelay(podiumEntryMs(place, podiumStartMs)))
  // Confettis à l'arrivée du 1er, avec le tada, puis pluie légère ; la danse commence une fois le 1er posé.
  const isFirstIn = useDelayPassed(session.phaseStartedAt, podiumEntryMs(0, podiumStartMs))
  const isDancing = useDelayPassed(session.phaseStartedAt, podiumEntryMs(0, podiumStartMs) + DANCE_START_DELAY_MS)
  // Carte « À vous d'organiser… » : END_APP_CARD_DELAY_MS après que le 1er est posé, jusqu'à 12 joueurs. Le choix du
  // prochain jeu remplace cet écran par le salon d'attente (ReceiverScreen) : la carte n'y est jamais. Jamais en
  // Groupe : le podium des équipes et les meilleurs joueurs occupent toute la largeur, aucun coin n'est libre.
  const hasAppCard = !session.settings.teams && showsEndAppCard(Object.keys(session.players).length)
  const isAppCardTime = useDelayPassed(session.phaseStartedAt, podiumEntryMs(0, podiumStartMs) + DANCE_START_DELAY_MS + END_APP_CARD_DELAY_MS)
  const appCard = hasAppCard && isAppCardTime && <EndAppCard />
  const confetti = isFirstIn && (
    <>
      <Confetti />
      <ConfettiRain />
    </>
  )
  const players = sortByRank(session.players)
  const others = players.slice(PODIUM_SIZE)
  const isCrowded = others.length > (hasAppCard ? SINGLE_COLUMN_MAX_ROWS_WITH_APP_CARD : SINGLE_COLUMN_MAX_ROWS)

  // Groupe : podium des équipes, puis les meilleurs joueurs (maquette G3).
  if (session.settings.teams) {
    return (
      <main className="screen end">
        {confetti}
        <QuizNameLine place="end" />
        <h1 className="hero-title end-team-title">{teamEndTitle(session)}</h1>
        <TeamPodium session={session} delays={delays} dance={isDancing} />
      </main>
    )
  }

  return (
    <main className={hasAppCard ? 'screen end has-app-card' : 'screen end'}>
      {confetti}
      <QuizNameLine place="end" />
      <h1 className="hero-title">{strings.end.title}</h1>
      <div className={isCrowded ? 'end-body is-crowded' : 'end-body'}>
        <Podium players={players.slice(0, PODIUM_SIZE)} delays={delays} dance={isDancing} />
        <RankingList players={others} columns={isCrowded ? 2 : 1} dance={isDancing} />
      </div>
      {appCard}
    </main>
  )
}
