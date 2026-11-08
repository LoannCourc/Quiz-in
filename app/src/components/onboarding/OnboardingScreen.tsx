import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, BackHandler, StyleSheet } from 'react-native';

import { goBackOrHome } from '@/components/ui/BackButton';
import { useEntrance, useReduceMotion } from '@/components/ui/motion';
import { completeOnboarding } from '@/lib/onboardingStore';

import { ONBOARDING_STEPS } from './steps';

const STEP_FADE_MS = 200;

// Tutoriel d'accueil (spec 22) : étape en cours, fondu entre les étapes, fin (« Passer » ou dernière étape) et bouton
// retour d'Android. Revu depuis « À propos » : l'indicateur ne change pas, et chaque sortie ramène à l'écran précédent.
export function OnboardingScreen({ isReplay }: { isReplay: boolean }) {
  const [stepIndex, setStepIndex] = useState(0);
  const isAnimated = !useReduceMotion();

  useEffect(() => {
    // Étape précédente ; à la première étape, rien à la première ouverture, retour à l'écran précédent si le tutoriel est revu.
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (stepIndex > 0) {
        setStepIndex(stepIndex - 1);
        return true;
      }
      return !isReplay;
    });
    return () => subscription.remove();
  }, [stepIndex, isReplay]);

  function finish() {
    if (isReplay) {
      goBackOrHome();
      return;
    }
    void completeOnboarding();
    router.replace('/');
  }

  const Step = ONBOARDING_STEPS[stepIndex];
  const isLast = stepIndex === ONBOARDING_STEPS.length - 1;
  return (
    <StepFade key={stepIndex} isAnimated={isAnimated}>
      <Step stepNumber={stepIndex + 1} isAnimated={isAnimated} onSkip={finish} onNext={isLast ? finish : () => setStepIndex(stepIndex + 1)} />
    </StepFade>
  );
}

function StepFade({ isAnimated, children }: { isAnimated: boolean; children: React.ReactNode }) {
  const opacity = useEntrance({ durationMs: STEP_FADE_MS, isAnimated });
  return <Animated.View style={[styles.fill, { opacity }]}>{children}</Animated.View>;
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
});
