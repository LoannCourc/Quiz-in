import { NEXT_QUESTION_ANNOUNCE_MS } from '@shared/constants';
import type { PlayerId, PublicSession } from '@shared/types';
import type { ProgressUnit } from '@shared/zoomGame';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { textStyles } from '@/components/ui/textStyles';
import { AppColors, DISPLAY_LINE_HEIGHT } from '@/constants/appTheme';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';

import { NextQuestionBar } from './NextQuestionBar';
import { useRemainingBelow, type PhaseTiming } from './phaseTiming';
import { PhoneRankingView } from './PhoneRankingView';
import { TeamScoresView, type TeamGameInfo } from './TeamViews';
import { TransitionSteps, type TransitionStep } from './TransitionSteps';

// Attente avant la question suivante : temps total (révélation + classement).
export interface WaitInfo {
  timing: PhaseTiming;
  isLastQuestion: boolean;
  // Dessine-moi : « manche » ; Blur : « image ».
  unit: ProgressUnit;
}

// En haut des écrans de transition : l'étape en cours et le temps avant la question suivante.
// compact : Blur sur un petit écran, blocs resserrés.
export function WaitHeader({ step, wait, withRanking = true, compact }: { step: TransitionStep; wait: WaitInfo; withRanking?: boolean; compact?: { gap: number; maxFontScale: number } }) {
  return (
    <View style={[styles.header, compact && { gap: compact.gap }]}>
      <TransitionSteps
        active={step}
        withRanking={withRanking}
        isLastQuestion={wait.isLastQuestion}
        labels={strings.game.transition.steps[wait.unit]}
        maxFontScale={compact?.maxFontScale}
      />
      <NextQuestionBar timing={wait.timing} isLastQuestion={wait.isLastQuestion} unit={wait.unit} maxFontScale={compact?.maxFontScale} />
    </View>
  );
}

// Classement de la phase : ta place et le top 5 ; celui des équipes en Groupe. Ni onglets, ni temps, ni texte d'attente.
function PhaseRanking({ session, uid, team }: { session: PublicSession; uid: PlayerId; team?: TeamGameInfo }) {
  return team ? <TeamScoresView info={team} /> : <PhoneRankingView session={session} uid={uid} />;
}

interface AwaitingScoresPhaseProps {
  session: PublicSession;
  uid: PlayerId;
  team?: TeamGameInfo;
}

// Pas à pas : jusqu'à l'action de l'hôte.
export function AwaitingScoresPhase({ session, uid, team }: AwaitingScoresPhaseProps) {
  return <PhaseRanking session={session} uid={uid} team={team} />;
}

interface ScoresPhaseProps {
  session: PublicSession;
  uid: PlayerId;
  // Phase de classement elle-même (pour l'annonce de fin de phase).
  phase: PhaseTiming;
  unit: ProgressUnit;
  // Question suivante (numéro et total affichés), null après la dernière.
  upcoming: { number: number; total: number } | null;
  // Groupe : classement des équipes.
  team?: TeamGameInfo;
}

// Classement, puis annonce plein écran « QUESTION n/N » pendant les NEXT_QUESTION_ANNOUNCE_MS
// dernières millisecondes de la phase (sans l'allonger). À monter avec une clé par phase.
export function ScoresPhase({ session, uid, phase: phaseProps, unit, upcoming, team }: ScoresPhaseProps) {
  // Objet stable : le minuteur ne redémarre pas à chaque rendu du parent.
  const [phase] = useState(phaseProps);
  const isEndOfPhase = useRemainingBelow(phase, NEXT_QUESTION_ANNOUNCE_MS);

  if (upcoming !== null && isEndOfPhase) return <AnnounceView text={strings.game.transition.announce[unit](upcoming.number, upcoming.total)} />;
  return <PhaseRanking session={session} uid={uid} team={team} />;
}

function AnnounceView({ text }: { text: string }) {
  return (
    <View style={styles.announce}>
      <View style={styles.announceCenter}>
        <Text style={[textStyles.hero, styles.announceText]}>{text}</Text>
        <Text style={[textStyles.label, styles.centered]}>{strings.game.transition.announceHint}</Text>
      </View>
    </View>
  );
}

const ANNOUNCE_SIZE = 52;

const styles = StyleSheet.create({
  header: {
    gap: Spacing.three,
  },
  announce: {
    flexGrow: 1,
    gap: Spacing.four,
  },
  announceCenter: {
    flexGrow: 1,
    justifyContent: 'center',
    gap: Spacing.three,
  },
  announceText: {
    color: AppColors.accent,
    fontSize: ANNOUNCE_SIZE,
    lineHeight: Math.round(ANNOUNCE_SIZE * DISPLAY_LINE_HEIGHT),
  },
  centered: {
    textAlign: 'center',
  },
});
