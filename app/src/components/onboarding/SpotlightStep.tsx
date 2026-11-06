import { holeAround, type CoachMarkSide } from '@shared/coachMarkLayout';
import type { ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { CoachMark } from './CoachMark';
import { Spotlight } from './Spotlight';
import { TapHint } from './TapHint';
import type { OnboardingStepProps } from './steps';
import type { SpotlightTarget } from './useSpotlightTarget';

const HOLE_PADDING = 6;

interface SpotlightStepProps extends OnboardingStepProps {
  target: SpotlightTarget;
  // Rayon des coins de l'élément mis en avant.
  radius: number;
  preferred: CoachMarkSide;
  title: string;
  text: string;
  // Doigt : distance au coin bas droit du trou. Absent : pas de doigt.
  hand?: { insetX: number; insetY: number };
  // Réplique de l'écran : inerte, cachée aux lecteurs d'écran.
  children: ReactNode;
}

// Étape avec un trou lumineux : réplique de l'écran, assombrissement, bulle et doigt, autour de l'élément mesuré.
export function SpotlightStep({ target, radius, preferred, title, text, hand, children, stepNumber, onNext, onSkip, isAnimated }: SpotlightStepProps) {
  const { width } = useWindowDimensions();
  const hole = target.rect && holeAround(target.rect, HOLE_PADDING, width);
  return (
    <View {...target.rootProps} style={styles.root}>
      <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.replica}>
        {children}
      </View>
      <Spotlight hole={hole} radius={radius + HOLE_PADDING} isAnimated={isAnimated} />
      {hole && (
        <>
          <CoachMark
            hole={hole}
            preferred={preferred}
            screenHeight={target.rootHeight}
            stepNumber={stepNumber}
            title={title}
            text={text}
            onSkip={onSkip}
            onNext={onNext}
            isAnimated={isAnimated}
          />
          {hand && <TapHint x={hole.x + hole.width - hand.insetX} y={hole.y + hole.height - hand.insetY} isAnimated={isAnimated} />}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // La réplique peut être décalée vers le haut (élément trop bas pour la bulle) : rien ne dépasse de l'écran.
  root: {
    flex: 1,
    overflow: 'hidden',
  },
  replica: {
    flex: 1,
  },
});
