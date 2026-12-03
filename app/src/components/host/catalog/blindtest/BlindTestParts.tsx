import { levelDots, type BlindTestFacet } from '@shared/blindTestCatalog';
import { fittedFontSize } from '@shared/fontSize';
import { quizLevel } from '@shared/quizCatalog';
import type { QuizEntry } from '@shared/quizValidation';
import type { DifficultyLevel } from '@shared/types';
import { themeIconOf } from '@shared/themeIcons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ButtonLabel } from '@/components/ui/ButtonLabel';
import { ThemeIcon } from '@/components/ui/ThemeIcon';
import { AppColors, AppFonts, AppSizes, DISPLAY_LINE_HEIGHT, TEXT_FIT_SAFETY } from '@/constants/appTheme';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';

const texts = strings.catalog.blindTest;

// Libellé d'une tuile (« 80s », « Rock », « Facile ») et titre de sa liste (« Années 80 »).
export function facetLabel(facet: BlindTestFacet): string {
  if (facet.tab === 'genre') return texts.genres[facet.value];
  if (facet.tab === 'decade') return texts.decades[facet.value];
  return strings.catalog.difficultyLevels[facet.value];
}

export function facetTitle(facet: BlindTestFacet): string {
  return facet.tab === 'decade' ? texts.decadeTitles[facet.value] : facetLabel(facet);
}

interface TileProps {
  facet: BlindTestFacet;
  count: number;
  playedCount: number;
  accent: string;
  width: number;
  onPress: () => void;
}

const TILE_HEIGHT = 104;
const TILE_LABEL_MAX = 26;
// « Toutes époques » sur une ligne dans une tuile d'écran de 320 points.
const TILE_LABEL_MIN = 9;
// Largeur d'une lettre de Bowlby One, prudente (minuscules accentuées comprises).
const TILE_CHAR_WIDTH = 0.82;
const CORNER = 40;

// Tuile d'un onglet (maquette BT5) : quart de disque coloré en haut à droite, libellé en couleur,
// nombre de blind tests et nombre déjà joués sur ce téléphone.
export function BlindTestTile({ facet, count, playedCount, accent, width, onPress }: TileProps) {
  const label = facetLabel(facet);
  // Le libellé tient toujours sur une ligne : taille d'après la largeur de la tuile (largeur moyenne mesurée
  // des lettres de Bowlby One), 26 au plus.
  const labelSize = fittedFontSize(TILE_LABEL_MAX, width - Spacing.three * 2, label.length, TILE_CHAR_WIDTH, TILE_LABEL_MIN);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${texts.count(count)}, ${texts.played(playedCount)}`}
      onPress={onPress}
      style={({ pressed }) => [styles.tile, { width }, pressed && styles.pressed]}>
      <View style={[styles.corner, { backgroundColor: accent }]} />
      <Text style={[styles.tileLabel, { color: accent, fontSize: labelSize, lineHeight: Math.round(labelSize * DISPLAY_LINE_HEIGHT) }]} numberOfLines={1}>
        {label}
      </Text>
      <View>
        <Text style={styles.tileCount}>{texts.count(count)}</Text>
        <Text style={styles.tilePlayed}>{texts.played(playedCount)}</Text>
      </View>
    </Pressable>
  );
}

// Points de difficulté : pleins jusqu'au niveau, le 4e niveau (« Impossible ») tout en rose. total : 4 pour
// un blind test, 3 pour un quiz (feuille « Trier et filtrer ») ; color : points pleins sur un fond or.
export function LevelDots({ level, total = 4, color }: { level: DifficultyLevel; total?: number; color?: string }) {
  const filled = levelDots(level);
  const filledColor = color ?? (level === 'impossible' ? AppColors.levelDotImpossible : AppColors.levelDot);
  return (
    <View style={styles.dots}>
      {Array.from({ length: total }, (_, index) => index + 1).map((dot) => (
        <View key={dot} style={[styles.dot, dot <= filled ? { backgroundColor: filledColor } : [styles.dotEmpty, color !== undefined && { borderColor: color }]]} />
      ))}
    </View>
  );
}

const ROW_CARD_HEIGHT = 88;
const ROW_GAP = 10;
// Hauteur d'une ligne dans la liste (FlatList, getItemLayout) : la carte et l'espace dessous.
export const ROW_HEIGHT = ROW_CARD_HEIGHT + ROW_GAP;
const ROW_ICON = 56;
const PLAYED_ICON_OPACITY = 0.55;

// Ligne de la liste filtrée (maquette A) : icône du blind test sur la couleur de son genre, titre, genre,
// difficulté, chevron. Déjà joué : carte teintée de vert, icône atténuée et pastille « ✓ JOUÉ » à la place du
// chevron (la coche et le mot disent l'état, pas seulement la couleur).
export function BlindTestRow({ quiz, isPlayed, onPress }: { quiz: QuizEntry; isPlayed: boolean; onPress: () => void }) {
  const level = quizLevel(quiz);
  const genre = quiz.genre ? texts.genres[quiz.genre] : '';
  const label = `${quiz.title}, ${genre}, ${strings.catalog.difficultyLevels[level]}`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={isPlayed ? `${label}, ${texts.playedRow}` : label}
      onPress={onPress}
      style={({ pressed }) => [styles.row, isPlayed && styles.rowPlayed, pressed && styles.pressed]}>
      <View style={[styles.rowIcon, isPlayed && styles.rowIconPlayed, { backgroundColor: quiz.genre ? AppColors.blindTestGenres[quiz.genre] : AppColors.surface }]}>
        <ThemeIcon name={quiz.icon ?? themeIconOf(quiz.theme)} theme={quiz.theme} size={32} />
      </View>
      <View style={styles.rowTexts}>
        <Text style={styles.rowTitle} numberOfLines={1}>
          {quiz.title}
        </Text>
        <Text style={styles.rowGenre} numberOfLines={1}>
          {genre}
        </Text>
        <View style={styles.rowLevel}>
          <LevelDots level={level} />
          <Text style={styles.rowLevelLabel}>{strings.catalog.difficultyLevels[level]}</Text>
        </View>
      </View>
      {isPlayed ? <PlayedBadge /> : <View style={styles.chevron} />}
    </Pressable>
  );
}

// Coche dessinée (les polices du design n'ont pas ✓) et « JOUÉ ».
function PlayedBadge() {
  return (
    <View style={styles.playedBadge}>
      <View style={styles.playedCheck} />
      <Text style={styles.playedLabel}>{texts.playedBadge}</Text>
    </View>
  );
}

// Pastille de filtre : active (or, avec ✕ pour la retirer) ou à ouvrir (contour, « ▾ »).
export function FilterChip({ label, isActive, onPress, accessibilityLabel }: { label: string; isActive: boolean; onPress: () => void; accessibilityLabel?: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      onPress={onPress}
      style={({ pressed }) => [styles.chip, isActive && styles.chipActive, pressed && styles.pressed]}>
      <ButtonLabel stretch={false} style={[styles.chipLabel, isActive && styles.chipLabelActive]}>
        {label}
      </ButtonLabel>
    </Pressable>
  );
}

const DOT = 8;

const styles = StyleSheet.create({
  tile: {
    height: TILE_HEIGHT,
    justifyContent: 'space-between',
    padding: Spacing.three,
    borderRadius: AppSizes.radius,
    backgroundColor: AppColors.blindTestTile,
    overflow: 'hidden',
  },
  // Quart de disque : un disque dont seul le coin bas gauche dépasse dans la tuile.
  corner: {
    position: 'absolute',
    top: -CORNER,
    right: -CORNER,
    width: CORNER * 2,
    height: CORNER * 2,
    borderRadius: CORNER,
  },
  pressed: {
    opacity: 0.75,
  },
  tileLabel: {
    ...TEXT_FIT_SAFETY,
    // Devant le quart de disque (décoratif), qui est positionné en absolu.
    zIndex: 1,
    fontFamily: AppFonts.display,
  },
  tileCount: {
    color: AppColors.text,
    fontFamily: AppFonts.black,
    fontSize: 15,
  },
  tilePlayed: {
    color: AppColors.textMuted,
    fontFamily: AppFonts.bold,
    fontSize: 12,
  },
  dots: {
    flexDirection: 'row',
    gap: 3,
  },
  dot: {
    width: DOT,
    height: DOT,
    borderRadius: DOT / 2,
  },
  dotEmpty: {
    borderWidth: 1.5,
    borderColor: AppColors.levelDotEmpty,
  },
  row: {
    height: ROW_CARD_HEIGHT,
    marginBottom: ROW_GAP,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.three,
    borderRadius: AppSizes.radius,
    borderWidth: 2,
    borderColor: AppColors.chipBorder,
    backgroundColor: AppColors.blindTestRow,
  },
  rowPlayed: {
    borderColor: AppColors.blindTestPlayedBorder,
    backgroundColor: AppColors.blindTestPlayedRow,
  },
  rowIcon: {
    width: ROW_ICON,
    height: ROW_ICON,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowIconPlayed: {
    opacity: PLAYED_ICON_OPACITY,
  },
  rowTexts: {
    flex: 1,
    gap: 1,
  },
  rowTitle: {
    color: AppColors.text,
    fontFamily: AppFonts.black,
    fontSize: 16,
  },
  rowGenre: {
    color: AppColors.textMuted,
    fontFamily: AppFonts.bold,
    fontSize: 13,
  },
  rowLevel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    marginTop: 2,
  },
  rowLevelLabel: {
    ...TEXT_FIT_SAFETY,
    color: AppColors.text,
    fontFamily: AppFonts.extraBold,
    fontSize: 12,
  },
  // Chevron dessiné : deux bords d'un carré tourné.
  chevron: {
    width: 10,
    height: 10,
    marginRight: 2,
    borderTopWidth: 2,
    borderRightWidth: 2,
    borderColor: AppColors.textMuted,
    transform: [{ rotate: '45deg' }],
  },
  playedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: AppSizes.radiusPill,
    backgroundColor: AppColors.playedBadge,
  },
  playedCheck: {
    width: 5,
    height: 9,
    marginTop: -2,
    borderRightWidth: 2,
    borderBottomWidth: 2,
    borderColor: AppColors.onPlayedBadge,
    transform: [{ rotate: '45deg' }],
  },
  playedLabel: {
    ...TEXT_FIT_SAFETY,
    color: AppColors.onPlayedBadge,
    fontFamily: AppFonts.black,
    fontSize: 11,
    letterSpacing: 0.66,
    textTransform: 'uppercase',
  },
  chip: {
    height: AppSizes.chipHeight,
    justifyContent: 'center',
    paddingHorizontal: Spacing.three,
    borderRadius: AppSizes.radiusPill,
    borderWidth: 2,
    borderColor: AppColors.chipBorder,
  },
  chipActive: {
    borderColor: AppColors.accent,
    backgroundColor: AppColors.accent,
  },
  chipLabel: {
    color: AppColors.text,
    fontFamily: AppFonts.black,
    fontSize: 14,
  },
  chipLabelActive: {
    color: AppColors.onAccent,
  },
});
