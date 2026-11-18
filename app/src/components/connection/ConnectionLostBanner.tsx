import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppColors, AppFonts, AppShadows, TEXT_FIT_SAFETY } from '@/constants/appTheme';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';

// Pendant une partie (hôte ou joueur) : bandeau en haut de l'écran à la place du panneau plein écran. Il laisse passer
// les touchers : l'hôte garde ses boutons (Question suivante, Passer…) et la partie n'est jamais bloquée par lui.
export function ConnectionLostBanner() {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.layer, { paddingTop: insets.top + Spacing.one }]}>
      <View style={styles.banner} accessibilityRole="alert" accessibilityLiveRegion="polite">
        <ActivityIndicator size="small" color={AppColors.connectionInk} />
        <Text style={styles.text} numberOfLines={2}>
          {strings.connection.banner}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  layer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
    paddingHorizontal: Spacing.three,
    pointerEvents: 'none',
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    maxWidth: 420,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
    borderRadius: 22,
    backgroundColor: AppColors.connectionCircle,
    boxShadow: AppShadows.hard,
  },
  text: {
    flexShrink: 1,
    color: AppColors.connectionInk,
    fontFamily: AppFonts.black,
    fontSize: 15,
    ...TEXT_FIT_SAFETY,
  },
});
