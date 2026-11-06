import { shiftToFitBelow } from '@shared/coachMarkLayout';
import { View } from 'react-native';

import { CatalogView } from '@/components/host/catalog/CatalogView';
import { AppSizes } from '@/constants/appTheme';
import { strings } from '@/constants/strings';

import { ONBOARDING_CATALOG, SPOTLIGHT_QUIZ_ID } from './catalogData';
import { SpotlightStep } from './SpotlightStep';
import type { OnboardingStepProps } from './steps';
import { useSpotlightTarget } from './useSpotlightTarget';

// Place à garder sous l'affiche pour la bulle et sa pointe ; si la police est plus grande, la bulle se replace seule.
const BUBBLE_ROOM = 320;
const NO_PLAYED: ReadonlySet<string> = new Set();
const noop = () => undefined;
const THEME_ACTIONS = { onPlay: noop, onSeeAll: noop };

// Étape 2 : le vrai catalogue Quiz (mêmes composants, copie figée du contenu) ; trou sur « Châteaux et chevaliers ».
// Les « Nouveautés » sont sous la carte du thème : l'écran est remonté comme si on l'avait fait défiler, pour garder
// le rail des thèmes visible et la place de la bulle dessous.
export function PickQuizStep(props: OnboardingStepProps) {
  const target = useSpotlightTarget();
  const { title, text } = strings.onboarding.pickQuiz;
  const shift = shiftToFitBelow(target.bottomInFrame, BUBBLE_ROOM, target.rootHeight);
  return (
    <SpotlightStep {...props} target={target} radius={AppSizes.posterRadius} preferred="below" title={title} text={text}>
      <View {...target.frameProps} style={{ height: target.rootHeight + shift, marginTop: -shift }}>
        <CatalogView entries={ONBOARDING_CATALOG} gameType="quiz" onOpenQuiz={noop} onBack={noop} played={NO_PLAYED} themes={THEME_ACTIONS} posterTargets={{ [SPOTLIGHT_QUIZ_ID]: target.targetProps }} />
      </View>
    </SpotlightStep>
  );
}
