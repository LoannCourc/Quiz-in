import { useState, type ComponentType } from 'react';
import { Animated, StyleSheet, View } from 'react-native';

import { useLoop } from '@/components/ui/motion';
import { AppColors, AppSizes } from '@/constants/appTheme';

const ICON_SIZE = 28;
const BLINK_LOOP_MS = 1400;
const BLINK_MIN_OPACITY = 0.2;

type CastSvg = ComponentType<{ size: number; color: string; part: 'frame' | 'arcs' }>;
let castSvg: CastSvg | null | undefined;

// SVG chargé à la demande, comme le doigt (TapHint). Sans lui : un cadre simple.
function loadCastSvg(): CastSvg | null {
  if (castSvg === undefined) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports -- chargement à la demande (module natif)
      castSvg = (require('./CastIconSvg') as typeof import('./CastIconSvg')).CastIconSvg;
    } catch (error) {
      if (__DEV__) console.warn('[tutoriel] Module SVG absent de ce build', error);
      castSvg = null;
    }
  }
  return castSvg;
}

// Icône Cast dessinée de la pilule « Afficher sur la TV » : le tutoriel n'utilise jamais l'icône Cast native. Ses arcs
// clignotent ; toujours visibles avec « réduire les animations ».
export function CastIcon({ isAnimated }: { isAnimated: boolean }) {
  const [Svg] = useState(loadCastSvg);
  const blink = useLoop({ durationMs: BLINK_LOOP_MS, isAnimated });
  const opacity = blink.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, BLINK_MIN_OPACITY, 1] });
  return (
    <View style={styles.box}>
      {Svg ? (
        <>
          <Svg size={ICON_SIZE} color={AppColors.text} part="frame" />
          <Animated.View style={[styles.arcs, { opacity }]}>
            <Svg size={ICON_SIZE} color={AppColors.text} part="arcs" />
          </Animated.View>
        </>
      ) : (
        <View style={styles.fallback} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    width: AppSizes.castIconSize,
    height: AppSizes.castIconSize,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arcs: {
    position: 'absolute',
  },
  fallback: {
    width: ICON_SIZE,
    height: ICON_SIZE * 0.75,
    borderWidth: 2,
    borderRadius: 3,
    borderColor: AppColors.text,
  },
});
