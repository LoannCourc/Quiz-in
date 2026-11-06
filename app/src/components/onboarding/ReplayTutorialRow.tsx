import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { SettingsIcon } from '@/components/host/settings/SettingsIcon';
import { AppColors, AppFonts, AppSizes } from '@/constants/appTheme';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';

// « À propos et crédits » : revoir le tutoriel, sans toucher à l'indicateur ; on revient ensuite sur cet écran.
export function ReplayTutorialRow() {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push({ pathname: '/onboarding', params: { replay: '1' } })}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <Text style={styles.label}>{strings.onboarding.replay}</Text>
      <View style={styles.chevron}>
        <SettingsIcon name="chevron" color={AppColors.link} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.three,
    borderRadius: AppSizes.radius,
    borderWidth: 2,
    borderColor: AppColors.link,
  },
  pressed: {
    opacity: 0.7,
  },
  label: {
    flex: 1,
    color: AppColors.text,
    fontFamily: AppFonts.black,
    fontSize: 16,
  },
  chevron: {
    marginLeft: 'auto',
  },
});
