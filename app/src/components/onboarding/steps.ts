import type { ComponentType } from 'react';

import { ChooseGameStep } from './ChooseGameStep';
import { ConfigureQuizStep } from './ConfigureQuizStep';
import { PickQuizStep } from './PickQuizStep';
import { ProvisionalEndStep } from './ProvisionalEndStep';

export interface OnboardingStepProps {
  stepNumber: number;
  onNext: () => void;
  onSkip: () => void;
  isAnimated: boolean;
}

// Étapes du tutoriel, dans l'ordre ; la dernière termine le tutoriel. Provisoire : les étapes 4 et 5 restent à ajouter.
export const ONBOARDING_STEPS: readonly ComponentType<OnboardingStepProps>[] = [ChooseGameStep, PickQuizStep, ConfigureQuizStep, ProvisionalEndStep];
