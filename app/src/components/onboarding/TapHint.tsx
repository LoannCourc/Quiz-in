import { useState, type ComponentType } from 'react';
import { Animated, StyleSheet, View } from 'react-native';

import { useLoop } from '@/components/ui/motion';
import { AppColors } from '@/constants/appTheme';

export const TAP_CYCLE_MS = 4400;
const SIZE = 44;
const ICON_SIZE = 26;
const FALLBACK_DOT = 12;
// Le doigt arrive de ce décalage, en bas à droite de sa place.
const ARRIVAL_OFFSET = 26;
const PRESSED_SCALE = 0.86;
// Instant où le doigt appuie, depuis son apparition (ce qu'il déclenche à l'écran se cale dessus).
export const TAP_PRESS_AT_MS = TAP_CYCLE_MS * 0.55;
export const TAP_RELEASE_AT_MS = TAP_CYCLE_MS * 0.72;

type HandIcon = ComponentType<{ size: number; color: string }>;
let handIcon: HandIcon | null | undefined;

// SVG chargé à la demande : expo-router charge toutes les routes à l'ouverture, et un build sans ce module natif doit
// quand même s'ouvrir. Sans lui : un simple point dans le rond.
function loadHandIcon(): HandIcon | null {
  if (handIcon === undefined) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports -- chargement à la demande (voir plus haut)
      handIcon = (require('./HandIconSvg') as typeof import('./HandIconSvg')).HandIconSvg;
    } catch (error) {
      if (__DEV__) console.warn('[tutoriel] Module SVG absent de ce build', error);
      handIcon = null;
    }
  }
  return handIcon;
}

interface TapHintProps {
  // Centre du doigt, dans le repère de la couche du tutoriel.
  x: number;
  y: number;
  isAnimated: boolean;
}

// Doigt qui vient appuyer sur l'élément mis en avant, en boucle : arrive vers 40 % du cycle, appuie de 55 à 70 %,
// disparaît vers 92 %. Sans animation : posé à sa place, immobile.
export function TapHint({ x, y, isAnimated }: TapHintProps) {
  const [Hand] = useState(loadHandIcon);
  const value = useLoop({ durationMs: TAP_CYCLE_MS, isAnimated });
  const offset = value.interpolate({ inputRange: [0, 0.4, 1], outputRange: [ARRIVAL_OFFSET, 0, 0] });
  const motion = isAnimated
    ? {
        opacity: value.interpolate({ inputRange: [0, 0.15, 0.4, 0.8, 0.92, 1], outputRange: [0, 0, 1, 1, 0, 0] }),
        transform: [
          { translateX: offset },
          { translateY: offset },
          { scale: value.interpolate({ inputRange: [0, 0.55, 0.6, 0.7, 0.75, 1], outputRange: [1, 1, PRESSED_SCALE, PRESSED_SCALE, 1, 1] }) },
        ],
      }
    : null;
  return (
    <Animated.View pointerEvents="none" style={[styles.disc, { left: x - SIZE / 2, top: y - SIZE / 2 }, motion]}>
      {Hand ? <Hand size={ICON_SIZE} color={AppColors.ink} /> : <View style={styles.fallback} />}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  disc: {
    position: 'absolute',
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: AppColors.accent,
    backgroundColor: AppColors.card,
  },
  fallback: {
    width: FALLBACK_DOT,
    height: FALLBACK_DOT,
    borderRadius: FALLBACK_DOT / 2,
    backgroundColor: AppColors.ink,
  },
});
