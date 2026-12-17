import { licenseText, mustNoteCrop } from '@shared/zoom';
import type { ImageCredit } from '@shared/types';
import { FlatList, Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { BackButton } from '@/components/ui/BackButton';
import { Screen } from '@/components/ui/Screen';
import { textStyles } from '@/components/ui/textStyles';
import { AppColors, AppFonts, AppSizes } from '@/constants/appTheme';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';

export type ImageCreditsState = { kind: 'loading' } | { kind: 'error' } | { kind: 'ready'; credits: ImageCredit[] };

const texts = strings.about.images;

// Crédits des images de Blur : titre complet, auteur, licence et source de chacune, avec leurs liens (les licences
// CC BY l'exigent). La liste dévoile des réponses : elle prévient.
export function ImageCreditsView({ state }: { state: ImageCreditsState }) {
  return (
    <Screen scrollable={false}>
      <BackButton />
      <FlatList
        style={styles.list}
        contentContainerStyle={styles.content}
        data={state.kind === 'ready' ? state.credits : []}
        keyExtractor={(credit, index) => `${index}-${credit.sourceUrl}`}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={textStyles.title}>{texts.title}</Text>
            <Text style={textStyles.muted}>{texts.spoiler}</Text>
            {state.kind === 'loading' && <Text style={textStyles.body}>{texts.loading}</Text>}
            {state.kind === 'error' && <Text style={textStyles.error}>{texts.error}</Text>}
          </View>
        }
        renderItem={({ item }) => <CreditRow credit={item} />}
      />
    </Screen>
  );
}

function CreditRow({ credit }: { credit: ImageCredit }) {
  return (
    <View style={styles.row}>
      <Text style={styles.title}>{credit.title}</Text>
      <Text style={styles.author}>{mustNoteCrop(credit) ? `${credit.author}. ${texts.modified}` : credit.author}</Text>
      <View style={styles.links}>
        <CreditLink label={licenseText(credit.license)} url={credit.licenseUrl} />
        <CreditLink label={credit.sourceName} url={credit.sourceUrl} />
      </View>
    </View>
  );
}

function CreditLink({ label, url }: { label: string; url: string }) {
  return (
    <Pressable accessibilityRole="link" hitSlop={8} onPress={() => void Linking.openURL(url)} style={({ pressed }) => pressed && styles.pressed}>
      <Text style={styles.link}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  list: {
    flex: 1,
  },
  content: {
    gap: Spacing.two,
    paddingBottom: Spacing.four,
  },
  header: {
    gap: Spacing.two,
    marginBottom: Spacing.two,
  },
  row: {
    gap: Spacing.one,
    padding: Spacing.three,
    borderRadius: AppSizes.radius,
    backgroundColor: AppColors.themeTile,
  },
  title: {
    color: AppColors.text,
    fontFamily: AppFonts.black,
    fontSize: 16,
  },
  author: {
    color: AppColors.textMuted,
    fontFamily: AppFonts.bold,
    fontSize: 14,
  },
  links: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: Spacing.three,
    rowGap: Spacing.two,
    marginTop: Spacing.one,
  },
  link: {
    color: AppColors.link,
    fontFamily: AppFonts.black,
    fontSize: 14,
    textDecorationLine: 'underline',
  },
  pressed: {
    opacity: 0.7,
  },
});
