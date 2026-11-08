import { holeAround, type CoachMarkSide, type Rect } from '@shared/coachMarkLayout';
import { useEffect, useState, type ReactNode } from 'react';
import { Animated, StyleSheet, useWindowDimensions, View } from 'react-native';

import { USE_NATIVE_DRIVER } from '@/components/ui/motion';

import { CoachMark } from './CoachMark';
import { Spotlight } from './Spotlight';
import { TapHint } from './TapHint';
import type { OnboardingStepProps } from './steps';
import type { SpotlightTarget } from './useSpotlightTarget';

const HOLE_PADDING = 6;
const BEAT_FADE_MS = 200;

interface SpotlightStepProps extends OnboardingStepProps {
  target: SpotlightTarget;
  // Rayon des coins de l'élément mis en avant.
  radius: number;
  preferred: CoachMarkSide;
  title: string;
  text: string;
  // Doigt : distance au coin bas droit du trou. Absent : pas de doigt.
  hand?: { insetX: number; insetY: number };
  // Étape en plusieurs temps : à chaque changement, fondu du trou, bulle et doigt qui repartent.
  beat?: number;
  // Réplique de l'écran : inerte, cachée aux lecteurs d'écran.
  children: ReactNode;
}

// Étape avec un trou lumineux : réplique de l'écran, assombrissement, bulle et doigt, autour de l'élément mesuré.
export function SpotlightStep({ target, radius, preferred, title, text, hand, beat = 0, children, stepNumber, onNext, onSkip, isAnimated }: SpotlightStepProps) {
  const { width } = useWindowDimensions();
  const hole = target.rect && holeAround(target.rect, HOLE_PADDING, width);
  return (
    <View {...target.rootProps} style={styles.root}>
      <View onLayout={target.measure} collapsable={false} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.replica}>
        {children}
      </View>
      <BeatSpotlight hole={hole} radius={radius + HOLE_PADDING} beat={beat} isAnimated={isAnimated} />
      {hole && (
        <>
          <CoachMark
            key={beat}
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
          {hand && <TapHint key={`hand-${beat}`} x={hole.x + hole.width - hand.insetX} y={hole.y + hole.height - hand.insetY} isAnimated={isAnimated} />}
        </>
      )}
    </View>
  );
}

interface ShownHole {
  hole: Rect | null;
  radius: number;
  beat: number;
}

// Le trou du temps précédent reste un instant par-dessus et s'efface : le nouveau apparaît en fondu, sans que l'écran
// entier s'éclaire entre les deux.
function BeatSpotlight({ hole, radius, beat, isAnimated }: ShownHole & { isAnimated: boolean }) {
  const [shown, setShown] = useState<ShownHole>({ hole, radius, beat });
  const [leaving, setLeaving] = useState<ShownHole | null>(null);
  if (shown.beat !== beat) {
    setLeaving(shown);
    setShown({ hole, radius, beat });
  }
  return (
    <>
      <Spotlight hole={hole} radius={radius} isAnimated={isAnimated} />
      {leaving && <LeavingSpotlight key={leaving.beat} hole={leaving.hole} radius={leaving.radius} onDone={() => setLeaving(null)} />}
    </>
  );
}

function LeavingSpotlight({ hole, radius, onDone }: { hole: Rect | null; radius: number; onDone: () => void }) {
  const [opacity] = useState(() => new Animated.Value(1));
  const [finish] = useState(() => onDone);
  useEffect(() => {
    const animation = Animated.timing(opacity, { toValue: 0, duration: BEAT_FADE_MS, useNativeDriver: USE_NATIVE_DRIVER });
    animation.start(({ finished }) => {
      if (finished) finish();
    });
    return () => animation.stop();
  }, [opacity, finish]);
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity }]}>
      <Spotlight hole={hole} radius={radius} isAnimated={false} />
    </Animated.View>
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
