import { holeAround } from '@shared/coachMarkLayout';
import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { BadgesHomeButton } from '@/components/badges/BadgesHomeButton';
import { SupportHomeButton } from '@/components/badges/SupportHomeButton';
import { HomeFooterLinks } from '@/components/host/home/HomeFooterLinks';
import { HomeView } from '@/components/host/home/HomeView';
import { Screen } from '@/components/ui/Screen';
import { AppSizes } from '@/constants/appTheme';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import { useHomeFit } from '@/hooks/useHomeFit';

import { CoachMark } from './CoachMark';
import { Spotlight } from './Spotlight';
import { TapHint } from './TapHint';
import type { OnboardingStepProps } from './steps';
import { useSpotlightTarget } from './useSpotlightTarget';

const HOLE_PADDING = 6;
// Doigt à cheval sur le coin bas droit de la tuile (maquette) : il ne cache pas sa phrase, même sur un petit écran.
const HAND_INSET_X = 16;
const HAND_INSET_Y = 18;

const noop = () => undefined;

// Étape 1 : le vrai accueil (mêmes composants, données figées), inerte et caché aux lecteurs d'écran ; trou sur la tuile Quiz.
export function ChooseGameStep({ stepNumber, onNext, onSkip, isAnimated }: OnboardingStepProps) {
  const target = useSpotlightTarget();
  const { width } = useWindowDimensions();
  const fit = useHomeFit();
  const { measure } = target;
  // La densité des tuiles se décide après la première mesure : elles peuvent bouger sans changer de taille.
  useEffect(measure, [measure, fit.density]);
  const hole = target.rect && holeAround(target.rect, HOLE_PADDING, width);
  const { title, text } = strings.onboarding.chooseGame;
  return (
    <View {...target.rootProps} style={styles.fill}>
      <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.fill}>
        <Screen scrollable={false}>
          <HomeView
            onOpenGame={noop}
            onJoinWithCode={noop}
            isBlindTestEnabled
            isDrawEnabled
            fit={fit}
            tileTargets={{ quiz: target.targetProps }}
            headerAction={
              <View style={styles.headerButtons}>
                <SupportHomeButton onPress={noop} />
                <BadgesHomeButton />
              </View>
            }
          />
          <HomeFooterLinks />
        </Screen>
      </View>
      <Spotlight hole={hole} radius={AppSizes.radiusCard + HOLE_PADDING} isAnimated={isAnimated} />
      {hole && (
        <>
          <CoachMark hole={hole} preferred="below" stepNumber={stepNumber} title={title} text={text} onSkip={onSkip} onNext={onNext} isAnimated={isAnimated} />
          <TapHint x={hole.x + hole.width - HAND_INSET_X} y={hole.y + hole.height - HAND_INSET_Y} isAnimated={isAnimated} />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  headerButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
});
