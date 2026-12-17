import { fittedFontSize } from '@shared/fontSize';
import { imageThemeLook } from '@shared/imageThemes';
import type { QuizEntry } from '@shared/quizValidation';
import { zoomSelection, zoomShortage, zoomThemes } from '@shared/zoomChoice';
import { ZOOM_QUESTION_COUNTS } from '@shared/zoomGame';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { SELECTION_BORDER, SelectedMarks } from '@/components/host/catalog/DrawCategoryPicker';
import { QuestionCountBar } from '@/components/host/catalog/QuestionCountBar';
import { BackButton } from '@/components/ui/BackButton';
import { ButtonLabel } from '@/components/ui/ButtonLabel';
import { DrawCategoryIcon } from '@/components/ui/drawCategoryIcons';
import { ImageThemeIcon, imageThemeColor } from '@/components/ui/ImageThemeIcon';
import { Screen } from '@/components/ui/Screen';
import { AppColors, AppFonts, AppSizes, DISPLAY_LINE_HEIGHT } from '@/constants/appTheme';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';

const texts = strings.catalog.zoomChoice;
const COLUMNS = 3;
// Même taille pour tous les noms : la plus grande où le plus long tient sur une ligne.
const NAME_MAX_SIZE = 14;
const NAME_MIN_SIZE = 11;
const LETTER_WIDTH_RATIO = 0.62;

const shortName = (theme: string) => texts.shortNames[theme] ?? theme;

interface ZoomPickerProps {
  entries: readonly QuizEntry[];
  onBack: () => void;
  // themes vide : « Mélange ».
  onContinue: (themes: string[], count: number) => void;
}

// Choix d'une partie de Blur (spec 23) : « Mélange » (par défaut) ou un à plusieurs thèmes, puis 10, 15 ou 20
// images. Un nombre impossible est grisé, avec la raison ; le choix repasse alors au plus grand possible.
export function ZoomPicker({ entries, onBack, onContinue }: ZoomPickerProps) {
  const all = useMemo(() => zoomThemes(entries), [entries]);
  const [themes, setThemes] = useState<string[]>([]);
  const [count, setCount] = useState(ZOOM_QUESTION_COUNTS[0]);
  const [gridWidth, setGridWidth] = useState(0);
  const selection = zoomSelection(all, { themes, count });
  const shortage = zoomShortage(all, selection);
  const tileWidth = gridWidth > 0 ? Math.floor((gridWidth - (COLUMNS - 1) * Spacing.three) / COLUMNS) : 0;
  const longest = Math.max(1, ...all.map(({ theme }) => shortName(theme).length));
  const nameSize = fittedFontSize(NAME_MAX_SIZE, tileWidth - 2 * Spacing.two, longest, LETTER_WIDTH_RATIO, NAME_MIN_SIZE);

  function toggle(theme: string) {
    setThemes((current) => (current.includes(theme) ? current.filter((name) => name !== theme) : [...current, theme]));
  }

  const summary = selection.isMix ? texts.mix : selection.themes.length === 1 ? selection.themes[0] : texts.themeCount(selection.themes.length);
  const footer = (
    <QuestionCountBar
      labels={texts.countBar}
      options={ZOOM_QUESTION_COUNTS}
      available={selection.available}
      value={selection.count ?? 0}
      onChange={setCount}
      summary={summary}
      note={shortage && all.length > 0 ? texts.shortage(shortage) : undefined}
      onContinue={() => selection.count !== null && onContinue(selection.isMix ? [] : selection.themes, selection.count)}
      isContinueDisabled={selection.count === null}
    />
  );

  return (
    <Screen footer={all.length > 0 ? footer : undefined}>
      <View style={styles.header}>
        <BackButton onPress={onBack} label={strings.home.back} />
        <Text style={styles.brand} numberOfLines={1}>
          {strings.home.games.zoom.name}
        </Text>
      </View>
      {all.length === 0 ? (
        <Text style={styles.question}>{texts.empty}</Text>
      ) : (
        <>
          <View style={styles.titles}>
            <Text style={styles.question}>{texts.title}</Text>
            <Text style={styles.subtitle}>{texts.subtitle}</Text>
          </View>
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: selection.isMix }}
            accessibilityLabel={`${texts.mix}. ${texts.mixHint}`}
            onPress={() => setThemes([])}
            style={({ pressed }) => [styles.mix, pressed && styles.pressed]}>
            <View style={[styles.iconBox, { backgroundColor: AppColors.gameTiles.zoom }]}>
              <DrawCategoryIcon category="mix" size={MIX_ICON} color={AppColors.ink} />
            </View>
            <View style={styles.mixTexts}>
              <Text style={styles.mixTitle}>{texts.mix}</Text>
              <Text style={styles.count}>{texts.mixHint}</Text>
            </View>
            {selection.isMix && <SelectedMarks />}
          </Pressable>
          <View style={styles.grid} onLayout={(event) => setGridWidth(event.nativeEvent.layout.width)}>
            {tileWidth > 0 &&
              all.map(({ theme, total }) => {
                const isSelected = !selection.isMix && selection.themes.includes(theme);
                const look = imageThemeLook(entries, theme);
                return (
                  <Pressable
                    key={theme}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: isSelected }}
                    accessibilityLabel={`${theme}, ${texts.images(total)}`}
                    onPress={() => toggle(theme)}
                    style={({ pressed }) => [styles.tile, { width: tileWidth }, pressed && styles.pressed]}>
                    <View style={[styles.iconBox, { backgroundColor: imageThemeColor(theme, look) }]}>
                      <ImageThemeIcon theme={theme} look={look} size={TILE_ICON} />
                    </View>
                    <ButtonLabel style={[styles.tileName, { fontSize: nameSize }]}>{shortName(theme)}</ButtonLabel>
                    <ButtonLabel style={styles.count}>{texts.images(total)}</ButtonLabel>
                    {isSelected && <SelectedMarks />}
                  </Pressable>
                );
              })}
          </View>
        </>
      )}
    </Screen>
  );
}

const ICON_BOX = 48;
const TILE_ICON = 30;
const MIX_ICON = 34;
const BRAND_SIZE = 26;

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  brand: {
    flexShrink: 1,
    color: AppColors.accent,
    fontFamily: AppFonts.display,
    fontSize: BRAND_SIZE,
    lineHeight: Math.round(BRAND_SIZE * DISPLAY_LINE_HEIGHT),
    textTransform: 'uppercase',
  },
  titles: {
    gap: 2,
  },
  question: {
    color: AppColors.text,
    fontFamily: AppFonts.black,
    fontSize: AppSizes.textLarge,
  },
  subtitle: {
    color: AppColors.textMuted,
    fontFamily: AppFonts.bold,
    fontSize: 14,
  },
  mix: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.two + SELECTION_BORDER,
    borderRadius: AppSizes.radius,
    backgroundColor: AppColors.themeTile,
  },
  mixTexts: {
    flex: 1,
  },
  mixTitle: {
    color: AppColors.text,
    fontFamily: AppFonts.black,
    fontSize: 16,
  },
  iconBox: {
    width: ICON_BOX,
    height: ICON_BOX,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.three,
  },
  tile: {
    alignItems: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.one + SELECTION_BORDER,
    paddingVertical: Spacing.two + SELECTION_BORDER,
    borderRadius: AppSizes.radius,
    backgroundColor: AppColors.themeTile,
  },
  tileName: {
    color: AppColors.text,
    fontFamily: AppFonts.black,
  },
  count: {
    color: AppColors.textMuted,
    fontFamily: AppFonts.extraBold,
    fontSize: 13,
  },
  pressed: {
    opacity: 0.8,
  },
});
