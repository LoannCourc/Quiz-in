import { downloadStoresFor, storeUrl, type AppStore } from '@shared/appDownload';
import { Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { ButtonLabel } from '@/components/ui/ButtonLabel';
import { AppColors, AppFonts, AppSizes, TEXT_FIT_SAFETY } from '@/constants/appTheme';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';

const texts = strings.game.ended.downloadCard;

// Carte discrète sous le classement final, sur le site des joueurs seulement (jamais dans l'appli) :
// Google Play sur Android, App Store sur iPhone et iPad, les deux sur un ordinateur.
export function DownloadAppCard({ showOnNative = false }: { showOnNative?: boolean }) {
  if (Platform.OS !== 'web' && !showOnNative) return null;
  const stores = downloadStoresFor(globalThis.navigator?.userAgent ?? '', globalThis.navigator?.maxTouchPoints ?? 0);

  return (
    <View style={styles.card}>
      <Text style={styles.title}>{texts.title}</Text>
      <Text style={styles.subtitle}>{texts.subtitle}</Text>
      {stores.map((store) => (
        <StoreButton key={store} store={store} />
      ))}
    </View>
  );
}

function StoreButton({ store }: { store: AppStore }) {
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => void Linking.openURL(storeUrl(store)).catch(() => undefined)}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
      <ButtonLabel style={styles.buttonLabel}>{store === 'googlePlay' ? texts.googlePlay : texts.appStore}</ButtonLabel>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.two,
    padding: Spacing.three,
    borderRadius: AppSizes.radiusCard,
    backgroundColor: AppColors.surface,
  },
  title: {
    color: AppColors.text,
    fontFamily: AppFonts.black,
    fontSize: 17,
    ...TEXT_FIT_SAFETY,
  },
  subtitle: {
    color: AppColors.textMuted,
    fontFamily: AppFonts.extraBold,
    fontSize: 14,
  },
  button: {
    minHeight: 48,
    marginTop: Spacing.one,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.three,
    borderRadius: AppSizes.radiusPill,
    borderWidth: 3,
    borderColor: AppColors.link,
  },
  pressed: {
    opacity: 0.7,
  },
  buttonLabel: {
    color: AppColors.link,
    fontFamily: AppFonts.black,
    fontSize: 15,
  },
});
