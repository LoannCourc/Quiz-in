import { Animated, Pressable, StyleSheet, View } from 'react-native';

import { ButtonLabel } from '@/components/ui/ButtonLabel';
import { GRID, line, type Pen } from '@/components/ui/iconShapes';
import { useLoop } from '@/components/ui/motion';
import { AppColors, AppFonts, AppShadows, AppSizes } from '@/constants/appTheme';
import { Spacing } from '@/constants/theme';

const BEAT_LOOP_MS = 2400;
const BEAT_SCALE = 1.04;
const ARROW_SIZE = 20;

function ArrowIcon() {
  const pen: Pen = { k: ARROW_SIZE / GRID, color: AppColors.onHighlight };
  return <View style={styles.arrow}>{[line(pen, 'shaft', 4, 12, 20, 12), line(pen, 'headUp', 20, 12, 14, 6), line(pen, 'headDown', 20, 12, 14, 18)]}</View>;
}

interface NextButtonProps {
  label: string;
  accessibilityLabel: string;
  onPress: () => void;
  isAnimated: boolean;
}

// Bouton rose du tutoriel, avec une flèche : « Suivant » et « C'est parti ! ». Léger battement, sauf avec « réduire les
// animations ».
export function NextButton({ label, accessibilityLabel, onPress, isAnimated }: NextButtonProps) {
  const beat = useLoop({ durationMs: BEAT_LOOP_MS, isAnimated });
  const scale = beat.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, BEAT_SCALE, 1] });
  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        onPress={onPress}
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
        <ButtonLabel stretch={false} style={styles.label}>
          {label}
        </ButtonLabel>
        <ArrowIcon />
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.four,
    borderRadius: AppSizes.radiusPill,
    backgroundColor: AppColors.highlight,
    boxShadow: AppShadows.submit,
  },
  pressed: {
    transform: [{ translateY: 3 }],
    boxShadow: AppShadows.submitPressed,
  },
  label: {
    color: AppColors.onHighlight,
    fontFamily: AppFonts.black,
    fontSize: 18,
  },
  arrow: {
    width: ARROW_SIZE,
    height: ARROW_SIZE,
  },
});
