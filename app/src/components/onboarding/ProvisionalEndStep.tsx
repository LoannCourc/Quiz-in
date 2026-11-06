import { Text } from 'react-native';

import { BigButton } from '@/components/ui/BigButton';
import { Screen } from '@/components/ui/Screen';
import { textStyles } from '@/components/ui/textStyles';
import { strings } from '@/constants/strings';

import type { OnboardingStepProps } from './steps';

// Provisoire : tient lieu des étapes 2 à 5, sans « Passer », pour essayer la fin du tutoriel.
export function ProvisionalEndStep({ onNext }: OnboardingStepProps) {
  return (
    <Screen>
      <Text style={textStyles.title}>{strings.onboarding.provisionalTitle}</Text>
      <BigButton label={strings.onboarding.finish} onPress={onNext} />
    </Screen>
  );
}
