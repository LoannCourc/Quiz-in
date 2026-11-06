import { Redirect, Stack, useLocalSearchParams } from 'expo-router';

import { OnboardingScreen } from '@/components/onboarding/OnboardingScreen';
import { isPublishedWeb } from '@/lib/platform';

// Tutoriel d'accueil (spec 22). replay=1 : revu depuis « À propos », l'indicateur ne change pas. Jamais sur le site des
// joueurs. Geste de retour d'iOS coupé : le retour se fait étape par étape.
export default function OnboardingRoute() {
  const { replay } = useLocalSearchParams<{ replay?: string }>();
  if (isPublishedWeb) return <Redirect href="/join" />;
  return (
    <>
      <Stack.Screen options={{ gestureEnabled: false, animation: 'fade' }} />
      <OnboardingScreen isReplay={replay === '1'} />
    </>
  );
}
