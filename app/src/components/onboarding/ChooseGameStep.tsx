import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { BadgesHomeButton } from '@/components/badges/BadgesHomeButton';
import { SupportHomeButton } from '@/components/badges/SupportHomeButton';
import { HomeFooterLinks } from '@/components/host/home/HomeFooterLinks';
import { HomeView } from '@/components/host/home/HomeView';
import { Screen } from '@/components/ui/Screen';
import { AppSizes } from '@/constants/appTheme';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import { useHomeFit } from '@/hooks/useHomeFit';
import { lastKnownZoomEnabled } from '@/hooks/useZoomEnabled';

import { SpotlightStep } from './SpotlightStep';
import type { OnboardingStepProps } from './steps';
import { useSpotlightTarget } from './useSpotlightTarget';

// Doigt à cheval sur le coin bas droit de la tuile (maquette) : il ne cache pas sa phrase, même sur un petit écran.
const HAND = { insetX: 16, insetY: 18 };

const noop = () => undefined;

// Étape 1 : le vrai accueil (mêmes composants, données figées) ; trou sur la ligne Quiz. Blur : dernier état connu de son
// interrupteur, ligne grisée sans étiquette à la toute première ouverture (rien n'est encore lu).
export function ChooseGameStep(props: OnboardingStepProps) {
  const target = useSpotlightTarget();
  const fit = useHomeFit();
  const { measure } = target;
  // La densité des tuiles se décide après la première mesure : elles peuvent bouger sans changer de taille.
  useEffect(measure, [measure, fit.density]);
  const { title, text } = strings.onboarding.chooseGame;
  return (
    <SpotlightStep {...props} target={target} radius={AppSizes.radiusCard} preferred="below" title={title} text={text} hand={HAND}>
      <Screen scrollable={false}>
        <HomeView
          onOpenGame={noop}
          onJoinWithCode={noop}
          isBlindTestEnabled
          isDrawEnabled
          isZoomEnabled={lastKnownZoomEnabled()}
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
    </SpotlightStep>
  );
}

const styles = StyleSheet.create({
  headerButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
});
