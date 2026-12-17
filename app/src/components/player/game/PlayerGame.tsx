import { voteProgress, withHiddenBluffChoices } from '@shared/bluff';
import { withDisplayTypography } from '@shared/typography';
import { CORRECT_ANSWER_POINTS, isKnownAnswerMode } from '@shared/constants';
import { isDrawGuesser } from '@shared/drawGuess';
import { hasRankingStep, isAwaitingHost, nextQuestionCountdown, upcomingQuestionNumber } from '@shared/gameFlow';
import { answeredProgress, connectedPlayerIds } from '@shared/players';
import { SUSPENSE_DRUMROLL_MS } from '@shared/sound';
import { revealStreak } from '@shared/streak';
import { bestPlayerByTeam, rankInTeam, teamRanking } from '@shared/teams';
import { isTvPresent } from '@shared/tvPresence';
import type { PlayerId, PlayerResult, PublicSession } from '@shared/types';
import { isImageCancelled, isImageGame, nextImageProgress, progressUnitOf } from '@shared/zoomGame';
import { zoomRevealSizes, type ZoomRevealSizes } from '@shared/zoomRevealFit';
import { useState, type ReactNode } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FittedLine } from '@/components/ui/FittedLine';
import { Screen } from '@/components/ui/Screen';
import { textStyles } from '@/components/ui/textStyles';
import { AppColors, AppFonts, type AppBackgroundName } from '@/constants/appTheme';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import { useDelayPassed } from '@/hooks/useDelayPassed';
import type { PlayerBluff } from '@/lib/playerBluff';
import type { PlayerDraw } from '@/lib/playerDraw';
import { progressText } from '@/lib/progressText';
import {
  correctChoiceIndex,
  effectiveAnswer,
  isFreeText,
  myResult,
  rankedPlayers,
  revealOutcome,
  type AnswerState,
  type GivenAnswer,
} from '@/lib/playerGame';

import { AnswerSentView, ValidationWaitView } from './AnswerSentView';
import { BluffRevealView, BluffVoteView, BluffWriteView, type BluffProgressPlayer } from './BluffViews';
import { useReduceMotion } from '@/components/ui/motion';
import { Confetti } from './Confetti';
import { FreeQuestionView } from './FreeQuestionView';
import type { PhaseTiming } from './phaseTiming';
import { QuestionHeader } from './QuestionHeader';
import { QuestionView } from './QuestionView';
import { CancelledImageView, RevealView, type FreeRevealInfo } from './RevealView';
import { CelebrationPieces, CelebrationRays, type CoinCenter } from './RevealCelebration';
import { DrawerTopBar, DrawerView, DrawGuessView, DrawRevealView, DrawSpectatorView, isDrawerLandscape, type DrawerTopBarProps } from './DrawViews';
import { EndView, OutdatedView, PausedView, StartingView, WaitingView } from './StatusViews';
import { TeamEndScreen, type TeamGameInfo } from './TeamViews';
import { AwaitingScoresPhase, ScoresPhase, WaitHeader, type WaitInfo } from './TransitionViews';

export interface PlayerGameProps {
  // Champs publics de la session (jamais answers) : mêmes données pour la démo et la vraie partie.
  session: PublicSession;
  uid: PlayerId;
  serverOffsetMs: number;
  // Réponse locale à la question courante (appui en cours, refus…).
  answer: AnswerState;
  // Index de la proposition, ou texte saisi en Réponse libre.
  onAnswer: (given: GivenAnswer) => void;
  // Message affiché au-dessus de l'écran (profil modifié au moment du lancement).
  notice?: string;
  // Hôte : pied d'écran fixe (bouton des contrôles, Reprendre, Changer de jeu / Quitter), qui réserve
  // sa place sous le contenu, et calque par-dessus l'écran (panneau des contrôles).
  footer?: ReactNode;
  overlay?: ReactNode;
  // Bluff : proposition, verdict et vote du joueur (useBluff) ; absent hors d'une partie de Bluff.
  bluff?: PlayerBluff | null;
  // Dessine-moi : mot du dessinateur et envoi de son dessin (useDraw) ; absent hors de ce jeu.
  draw?: PlayerDraw | null;
  // Quiz fixe ou blind test : titre et niveau, en haut de l'écran de fin (jamais pendant les questions).
  quizName?: string | null;
  // Joueur dans l'appli : lien « Quitter la partie », en pied d'écran sur les écrans d'attente seulement.
  quitLink?: ReactNode;
}

// Bonus de rapidité contenu dans les points d'une bonne réponse (option Rapidité seulement).
function speedBonusOf(session: PublicSession, result: PlayerResult | undefined): number | undefined {
  if (!session.settings.speedBonus || !result?.correct) return undefined;
  return result.points - CORRECT_ANSWER_POINTS;
}

// Écran du joueur pendant la partie, en plein écran, choisi d'après l'état de la session.
// Aucun accès à Firebase : la page parente fournit les données.
// Bluff : propositions masquées par l'hôte remplacées par « ••• » avant tout affichage. Textes de la partie avec
// leurs espaces insécables (affichage seulement).
export function PlayerGame(props: PlayerGameProps) {
  return <PlayerGameScreen {...props} session={withDisplayTypography(withHiddenBluffChoices(props.session))} />;
}

function PlayerGameScreen(props: PlayerGameProps) {
  const { session, uid } = props;
  // Suspense : le classement final attend la fin du roulement de tambour de la TV (spec 17).
  const isSuspenseEnd = session.status === 'ended' && session.settings.suspense === true;
  const isEndShown = useDelayPassed(session.phaseStartedAt, isSuspenseEnd ? SUSPENSE_DRUMROLL_MS : 0, props.serverOffsetMs);
  const outcome = session.status === 'reveal' ? revealOutcome(myResult(session, uid)) : undefined;
  // Fond festif seulement pour une bonne réponse ; ton plus doux sinon.
  const background: AppBackgroundName = outcome === 'correct' ? 'celebration' : 'main';
  // Écran « Bonne réponse » (Quiz, Blind test) : rayons, éclat et étoiles autour de la pièce ; sinon confettis, une fois
  // à la révélation d'une bonne réponse (Bluff, Gribouille) et à la fin de partie.
  const isCelebrating = outcome === 'correct' && !session.reveal?.stats.bluffChoices && session.settings.answerMode !== 'draw';
  const isCalm = useReduceMotion();
  const [coinCenter, setCoinCenter] = useState<CoinCenter | null>(null);
  const celebration = isCelebrating && !isCalm ? coinCenter : null;
  const showConfetti = (outcome === 'correct' && !isCelebrating) || (session.status === 'ended' && isEndShown);
  // Dessinateur pendant sa manche : la page ne défile pas (le doigt dessine). En paysage (E2), son en-tête
  // est dans le panneau de droite et l'écran prend toute la largeur.
  const isDrawing = isDrawerNow(props);
  const zoomSizes = useZoomRevealSizes({ ...props, session });
  const window = useWindowDimensions();
  const isDrawingLandscape = isDrawing && isDrawerLandscape(window.width, window.height);
  return (
    <View style={styles.root}>
      <Screen
        background={background}
        backdrop={celebration ? <CelebrationRays center={celebration} /> : undefined}
        header={isEndShown && !isDrawingLandscape ? questionTopBar(props) : undefined}
        footer={props.footer ?? (isQuitShown(props) ? props.quitLink : undefined)}
        // Classement (sauf Groupe) : tout tient, les lignes rétrécissent plutôt que de faire défiler.
        scrollable={!isDrawing && !(session.status === 'scores' && !session.settings.teams)}
        wide={isDrawingLandscape}
        keyboardShowsBottom>
        {props.notice && <Text style={[textStyles.body, styles.notice]}>{props.notice}</Text>}
        {isEndShown && session.status === 'ended' && props.quizName && (
          <FittedLine text={props.quizName} style={styles.quizName} minSize={QUIZ_NAME_MIN_SIZE} />
        )}
        {isEndShown ? renderView(props, setCoinCenter, zoomSizes) : <SuspenseEndView isTeams={session.settings.teams} />}
      </Screen>
      {celebration && <CelebrationPieces key={session.phaseStartedAt} center={celebration} />}
      {showConfetti && <Confetti key={`${session.status}-${session.phaseStartedAt}`} />}
      {props.overlay}
    </View>
  );
}

// Écrans où le joueur peut quitter sans rien perdre : attente après sa réponse, validation, révélation,
// classement, pause et fin ; jamais pendant qu'il répond, écrit, vote ou dessine.
function isQuitShown({ session, uid, answer, bluff, draw }: PlayerGameProps): boolean {
  switch (session.status) {
    case 'validation':
    case 'reveal':
    case 'scores':
    case 'paused':
    case 'ended':
      return true;
    case 'question':
      return !bluff && !draw && effectiveAnswer(session, uid, answer).kind === 'sent';
    default:
      return false;
  }
}

// Dessine-moi : le joueur est le dessinateur de la manche en cours (jamais l'hôte, décision D1).
function isDrawerNow({ session, uid, draw }: PlayerGameProps): boolean {
  return Boolean(draw) && session.status === 'question' && session.drawTurn?.drawer === uid;
}

// Question et vote du Bluff : numéro de la question et minuteur (maquette S1), fixés en haut de l'écran
// (hors de la zone qui défile : le clavier ne les fait jamais sortir de l'écran).
function questionTopBar(props: PlayerGameProps): ReactNode {
  const { session, serverOffsetMs, bluff } = props;
  const isQuestion = session.status === 'question' && session.currentQuestion !== undefined;
  const isVote = session.status === 'vote' && session.currentQuestion?.choices !== undefined && Boolean(bluff);
  if (!isQuestion && !isVote) return undefined;
  const timing: PhaseTiming = { phaseStartedAt: session.phaseStartedAt, phaseEndsAt: session.phaseEndsAt, serverOffsetMs };
  if (session.drawTurn && isDrawerNow(props)) {
    return <DrawerTopBar key={session.drawTurn.round} {...drawerHeaderOf(props, timing)} />;
  }
  // Vote du Bluff sans minuteur : « X/Y ont voté » et leur proportion à la place du temps.
  const votes = isVote ? voteProgress(session) : undefined;
  return (
    <QuestionHeader
      progress={progressText(session)}
      hidesSeconds={isImageGame(session.settings)}
      timing={votes ? undefined : timing}
      votes={votes}
    />
  );
}

// En-tête du dessinateur (manche, temps, mot, « Changer de mot »).
function drawerHeaderOf(props: PlayerGameProps, timing: PhaseTiming): DrawerTopBarProps {
  const { session, draw } = props;
  return {
    word: draw?.word ?? null,
    round: session.currentIndex,
    roundCount: session.questionCount,
    timing,
    canChangeWord: draw?.canChangeWord ?? false,
    onChangeWord: () => draw?.onChangeWord(),
  };
}

// Suspense : « Et le grand gagnant est… » sur le téléphone aussi, pour ne rien révéler avant la TV.
function SuspenseEndView({ isTeams }: { isTeams: boolean }) {
  const texts = strings.game.ended;
  return (
    <View style={styles.suspense}>
      <Text style={[textStyles.hero, styles.notice]}>{isTeams ? texts.suspenseTeams : texts.suspense}</Text>
      <Text style={[textStyles.muted, styles.notice]}>{texts.suspenseHint}</Text>
    </View>
  );
}

// Réponse libre : ce que la révélation du joueur rappelle (S2). undefined en Choix multiples.
function freeRevealInfo(session: PublicSession, result: PlayerResult | undefined, answer: AnswerState): FreeRevealInfo | undefined {
  const { currentQuestion: question, reveal } = session;
  if (!question || question.options || !reveal) return undefined;
  const given = answer.kind === 'idle' || !isFreeText(answer.given) ? null : answer.given;
  const info: FreeRevealInfo = { title: reveal.correctAnswer, given, speedBonus: session.settings.speedBonus };
  // Blind test « both » : titre et artiste séparés, chacun jugé à part.
  if (question.ask === 'both' && reveal.music) {
    info.title = reveal.music.title;
    info.artist = reveal.music.artist;
    info.parts = result?.parts ?? { title: false, artist: false };
  }
  return info;
}

// Groupe : équipe du joueur, classement des équipes et rang dans l'équipe (données publiques).
function teamInfoOf(session: PublicSession, uid: PlayerId): TeamGameInfo | undefined {
  const team = session.players[uid]?.team;
  if (!session.settings.teams || !team) return undefined;
  return { team, rows: teamRanking(session), inTeam: rankInTeam(session.players, uid), isImages: isImageGame(session.settings) };
}

// Blur, en équipes : points de l'équipe du joueur pour cette image, et mauvaises lettres différentes touchées.
function zoomTeamResult(session: PublicSession, team: TeamGameInfo | undefined): string | null {
  if (!team?.isImages) return null;
  const points = session.teamPoints?.[session.currentIndex]?.[team.team];
  return points === undefined ? null : strings.game.zoom.teamResult(points, session.reveal?.teamErrors?.[team.team] ?? 0);
}

// Hauteur du pied fixe : lien « Quitter la partie », ou boutons de l'hôte qui joue.
const QUIT_FOOTER_HEIGHT = 68;
const HOST_FOOTER_HEIGHT = 140;

// Blur : tailles du résultat pour que la bonne réponse se voie sans défiler ; null : tailles habituelles (toujours
// dans les autres jeux).
function useZoomRevealSizes(props: PlayerGameProps): ZoomRevealSizes | null {
  const { width, height, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { session, uid, quitLink, footer } = props;
  if (session.status !== 'reveal' || !isImageGame(session.settings) || !session.reveal) return null;
  const footerHeight = footer ? HOST_FOOTER_HEIGHT : quitLink ? QUIT_FOOTER_HEIGHT : 0;
  const outcome = revealOutcome(myResult(session, uid));
  const team = teamInfoOf(session, uid);
  const isCancelled = isImageCancelled(session);
  return zoomRevealSizes(
    {
      title: isCancelled ? strings.game.zoom.cancelledTitle : strings.game.reveal.titles[outcome],
      hasTeam: team !== undefined,
      line: isCancelled ? strings.game.zoom.cancelledNote : zoomTeamResult(session, team),
      hasCoin: !isCancelled,
      hasStreak: !isCancelled && revealStreak(session, uid) !== null,
      hasAnswerLabel: isCancelled || outcome !== 'correct',
      answer: session.reveal.correctAnswer,
    },
    { width, height: height - insets.top - insets.bottom - footerHeight, fontScale },
  );
}

// Blocs du résultat : ceux de l'écran directement, ou resserrés ensemble (Blur, petit écran).
function RevealStack({ sizes, children }: { sizes: ZoomRevealSizes | null; children: ReactNode }) {
  return sizes ? <View style={{ flexGrow: 1, gap: sizes.gap }}>{children}</View> : <>{children}</>;
}

// Numéro et total annoncés pour la question suivante ; null après la dernière.
function upcomingProgress(session: PublicSession): { number: number; total: number } | null {
  const number = upcomingQuestionNumber(session);
  if (number === null || session.questionCount === undefined) return null;
  return isImageGame(session.settings) ? nextImageProgress(session) : { number, total: session.questionCount };
}

// Bluff : joueurs connectés, allumés quand ils ont fini (proposition acceptée, ou vote).
function bluffProgress(session: PublicSession, done: Record<PlayerId, true> | undefined): BluffProgressPlayer[] {
  return connectedPlayerIds(session.players).map((id) => ({ id, avatar: session.players[id].avatar, done: done?.[id] === true }));
}

// Groupe : nom de l'équipe du dessinateur, si le joueur est dans une autre équipe (il regardait).
function otherTeamRound(session: PublicSession, uid: PlayerId): string | null {
  const drawerTeam = session.drawTurn && session.players[session.drawTurn.drawer]?.team;
  if (!session.settings.teams || !drawerTeam || session.players[uid]?.team === drawerTeam) return null;
  return strings.teams.names[drawerTeam];
}

function renderView(props: PlayerGameProps, onCoinCenter: (center: CoinCenter) => void, zoomSizes: ZoomRevealSizes | null): ReactNode {
  const { session, uid, serverOffsetMs, answer, onAnswer, bluff, draw } = props;
  if (!isKnownAnswerMode(session.settings.answerMode)) return <OutdatedView />;
  const timing: PhaseTiming = {
    phaseStartedAt: session.phaseStartedAt,
    phaseEndsAt: session.phaseEndsAt,
    serverOffsetMs,
  };
  const ranked = rankedPlayers(session.players);
  const { currentIndex: index } = session;
  const countdown = nextQuestionCountdown(session);
  const team = teamInfoOf(session, uid);
  const wait: WaitInfo | null = countdown && {
    timing: { phaseStartedAt: countdown.startsAt, phaseEndsAt: countdown.endsAt, serverOffsetMs },
    isLastQuestion: countdown.isLastQuestion,
    unit: progressUnitOf(session),
  };

  switch (session.status) {
    case 'starting':
      return <StartingView timing={timing} isImages={isImageGame(session.settings)} />;
    case 'question': {
      const question = session.currentQuestion;
      if (!question) return <WaitingView />;
      if (draw && session.drawTurn) {
        const { drawTurn } = session;
        if (drawTurn.drawer === uid) {
          return <DrawerView key={drawTurn.round} session={session} draw={draw} header={drawerHeaderOf(props, timing)} />;
        }
        const drawerName = session.players[drawTurn.drawer]?.name ?? '';
        if (isDrawGuesser(session, uid)) return <DrawGuessView key={drawTurn.round} turn={drawTurn} drawerName={drawerName} draw={draw} />;
        const drawerTeam = session.players[drawTurn.drawer]?.team;
        const team = drawerTeam ? strings.teams.names[drawerTeam] : '';
        return <DrawSpectatorView turn={drawTurn} drawerName={drawerName} team={team} />;
      }
      if (bluff) {
        const progress = bluffProgress(session, session.bluffedBy?.[index]);
        return <BluffWriteView key={index} {...{ question, bluff, progress }} showQuestion={!isTvPresent(session)} />;
      }
      const current = effectiveAnswer(session, uid, answer);
      const common = { question };
      const progress = answeredProgress(session.players, session.answeredBy?.[index]);
      if (current.kind === 'sent') return <AnswerSentView {...common} given={current.given} progress={progress} />;
      // Réponse libre : pas de propositions publiées, le joueur tape sa réponse.
      return question.options ? (
        <QuestionView {...common} answer={current} onAnswer={onAnswer} />
      ) : (
        <FreeQuestionView key={index} {...common} answer={current} onAnswer={onAnswer} />
      );
    }
    case 'vote': {
      const question = session.currentQuestion;
      if (!question?.choices || !bluff) return <WaitingView />;
      const progress = bluffProgress(session, session.votedBy?.[index]);
      return <BluffVoteView key={index} {...{ question, bluff, progress }} showQuestion={!isTvPresent(session)} />;
    }
    case 'reveal': {
      if (!session.reveal) return <WaitingView />;
      if (draw) {
        const drawer = session.drawTurn && session.players[session.drawTurn.drawer];
        return (
          <>
            {wait && <WaitHeader step={0} wait={wait} withRanking={hasRankingStep(session)} />}
            <DrawRevealView
              word={session.reveal.correctAnswer}
              drawerName={drawer?.name ?? null}
              result={myResult(session, uid)}
              playingTeam={otherTeamRound(session, uid)}
              isDrawer={session.drawTurn?.drawer === uid}
              isCancelled={session.reveal.stats.drawCancelled === true}
            />
          </>
        );
      }
      const result = myResult(session, uid);
      const bluffChoices = session.reveal.stats.bluffChoices;
      if (bluffChoices) {
        return (
          <>
            {wait && <WaitHeader step={0} wait={wait} withRanking={hasRankingStep(session)} />}
            <BluffRevealView choices={bluffChoices} result={result} uid={uid} players={session.players} streak={revealStreak(session, uid)} />
            {isAwaitingHost(session) && uid !== session.hostUid && <Text style={[textStyles.muted, styles.notice]}>{strings.game.awaitingHost}</Text>}
          </>
        );
      }
      if (isImageGame(session.settings) && isImageCancelled(session)) {
        return (
          <RevealStack sizes={zoomSizes}>
            {wait && <WaitHeader step={0} wait={wait} withRanking={hasRankingStep(session)} compact={zoomSizes ?? undefined} />}
            <CancelledImageView
              correctAnswer={session.reveal.correctAnswer}
              correctChoice={correctChoiceIndex(session)}
              options={session.currentQuestion?.options}
              team={team?.team}
              sizes={zoomSizes}
            />
            {isAwaitingHost(session) && uid !== session.hostUid && <Text style={[textStyles.muted, styles.notice]}>{strings.game.awaitingHost}</Text>}
          </RevealStack>
        );
      }
      return (
        <RevealStack sizes={zoomSizes}>
          {wait && <WaitHeader step={0} wait={wait} withRanking={hasRankingStep(session)} compact={zoomSizes ?? undefined} />}
          <RevealView
            outcome={revealOutcome(result)}
            points={result?.points ?? 0}
            speedBonus={speedBonusOf(session, result)}
            correctAnswer={session.reveal.correctAnswer}
            correctChoice={correctChoiceIndex(session)}
            options={session.currentQuestion?.options}
            free={freeRevealInfo(session, result, answer)}
            team={team?.team}
            teamResult={zoomTeamResult(session, team)}
            streak={revealStreak(session, uid)}
            onCoinCenter={onCoinCenter}
            sizes={zoomSizes}
          />
          {/* Pas à pas : l'hôte passera à la suite (aussi après une reconnexion pendant l'attente). L'hôte qui joue a le bouton. */}
          {isAwaitingHost(session) && uid !== session.hostUid && (
            <Text style={[textStyles.muted, styles.notice]}>{strings.game.awaitingHost}</Text>
          )}
        </RevealStack>
      );
    }
    case 'scores':
      // Pas à pas : classement en attente de l'hôte (aussi après une reconnexion).
      if (isAwaitingHost(session)) return <AwaitingScoresPhase session={session} uid={uid} team={team} />;
      if (!wait) return <WaitingView />;
      return (
        <ScoresPhase
          key={`${session.phaseStartedAt}-${session.phaseEndsAt}`}
          session={session}
          uid={uid}
          phase={timing}
          unit={wait.unit}
          upcoming={upcomingProgress(session)}
          team={team}
        />
      );
    case 'paused':
      return <PausedView />;
    case 'ended':
      return team ? (
        <TeamEndScreen info={team} players={ranked} uid={uid} isBestOfTeam={bestPlayerByTeam(session.players)[team.team] === uid} />
      ) : (
        <EndView players={ranked} uid={uid} />
      );
    case 'validation':
      return <ValidationWaitView given={answer.kind === 'idle' ? null : answer.given} />;
    case 'lobby':
      return <WaitingView />;
  }
}

const QUIZ_NAME_SIZE = 16;
const QUIZ_NAME_MIN_SIZE = 11;

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  quizName: {
    color: AppColors.textMuted,
    fontFamily: AppFonts.extraBold,
    fontSize: QUIZ_NAME_SIZE,
    textAlign: 'center',
  },
  notice: {
    textAlign: 'center',
  },
  suspense: {
    flexGrow: 1,
    justifyContent: 'center',
    gap: Spacing.three,
  },
});
