import type { Rect } from '@shared/coachMarkLayout';
import { Animated, StyleSheet, View } from 'react-native';

import { useLoop } from '@/components/ui/motion';
import { AppColors } from '@/constants/appTheme';

const HALO_LOOP_MS = 2200;
const FRAME_WIDTH = 4;
// Le halo déborde du cadre : de 4 à 10 de large (maquette).
const HALO_GROWTH = 6;
const HALO_OPACITY = 0.6;
// Bordure qui assombrit tout autour du trou : plus large que n'importe quel écran.
const SCRIM_WIDTH = 2000;

interface SpotlightProps {
  // null : élément pas encore mesuré, écran entièrement assombri.
  hole: Rect | null;
  radius: number;
  isAnimated: boolean;
}

// Écran assombri, avec un trou aux coins arrondis et un cadre jaune. Sans SVG ni masque : une vue transparente dont la
// très large bordure fait l'assombrissement, et dont le bord intérieur est le trou ; marche sur toutes les versions
// d'Android. Le halo est un anneau mis à l'échelle (une épaisseur de bordure ne s'anime pas avec le pilote natif).
export function Spotlight({ hole, radius, isAnimated }: SpotlightProps) {
  if (!hole) return <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.fullScrim]} />;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.clip]}>
      <View
        style={[
          styles.scrim,
          {
            left: hole.x - SCRIM_WIDTH,
            top: hole.y - SCRIM_WIDTH,
            width: hole.width + 2 * SCRIM_WIDTH,
            height: hole.height + 2 * SCRIM_WIDTH,
            borderRadius: radius + SCRIM_WIDTH,
          },
        ]}
      />
      <View style={[styles.frame, { left: hole.x, top: hole.y, width: hole.width, height: hole.height, borderRadius: radius }]}>
        {isAnimated && <Halo width={hole.width} height={hole.height} radius={radius} />}
      </View>
    </View>
  );
}

function Halo({ width, height, radius }: { width: number; height: number; radius: number }) {
  const value = useLoop({ durationMs: HALO_LOOP_MS, isAnimated: true });
  const pulse = value.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 1, 0] });
  const scale = (size: number) => pulse.interpolate({ inputRange: [0, 1], outputRange: [1, (size + 2 * HALO_GROWTH) / size] });
  return (
    <Animated.View
      style={[
        styles.halo,
        {
          width,
          height,
          borderRadius: radius,
          opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0, HALO_OPACITY] }),
          transform: [{ scaleX: scale(width) }, { scaleY: scale(height) }],
        },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  fullScrim: {
    backgroundColor: AppColors.onboardingScrim,
  },
  clip: {
    overflow: 'hidden',
  },
  scrim: {
    position: 'absolute',
    borderWidth: SCRIM_WIDTH,
    borderColor: AppColors.onboardingScrim,
  },
  frame: {
    position: 'absolute',
    borderWidth: FRAME_WIDTH,
    borderColor: AppColors.accent,
  },
  halo: {
    position: 'absolute',
    left: -FRAME_WIDTH,
    top: -FRAME_WIDTH,
    borderWidth: FRAME_WIDTH,
    borderColor: AppColors.accent,
  },
});
