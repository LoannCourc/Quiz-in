import type { ComponentType } from 'react';

import { ChooseGameStep } from './ChooseGameStep';
import { ConfigureQuizStep } from './ConfigureQuizStep';
import { JoinStep } from './JoinStep';
import { PickQuizStep } from './PickQuizStep';
import { ShowOnTvStep } from './ShowOnTvStep';

export interface OnboardingStepProps {
  stepNumber: number;
  onNext: () => void;
  onSkip: () => void;
  isAnimated: boolean;
}

// Étapes du tutoriel, dans l'ordre (ONBOARDING_STEP_COUNT, shared/onboarding.ts) ; la dernière termine le tutoriel.
export const ONBOARDING_STEPS: readonly ComponentType<OnboardingStepProps>[] = [ChooseGameStep, PickQuizStep, ConfigureQuizStep, ShowOnTvStep, JoinStep];
