import { bluffHideUpdate, hideableBluffs, voteProgress } from '@shared/bluff';
import type { ValidationDecisions } from '@shared/freeAnswers';
import { isClassicQuestion } from '@shared/gameQuestions';
import { hostLeaveOf, hostNoticeOf } from '@shared/hostAbsence';
import {
  endUpdate,
  hostControls,
  keepsHostedCode,
  pauseUpdate,
  cancelNextGameUpdate,
  chooseNextGameUpdate,
  resumeUpdate,
  type HostControls,
  type SessionUpdate,
} from '@shared/hostEngine';
import { withStoredDefaults } from '@shared/publicFields';
import { isValidRoomCode, normalizeRoomCode } from '@shared/roomCode';
import { soundSettingsOf } from '@shared/sound';
import type { GameQuestion, Question, Session, SoundSettings } from '@shared/types';
import { expectedAnswer, reviewCounts, reviewGroups, type ReviewGroup } from '@shared/validationReview';
import { isImageGame } from '@shared/zoomGame';
import { useKeepAwake } from 'expo-keep-awake';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { HostControlsBar, HostControlsPanel, HostNextButton, nextLabel, type HostActions } from '@/components/host/HostControls';
import { HostLobby } from '@/components/host/lobby/HostLobby';
import { TvCastButton } from '@/components/host/TvCastButton';
import { HostValidation } from '@/components/host/validation/HostValidation';
import { BadgeNotice, badgeToastDelayMs } from '@/components/badges/LazyBadges';
import { PlayerGame } from '@/components/player/game/PlayerGame';
import { BigButton } from '@/components/ui/BigButton';
import { GameUnavailable } from '@/components/ui/GameUnavailable';
import { Screen } from '@/components/ui/Screen';
import { textStyles } from '@/components/ui/textStyles';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import { useAnswer } from '@/hooks/useAnswer';
import { useBluff } from '@/hooks/useBluff';
import { useZoomEnabled } from '@/hooks/useZoomEnabled';
import { markQuestionsPlayed } from '@/lib/playedQuestions';
import { useDraw } from '@/hooks/useDraw';
import { useAudioUrls } from '@/hooks/useAudioUrls';
import { useBadgeTracking } from '@/hooks/useBadgeTracking';
import { useAudioSourceSetting } from '@/hooks/useAudioSourceSetting';
import { useBlindTestEnabled } from '@/hooks/useBlindTestEnabled';
import { useCastGame, type CastGame } from '@/hooks/useCastGame';
import { useGameQuestions } from '@/hooks/useGameQuestions';
import { useHostEngine } from '@/hooks/useHostEngine';
import { useHostScreenProblem } from '@/hooks/useHostScreenProblem';
import { useHostAbsence, type HostConnection } from '@/hooks/useHostAbsence';
import { useEndScreenLeave, useLeaveGuard } from '@/hooks/useLeaveGuard';
import { useLiveValue } from '@/hooks/useLiveValue';
import { useLobbyCleanup } from '@/hooks/useLobbyCleanup';
import { usePlayedQuizName } from '@/hooks/usePlayedQuizName';
import { usePresence } from '@/hooks/usePresence';
import { useServerTimeOffset } from '@/hooks/useServerTimeOffset';
import { confirmAction } from '@/lib/confirm';
import { cancelHostAbsenceMarker } from '@/lib/hostAbsence';
import { applyHostAction, deleteGame, publishAudioUrl } from '@/lib/hostGame';
import { clearHostedGameCode, saveHostedGameCode } from '@/lib/hostedGameStorage';
import { publishSound, saveSoundPreferences } from '@/lib/soundPreferences';

// Écran de l'hôte : salon (HostLobby), puis la partie, pilotée par le
// moteur (useHostEngine) tant que cet écran est affiché.
export default function HostScreen() {
  const params = useLocalSearchParams<{ code: string }>();
  const code = normalizeRoomCode(params.code ?? '');

  return isValidRoomCode(code) ? (
    <RetryableHostSession code={code} />
  ) : (
    <Screen>
      <Text style={textStyles.error}>{strings.hostLobby.notHost}</Text>
    </Screen>
  );
}

// « Réessayer » (connexion impossible) : la partie est relue depuis le début.
function RetryableHostSession({ code }: { code: string }) {
  const [attempt, setAttempt] = useState(0);
  return <HostSession key={attempt} code={code} onRetry={() => setAttempt((count) => count + 1)} />;
}

function HostSession({ code, onRetry }: { code: string; onRetry: () => void }) {
  // Seul l'hôte peut lire sa session d'un bloc : un refus signifie « pas l'hôte », « introuvable » ou un doute.
  const session = useLiveValue<Session>(`sessions/${code}`);
  const problem = useHostScreenProblem(code, session);
  // La base ne stocke pas les objets vides (players, reveal.stats) : complétés par withStoredDefaults.
  // Objet recréé seulement quand la session change (le moteur se recalcule sur ce changement).
  const value = session.kind === 'ready' ? session.value : null;
  const current = useMemo(() => value && withStoredDefaults(value), [value]);
  const wasRemoved = session.kind === 'ready' && session.wasRemoved;

  // Partie supprimée pendant l'absence de l'hôte : plus d'écriture de départ, plus de reprise.
  useEffect(() => {
    if (!wasRemoved) return;
    cancelHostAbsenceMarker(code).catch((error: unknown) => console.warn('[absence] Annulation impossible', error));
    void clearHostedGameCode();
  }, [code, wasRemoved]);

  // Introuvable ou terminée : le code gardé (« Reprendre la partie ») est oublié en revenant à l'accueil ;
  // connexion impossible : il est gardé (simple problème de réseau, peut-être).
  if (problem) {
    return (
      <Screen>
        <GameUnavailable
          kind={problem.kind}
          reference={problem.reference}
          onRetry={onRetry}
          onHome={problem.kind === 'gone' ? () => void clearHostedGameCode() : undefined}
        />
      </Screen>
    );
  }
  if (session.kind !== 'ready') {
    return (
      <Screen>
        <Text style={textStyles.body}>{strings.hostLobby.loading}</Text>
      </Screen>
    );
  }
  if (current === null && wasRemoved) {
    return (
      <Screen>
        <Text style={[textStyles.body, styles.centered]}>{strings.hostGame.gameDeleted}</Text>
        <BigButton label={strings.hostGame.backToCatalog} onPress={() => router.replace('/')} />
      </Screen>
    );
  }
  if (current === null) return null;
  return <HostGame code={code} session={current} />;
}

// Question à choix ou à saisie (validation du Contrôle) ; jamais une question de Bluff ni de dessin.
function classicQuestion(question: GameQuestion | undefined): Question | undefined {
  return question && isClassicQuestion(question) ? question : undefined;
}

// Partie en cours : de STARTING jusqu'avant END.
function isInProgress(session: Session): boolean {
  return session.status !== 'lobby' && session.status !== 'ended';
}

function HostGame({ code, session }: { code: string; session: Session }) {
  const questions = useGameQuestions(code, session);
  const serverOffsetMs = useServerTimeOffset();
  const uid = session.hostUid;
  const isRegistered = session.players[uid] !== undefined;
  const inProgress = isInProgress(session);

  const connection = useHostAbsence(code, session, serverOffsetMs);
  const gameQuestions = questions.kind === 'ready' ? questions.questions : null;
  // Blind test : adresses des extraits, récupérées dès le salon et renouvelées avant expiration.
  const isBlindTestEnabled = useBlindTestEnabled() === true;
  const isZoomEnabled = useZoomEnabled() === true;
  const audioSourceSetting = useAudioSourceSetting();
  const audio = useAudioUrls(gameQuestions, isBlindTestEnabled, audioSourceSetting);
  const engine = useHostEngine({
    code,
    session,
    questions: gameQuestions,
    serverOffsetMs,
    canWrite: connection.canWrite,
    audioUrls: audio.urls,
  });
  // Blur : l'image annulée est remplacée par la première image de réserve encore libre, jouée à la fin.
  function cancelImage() {
    const replacement = questions.kind === 'ready' ? questions.refs[session.questionCount ?? 0] : undefined;
    if (replacement) void markQuestionsPlayed([replacement]);
    engine.cancelImage();
  }
  // Même présence que les autres joueurs : il compte dans les joueurs connectés.
  usePresence(code, isRegistered ? uid : null);
  const cast = useCastGame(code, session, connection.canWrite, serverOffsetMs);
  // Départ volontaire confirmé, avant de quitter l'écran : partie en cours, pause puis heure de départ notée ;
  // salon, heure de départ notée (joueurs et TV : « En attente de l'hôte… », partie supprimée sans retour dans
  // les 5 min). Pas hors ligne : les écritures partiraient en retard ; l'écriture onDisconnect du serveur s'en charge.
  const leave = hostLeaveOf(session.status);
  useLeaveGuard(
    leave !== null,
    async () => {
      if (!connection.canWrite) return;
      if (leave === 'game') await applyHostAction(code, pauseUpdate, Date.now() + serverOffsetMs);
      await connection.leave();
    },
    leave === 'lobby' ? strings.leaveLobby : strings.leaveGame,
  );
  useLobbyCleanup(code, session);
  // Badges (spec 20) : un seul suivi sur le téléphone de l'hôte, en joueur s'il joue, sinon en organisateur.
  const badges = useBadgeTracking(code, uid, isRegistered ? 'player' : 'organizer', session, true);

  // Adresse renouvelée pendant la partie : republiée pour l'extrait en cours (aussi pendant une pause).
  useEffect(() => {
    if (!gameQuestions || !connection.canWrite || !inProgress) return;
    publishAudioUrl(code, gameQuestions, audio.urls).catch((error: unknown) =>
      console.warn('[audio] Adresse non republiée', error),
    );
  }, [code, gameQuestions, audio.urls, connection.canWrite, inProgress]);

  // « Reprendre la partie » après une relance de l'app : code gardé tant que le salon continue (aussi après
  // Changer de jeu, pendant le choix du prochain jeu) ; oublié sur l'écran de fin, sans choix en cours.
  const keepsCode = keepsHostedCode(session);
  useEffect(() => {
    void (keepsCode ? saveHostedGameCode(code) : clearHostedGameCode());
  }, [code, keepsCode]);

  return (
    <>
      {inProgress && <KeepScreenOn />}
      {session.status === 'lobby' ? (
        <HostLobby
          code={code}
          session={session}
          questions={questions}
          serverOffsetMs={serverOffsetMs}
          cast={cast}
          audio={{ ...audio, isEnabled: isBlindTestEnabled }}
          isZoomEnabled={isZoomEnabled}
        />
      ) : (
        <HostInGame
          code={code}
          session={session}
          serverOffsetMs={serverOffsetMs}
          isRegistered={isRegistered}
          question={classicQuestion(gameQuestions?.[session.currentIndex])}
          onSkip={engine.skip}
          onCancelDraw={engine.cancelDrawRound}
          onCancelImage={cancelImage}
          isWriteRefused={engine.isWriteRefused}
          connection={connection}
          cast={cast}
        />
      )}
      <BadgeNotice badges={badges.unlocked} delayMs={badgeToastDelayMs(session)} onDismiss={badges.dismiss} />
    </>
  );
}

// L'hôte est l'autorité de la partie : si son téléphone se verrouille, la partie se fige.
// Écran maintenu allumé tant que ce composant est affiché (de STARTING à END).
function KeepScreenOn() {
  useKeepAwake();
  return null;
}

interface HostInGameProps {
  code: string;
  session: Session;
  serverOffsetMs: number;
  isRegistered: boolean;
  // Question en cours (questions de la partie lues par l'hôte) : pour la validation (Contrôle).
  question: Question | undefined;
  onSkip: (decisions?: ValidationDecisions) => void;
  // Dessine-moi : « Annuler la manche » (après confirmation).
  onCancelDraw: () => void;
  // Blur : « Annuler l'image » (après confirmation).
  onCancelImage: () => void;
  // Écriture de l'hôte refusée par les règles de la base.
  isWriteRefused: boolean;
  connection: HostConnection;
  cast: CastGame;
}

// Pendant la partie, l'hôte inscrit joue comme les autres. Ses contrôles sont dans le pied
// d'écran (bouton « Hôte » et panneau ; Reprendre en pause ; Changer de jeu / Quitter à la fin).
function HostInGame({ code, session, serverOffsetMs, isRegistered, question, onSkip, onCancelDraw, onCancelImage, isWriteRefused, connection, cast }: HostInGameProps) {
  const { answer, onAnswer } = useAnswer(code, session.hostUid, session);
  const bluff = useBluff(code, session.hostUid, session);
  // Dessine-moi : l'hôte qui joue ne dessine jamais (D1), il regarde la TV.
  const draw = useDraw(code, session.hostUid, session);
  const quizName = usePlayedQuizName(session.quizId, session.settings);
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  // Contrôle : coches de l'hôte pour la question en cours, gardées dans l'app jusqu'à « Valider »
  // (perdues si l'app est tuée : la correction automatique reprend, limite acceptée).
  const [review, setReview] = useState<{ index: number; decisions: ValidationDecisions }>({ index: -1, decisions: {} });
  const decisions = review.index === session.currentIndex ? review.decisions : {};
  const isValidation = session.status === 'validation' && question !== undefined;
  const groups: ReviewGroup[] =
    isValidation && question
      ? reviewGroups(question, session.answers?.[session.currentIndex] ?? {}, Object.keys(session.players), decisions)
      : [];

  // Une action = relire la session, calculer l'update (shared/hostEngine.ts), un seul update().
  async function act(buildUpdate: (current: Session, nowServer: number) => SessionUpdate | null) {
    setActionError(null);
    if (!connection.canWrite) return;
    try {
      await applyHostAction(code, buildUpdate, Date.now() + serverOffsetMs);
    } catch (error) {
      console.error('[engine] Action de l’hôte impossible', error);
      setActionError(strings.hostControls.actionFailed);
    }
  }

  // Changer de jeu : la TV et les joueurs voient « L'hôte choisit le prochain jeu… », l'hôte ouvre l'accueil
  // des jeux en mode salon (room) ; ce salon reste ouvert dessous (présence, Cast, moteur).
  async function changeGame() {
    if (!connection.canWrite) return;
    // Gardé avant l'écriture : app fermée juste après, « Reprendre la partie » reste proposé.
    await saveHostedGameCode(code);
    await act(chooseNextGameUpdate);
    router.push({ pathname: '/', params: { room: code } });
  }

  // Retour sur cet écran sans avoir choisi de jeu (bouton retour, Annuler, app relancée) : fin de l'attente
  // sur la TV. Seulement au retour sur l'écran (valeurs lues dans une référence) : l'attente écrite juste
  // avant d'ouvrir l'accueil ne doit pas être annulée aussitôt.
  const latest = useRef({ isChoosing: false, serverOffsetMs });
  useEffect(() => {
    latest.current = { isChoosing: session.status === 'ended' && session.nextGameAt != null, serverOffsetMs };
  });
  useFocusEffect(
    useCallback(() => {
      if (!latest.current.isChoosing) return;
      applyHostAction(code, cancelNextGameUpdate, Date.now() + latest.current.serverOffsetMs).catch((error: unknown) =>
        console.warn('[engine] Attente du prochain jeu non annulée', error),
      );
    }, [code]),
  );

  // Sortie de l'écran de fin autrement que par « Quitter » : heure de départ notée aussi.
  const isQuitting = useRef(false);
  useEndScreenLeave(session.status === 'ended' && connection.canWrite, () => {
    if (isQuitting.current) return;
    connection.leave().catch((error: unknown) => console.warn('[absence] Départ de l’hôte non noté', error));
  });

  // Quitter : suppression de toute la partie, puis retour au catalogue.
  function quit() {
    confirmAction(strings.hostControls.quitConfirm, () => {
      isQuitting.current = true;
      // Code oublié avant le retour à l'accueil : il revérifie la partie à reprendre dès qu'il réapparaît.
      void clearHostedGameCode().finally(() => router.replace('/'));
      // D'abord annuler l'écriture de départ, sinon elle recréerait un hostLeftAt orphelin.
      cancelHostAbsenceMarker(code)
        .then(() => deleteGame(code))
        .catch((error: unknown) => console.error('[engine] Suppression de la partie impossible', error));
    });
  }

  // Bluff, vote sans minuteur : qui n'a pas encore voté, et « Clore le vote » (confirmation s'il en manque).
  const votes = session.status === 'vote' ? voteProgress(session) : null;
  function closeVote() {
    const missing = votes?.missing.length ?? 0;
    if (missing === 0) onSkip();
    else confirmAction(strings.hostControls.closeVoteConfirm(missing), () => onSkip());
  }

  const actions: HostActions = {
    // Pendant la validation, Passer valide avec les coches actuelles.
    skip: () => onSkip(session.status === 'validation' ? decisions : undefined),
    pause: () => void act(pauseUpdate),
    resume: () => void act(resumeUpdate),
    end: () => confirmAction(strings.hostControls.endConfirm, () => void act(endUpdate)),
    changeGame: () => void changeGame(),
    quit,
    showTv: cast.showTvPicker,
    cancelDraw: () => confirmAction(strings.hostControls.cancelDrawConfirm, onCancelDraw),
    cancelImage: () => confirmAction(strings.hostControls.cancelImageConfirm, onCancelImage),
  };

  // Hors ligne : seulement le message, aucun contrôle (rien ne doit partir en file d'attente).
  const footer = connection.isOffline ? (
    <ConnectionLostNotice />
  ) : (
    <HostFooter
      status={session.status}
      isImages={isImageGame(session.settings)}
      error={actionError}
      notice={hostNotice(session.status, connection, cast, isWriteRefused)}
      showCastButton={cast.isAvailable}
      isDrawing={session.status === 'question' && session.drawTurn?.drawer === session.hostUid}
      onOpenPanel={() => setIsPanelOpen(true)}
      onResume={actions.resume}
      onChangeGame={actions.changeGame}
      onQuit={actions.quit}
      awaitingNext={hostControls(session).awaitingNext}
      onNext={actions.skip}
      celebrates={isRegistered && session.status === 'reveal' && !session.reveal?.stats.bluffChoices && session.settings.answerMode !== 'draw' && session.reveal?.results?.[session.hostUid]?.correct === true}
      validation={isValidation ? { counts: reviewCounts(groups), onValidate: actions.skip } : null}
      vote={votes ? { missingNames: votes.missing.map((id) => session.players[id]?.name ?? '?'), onClose: closeVote } : null}
    />
  );
  // Son de la TV : mémorisé sur le téléphone et publié dans la partie, que la TV applique aussitôt.
  async function changeSound(next: SoundSettings) {
    setActionError(null);
    if (!connection.canWrite) return;
    void saveSoundPreferences(next);
    try {
      await publishSound(code, next);
    } catch (error) {
      console.warn('[son] Réglage non publié', error);
      setActionError(strings.sound.publishFailed);
    }
  }

  const overlay = isPanelOpen && !connection.isOffline ? (
    <HostControlsPanel
      controls={hostControls(session)}
      isImages={isImageGame(session.settings)}
      actions={actions}
      canShowTv={cast.isAvailable}
      sound={soundSettingsOf(session)}
      onSoundChange={changeSound}
      hideableBluffs={hideableBluffs(session)}
      onToggleBluff={(choiceIndex, hidden) => void act((current) => bluffHideUpdate(current, choiceIndex, hidden))}
      onClose={() => setIsPanelOpen(false)}
    />
  ) : null;

  // Contrôle : l'hôte (joueur ou non) valide les réponses avant la révélation (maquette V1).
  if (isValidation && question) {
    return (
      <View style={styles.fill}>
        <Screen footer={footer}>
          <HostValidation
            session={session}
            question={question}
            expected={expectedAnswer(question)}
            groups={groups}
            decisions={decisions}
            onChange={(next) => setReview({ index: session.currentIndex, decisions: next })}
          />
        </Screen>
        {overlay}
      </View>
    );
  }
  if (!isRegistered) {
    const title = session.status === 'ended' ? strings.game.ended.title : strings.hostGame.inProgressTitle;
    return (
      <View style={styles.fill}>
        <Screen footer={footer}>
          <Text style={textStyles.hero}>{title}</Text>
          <Text style={[textStyles.body, styles.centered]}>{strings.hostGame.spectatorHint}</Text>
        </Screen>
        {overlay}
      </View>
    );
  }
  return (
    <PlayerGame
      session={session}
      uid={session.hostUid}
      serverOffsetMs={serverOffsetMs}
      answer={answer}
      onAnswer={onAnswer}
      bluff={bluff}
      draw={draw}
      quizName={quizName}
      footer={footer}
      overlay={overlay}
    />
  );
}

// Message au-dessus des contrôles quand la partie est en pause pour une raison extérieure.
// Pause manuelle ou après absence : même « Partie en pause » ; « Te revoilà ! » seulement quelques secondes au retour.
function hostNotice(status: Session['status'], connection: HostConnection, cast: CastGame, isWriteRefused: boolean): string | null {
  const notice = hostNoticeOf({ status, isWriteRefused, castInterrupted: cast.castInterrupted, isWelcomeBack: connection.isWelcomeBack });
  return notice === null ? null : strings.hostGame.notices[notice];
}

function ConnectionLostNotice() {
  return (
    <View style={styles.footerStack}>
      <Text style={[textStyles.label, styles.centered]}>{strings.hostGame.connectionLost}</Text>
      <Text style={[textStyles.muted, styles.centered]}>{strings.hostGame.connectionLostHint}</Text>
    </View>
  );
}

interface HostFooterProps {
  status: Session['status'];
  // Blur : « Image suivante ».
  isImages: boolean;
  error: string | null;
  notice: string | null;
  showCastButton: boolean;
  // L'hôte dessine (Dessine-moi) : barre compacte.
  isDrawing: boolean;
  onOpenPanel: () => void;
  onResume: () => void;
  onChangeGame: () => void;
  onQuit: () => void;
  // Pas à pas : la révélation attend l'hôte ; même action que Passer (verrou contre le double appui).
  awaitingNext: HostControls['awaitingNext'];
  onNext: () => void;
  // L'hôte qui joue voit l'écran « Bonne réponse » : le bouton s'anime avec lui.
  celebrates: boolean;
  // Contrôle : bilan des coches et « Valider les réponses » (null hors de la validation).
  validation: { counts: ReturnType<typeof reviewCounts>; onValidate: () => void } | null;
  // Bluff, vote sans minuteur : qui n'a pas encore voté, et « Clore le vote » (null hors du vote).
  vote: { missingNames: string[]; onClose: () => void } | null;
}

// Pied d'écran de l'hôte, sur tous les écrans de partie : la barre « Contrôles de l'hôte »
// (panneau), précédée de Reprendre en pause, et de Changer de jeu / Quitter en fin de partie.
function HostFooter({
  status,
  isImages,
  error,
  notice,
  showCastButton,
  isDrawing,
  onOpenPanel,
  onResume,
  onChangeGame,
  onQuit,
  awaitingNext,
  onNext,
  celebrates,
  validation,
  vote,
}: HostFooterProps) {
  return (
    <View style={styles.footerStack}>
      {notice && <Text style={[textStyles.body, styles.centered]}>{notice}</Text>}
      {error && <Text style={[textStyles.error, styles.centered]}>{error}</Text>}
      {status === 'paused' && <BigButton label={strings.hostControls.resume} onPress={onResume} />}
      {awaitingNext && <HostNextButton key={awaitingNext} label={nextLabel(awaitingNext, isImages)} onPress={onNext} celebrates={celebrates} />}
      {validation && (
        <>
          <Text style={[textStyles.muted, styles.centered]}>{strings.hostValidation.counts(validation.counts)}</Text>
          <BigButton label={strings.hostControls.validate} onPress={validation.onValidate} />
        </>
      )}
      {vote && (
        <>
          <Text style={[textStyles.muted, styles.centered]}>{strings.hostControls.voteMissing(vote.missingNames)}</Text>
          <BigButton label={strings.hostControls.closeVote} onPress={vote.onClose} />
        </>
      )}
      {status === 'ended' && (
        <>
          <BigButton label={strings.hostControls.changeGame} onPress={onChangeGame} />
          <BigButton label={strings.hostControls.quit} variant="secondary" size="compact" onPress={onQuit} />
        </>
      )}
      <View style={styles.barRow}>
        <View style={styles.fill}>
          <HostControlsBar onPress={onOpenPanel} isCompact={isDrawing} />
        </View>
        {/* Icône Cast : état de la TV, et cible de « Afficher sur la TV » dans le panneau. */}
        {showCastButton && <TvCastButton />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  centered: {
    textAlign: 'center',
  },
  fill: {
    flex: 1,
  },
  footerStack: {
    gap: Spacing.two,
  },
  barRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
});
