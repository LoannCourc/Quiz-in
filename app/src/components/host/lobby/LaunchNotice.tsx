import { useEffect } from 'react';
import { AccessibilityInfo, Animated, StyleSheet, Text } from 'react-native';

import { useEntrance, useReduceMotion } from '@/components/ui/motion';
import { AppColors, AppFonts, AppShadows, AppSizes } from '@/constants/appTheme';
import { Spacing } from '@/constants/theme';

// Temps de lire une phrase courte, puis le message part tout seul.
const NOTICE_MS = 4000;
const FADE_MS = 150;

// Message temporaire du salon, posé juste au-dessus du pied : rien ne bouge quand il apparaît ou disparaît.
export function LaunchNotice({ text, onHide }: { text: string; onHide: () => void }) {
  const isReduced = useReduceMotion();
  const opacity = useEntrance({ durationMs: FADE_MS, isAnimated: !isReduced });
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(text);
    const timer = setTimeout(onHide, NOTICE_MS);
    return () => clearTimeout(timer);
  }, [text, onHide]);
  return (
    <Animated.View style={[styles.notice, { opacity }]}>
      <Text style={styles.text}>{text}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  notice: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: '100%',
    marginBottom: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three,
    borderRadius: AppSizes.radius,
    backgroundColor: AppColors.accent,
    boxShadow: AppShadows.hard,
    pointerEvents: 'none',
  },
  text: {
    color: AppColors.onAccent,
    fontFamily: AppFonts.black,
    fontSize: 17,
    textAlign: 'center',
  },
});
