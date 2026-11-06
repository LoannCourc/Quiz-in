import { PRIVACY_URL } from '@shared/constants';
import { Link } from 'expo-router';
import { Linking, StyleSheet, Text, View } from 'react-native';

import { AppColors } from '@/constants/appTheme';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';

// Page du site des joueurs, ouverte dans le navigateur du téléphone.
function openPrivacy() {
  Linking.openURL(PRIVACY_URL).catch((error: unknown) => {
    if (__DEV__) console.warn('[accueil] Page de confidentialité non ouverte', error);
  });
}

// À propos et Confidentialité sur une ligne, toujours visibles en bas de l'accueil (exigence des stores).
export function HomeFooterLinks() {
  return (
    <View style={styles.links}>
      <Link href="/about" style={homeFooterLinkStyle}>
        {strings.about.link}
      </Link>
      <Text accessibilityRole="link" onPress={openPrivacy} style={homeFooterLinkStyle}>
        {strings.about.privacyShortLink}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  links: {
    marginTop: 'auto',
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    columnGap: Spacing.four,
  },
  link: {
    paddingVertical: Spacing.two,
    color: AppColors.textMuted,
    textAlign: 'center',
    textDecorationLine: 'underline',
  },
});

export const homeFooterLinkStyle = styles.link;
