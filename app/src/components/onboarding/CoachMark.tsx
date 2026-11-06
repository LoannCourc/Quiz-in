import { coachMarkLayout, coachMarkPointerLeft, type CoachMarkSide, type Rect } from '@shared/coachMarkLayout';
import { useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ButtonLabel } from '@/components/ui/ButtonLabel';
import { GRID, line, type Pen } from '@/components/ui/iconShapes';
import { useEntrance, useLoop } from '@/components/ui/motion';
import { AppColors, AppFonts, AppShadows, AppSizes, DISPLAY_LINE_HEIGHT } from '@/constants/appTheme';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';

const SIDE_MARGIN = Spacing.three;
const BORDER = 3;
const RADIUS = 30;
const POINTER_SIZE = 18;
// Place laissée entre le trou et la bulle : la pointe, et le flottement de la bulle.
const HOLE_GAP = POINTER_SIZE / 2 + 8;
const SCREEN_MARGIN = Spacing.two;
const TITLE_SIZE = 24;
const MAX_FONT_SCALE = 1.3;
const FLOAT_LOOP_MS = 2400;
const FLOAT_DISTANCE = 6;
const BEAT_LOOP_MS = 2400;
const BEAT_SCALE = 1.04;
const ENTRY_MS = 200;
const ENTRY_DISTANCE = 12;
const ARROW_SIZE = 20;

interface CoachMarkProps {
  hole: Rect;
  preferred: CoachMarkSide;
  screenHeight: number;
  stepNumber: number;
  title: string;
  text: string;
  onSkip: () => void;
  onNext: () => void;
  isAnimated: boolean;
}

// Bulle d'explication du tutoriel : étape, titre, texte, « Passer » et « Suivant », avec une pointe vers le trou. Toujours
// entière à l'écran (shared/coachMarkLayout.ts) : invisible le temps de mesurer sa hauteur. Flotte doucement ; rien ne
// bouge avec « réduire les animations ».
export function CoachMark({ hole, preferred, screenHeight, stepNumber, title, text, onSkip, onNext, isAnimated }: CoachMarkProps) {
  const window = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [bubbleHeight, setBubbleHeight] = useState(0);
  const float = useLoop({ durationMs: FLOAT_LOOP_MS, isAnimated });
  const entry = useEntrance({ durationMs: ENTRY_MS, isAnimated });

  const width = Math.min(window.width - 2 * SIDE_MARGIN, AppSizes.contentMaxWidth);
  const left = (window.width - width) / 2;
  const layout = coachMarkLayout({
    hole,
    bubbleHeight,
    screenHeight,
    preferred,
    safeTop: insets.top + SCREEN_MARGIN,
    safeBottom: insets.bottom + SCREEN_MARGIN,
    gap: HOLE_GAP,
  });
  const pointerLeft = coachMarkPointerLeft(hole, left, width, RADIUS + POINTER_SIZE / 2) - POINTER_SIZE / 2;
  const motion = {
    opacity: entry,
    transform: [
      { translateY: entry.interpolate({ inputRange: [0, 1], outputRange: [ENTRY_DISTANCE, 0] }) },
      { translateY: float.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, -FLOAT_DISTANCE, 0] }) },
    ],
  };

  return (
    <Animated.View
      onLayout={(event) => setBubbleHeight(event.nativeEvent.layout.height)}
      style={[styles.bubble, { left, width, top: layout.top }, bubbleHeight === 0 ? styles.measuring : motion]}>
      {layout.hasPointer && (
        <View style={[styles.pointer, { left: pointerLeft }, layout.side === 'below' ? styles.pointerUp : styles.pointerDown]} />
      )}
      <Text style={styles.step} maxFontSizeMultiplier={MAX_FONT_SCALE}>
        {strings.onboarding.stepLabel(stepNumber)}
      </Text>
      <Text style={styles.title} maxFontSizeMultiplier={MAX_FONT_SCALE}>
        {title}
      </Text>
      <Text style={styles.text} maxFontSizeMultiplier={MAX_FONT_SCALE}>
        {text}
      </Text>
      <View style={styles.actions}>
        <SkipLink onPress={onSkip} />
        <NextButton onPress={onNext} isAnimated={isAnimated} />
      </View>
    </Animated.View>
  );
}

function SkipLink({ onPress }: { onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={strings.onboarding.skipLabel} onPress={onPress} style={styles.skip}>
      <Text style={styles.skipText} maxFontSizeMultiplier={MAX_FONT_SCALE}>
        {strings.onboarding.skip}
      </Text>
    </Pressable>
  );
}

function ArrowIcon() {
  const pen: Pen = { k: ARROW_SIZE / GRID, color: AppColors.onHighlight };
  return <View style={styles.arrow}>{[line(pen, 'shaft', 4, 12, 20, 12), line(pen, 'headUp', 20, 12, 14, 6), line(pen, 'headDown', 20, 12, 14, 18)]}</View>;
}

function NextButton({ onPress, isAnimated }: { onPress: () => void; isAnimated: boolean }) {
  const beat = useLoop({ durationMs: BEAT_LOOP_MS, isAnimated });
  const scale = beat.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, BEAT_SCALE, 1] });
  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={strings.onboarding.nextLabel}
        onPress={onPress}
        style={({ pressed }) => [styles.next, pressed && styles.nextPressed]}>
        <ButtonLabel inRow style={styles.nextLabel}>
          {strings.onboarding.next}
        </ButtonLabel>
        <ArrowIcon />
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bubble: {
    position: 'absolute',
    gap: Spacing.two,
    padding: Spacing.three,
    borderWidth: BORDER,
    borderColor: AppColors.onboardingBubbleBorder,
    borderRadius: RADIUS,
    backgroundColor: AppColors.onboardingBubble,
    boxShadow: AppShadows.onboardingBubble,
  },
  measuring: {
    opacity: 0,
  },
  // Losange posé sur le bord de la bulle : seuls ses deux côtés extérieurs ont le contour.
  pointer: {
    position: 'absolute',
    width: POINTER_SIZE,
    height: POINTER_SIZE,
    backgroundColor: AppColors.onboardingBubble,
    borderColor: AppColors.onboardingBubbleBorder,
    transform: [{ rotate: '45deg' }],
  },
  pointerUp: {
    top: -POINTER_SIZE / 2 - BORDER / 2,
    borderTopWidth: BORDER,
    borderLeftWidth: BORDER,
  },
  pointerDown: {
    bottom: -POINTER_SIZE / 2 - BORDER / 2,
    borderBottomWidth: BORDER,
    borderRightWidth: BORDER,
  },
  step: {
    color: AppColors.textMuted,
    fontFamily: AppFonts.black,
    fontSize: 12,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },
  title: {
    color: AppColors.accent,
    fontFamily: AppFonts.display,
    fontSize: TITLE_SIZE,
    lineHeight: Math.round(TITLE_SIZE * DISPLAY_LINE_HEIGHT),
    textTransform: 'uppercase',
  },
  text: {
    color: AppColors.text,
    fontFamily: AppFonts.extraBold,
    fontSize: 16,
    lineHeight: 22,
  },
  actions: {
    marginTop: Spacing.one,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
  },
  skip: {
    minHeight: 44,
    minWidth: 44,
    justifyContent: 'center',
  },
  skipText: {
    color: AppColors.textMuted,
    fontFamily: AppFonts.black,
    fontSize: 16,
    textDecorationLine: 'underline',
  },
  next: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.four,
    borderRadius: AppSizes.radiusPill,
    backgroundColor: AppColors.highlight,
    boxShadow: AppShadows.submit,
  },
  nextPressed: {
    transform: [{ translateY: 3 }],
    boxShadow: AppShadows.submitPressed,
  },
  nextLabel: {
    color: AppColors.onHighlight,
    fontFamily: AppFonts.black,
    fontSize: 18,
  },
  arrow: {
    width: ARROW_SIZE,
    height: ARROW_SIZE,
  },
});
