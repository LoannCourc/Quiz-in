import type { ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { ButtonLabel } from '@/components/ui/ButtonLabel';
import { TvCastButton } from '@/components/host/TvCastButton';
import { AppColors, AppFonts, AppShadows, AppSizes } from '@/constants/appTheme';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';

// « Afficher sur la TV » (spec 4.1) : la pilule ouvre la liste des TV via showCastDialog, qui exige
// l'icône Cast native à l'écran : elle est donc dans la pilule. Une fois la TV connectée, la barre
// « TV connectée » (TvConnectedBar) remplace la pilule. onPress : liste des TV, précédée sur iOS de
// l'explication du réseau local la première fois (HostLobby). iOS : « Recherche des TV… » tant que la liste
// attend une TV (isSearching), sans nouvel appui possible.
// Tutoriel d'accueil (réplique, sans Cast) : castIcon remplace l'icône native, isPressedLook montre le bouton enfoncé.
export function TvCastPill({ onPress, isSearching = false, castIcon, isPressedLook = false }: { onPress: () => void; isSearching?: boolean; castIcon?: ReactNode; isPressedLook?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ busy: isSearching }}
      disabled={isSearching}
      onPress={onPress}
      style={({ pressed }) => [styles.pill, (pressed || isPressedLook) && styles.pressed, isSearching && styles.searching]}>
      {castIcon ?? <TvCastButton />}
      <ButtonLabel inRow style={styles.label}>{isSearching ? strings.cast.searching : strings.cast.showButton}</ButtonLabel>
      {/* Vide de la largeur de l'icône, à droite : le texte reste centré dans la pilule. */}
      {(HAS_CAST_ICON || castIcon) && <View style={styles.iconMirror} />}
    </Pressable>
  );
}

// Web : pas d'icône Cast (TvCastButton.web.tsx).
const HAS_CAST_ICON = Platform.OS !== 'web';

const styles = StyleSheet.create({
  pill: {
    minHeight: AppSizes.buttonHeight,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.four,
    borderRadius: AppSizes.radiusPill,
    backgroundColor: AppColors.highlight,
    boxShadow: AppShadows.hard,
  },
  pressed: {
    transform: [{ translateY: 4 }],
    boxShadow: AppShadows.pressed,
  },
  searching: {
    opacity: 0.75,
  },
  iconMirror: {
    width: AppSizes.castIconSize,
  },
  label: {
    color: AppColors.onHighlight,
    fontFamily: AppFonts.black,
    fontSize: 20,
  },
});
