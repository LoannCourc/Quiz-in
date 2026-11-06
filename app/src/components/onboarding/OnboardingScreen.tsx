import { router } from 'expo-router';
import { useEffect } from 'react';
import { BackHandler, Text } from 'react-native';

import { BigButton } from '@/components/ui/BigButton';
import { Screen } from '@/components/ui/Screen';
import { textStyles } from '@/components/ui/textStyles';
import { strings } from '@/constants/strings';
import { completeOnboarding } from '@/lib/onboardingStore';

// Écran provisoire : seulement la logique de première ouverture ; les cinq étapes viennent ensuite.
export function OnboardingScreen({ isReplay }: { isReplay: boolean }) {
  useEffect(() => {
    // Première ouverture, première étape : le retour d'Android ne fait rien. Revu depuis « À propos » : retour normal.
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => !isReplay);
    return () => subscription.remove();
  }, [isReplay]);

  function finish() {
    if (isReplay) {
      router.dismissTo('/');
      return;
    }
    void completeOnboarding();
    router.replace('/');
  }

  return (
    <Screen>
      <Text style={textStyles.title}>{strings.onboarding.provisionalTitle}</Text>
      <BigButton label={strings.onboarding.finish} onPress={finish} />
      <BigButton label={strings.onboarding.skip} variant="secondary" onPress={finish} />
    </Screen>
  );
}
