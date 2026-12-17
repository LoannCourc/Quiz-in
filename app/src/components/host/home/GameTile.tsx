import { homeHintSize, HOME_MAX_FONT_SCALE, HOME_TILE_LINE_HEIGHT, HOME_TILE_MAX_HEIGHT, HOME_TILE_METRICS, showsTileHint, type HomeTileDensity } from '@shared/homeLayout';
import type { GameTileState } from '@shared/quizCatalog';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { ButtonLabel } from '@/components/ui/ButtonLabel';
import type { MeasureTarget } from '@/components/ui/measureTarget';
import { AppColors, AppFonts, AppShadows, AppSizes, TEXT_FIT_SAFETY } from '@/constants/appTheme';
import { strings, type GameType } from '@/constants/strings';
import { Spacing } from '@/constants/theme';

import { GameIcon } from './GameIcon';

const BORDER = 4;
const LONGEST_HINT = Math.max(...Object.values(strings.home.games).map((game) => game.hint.length));
// Étiquette « Bientôt », à côté du nom : elle laisse la largeur à la phrase du jeu.
const BADGE_MAX_FONT_SCALE = 1.2;

function lineOf(fontSize: number) {
  return { fontSize, lineHeight: Math.round(fontSize * HOME_TILE_LINE_HEIGHT) };
}

interface GameTileProps {
  game: GameType;
  onPress: () => void;
  // soon : jeu coupé à distance, étiquette « Bientôt » à côté du nom, ligne éteinte, non cliquable.
  // pending : interrupteur pas encore confirmé, tuile éteinte, non cliquable, sans étiquette.
  state?: GameTileState;
  // Accueil sans défilement : densité choisie d'après la hauteur disponible (shared/homeLayout.ts), et la
  // ligne prend sa part de la hauteur.
  density?: HomeTileDensity;
  fill?: boolean;
  // Tutoriel d'accueil : tuile mesurée pour la mettre en avant.
  target?: MeasureTarget;
}

// Ligne d'un jeu de l'accueil (maquette C) : fond de la couleur du jeu, bord blanc, ombre dure encre ; à gauche
// l'illustration du jeu posée sur la couleur (son cerne bleu nuit la détache), puis le nom et la phrase en encre,
// une ligne chacun, jamais coupés. Une ligne « Bientôt » (jeu coupé à distance) reste visible mais ne
// s'ouvre pas.
export function GameTile({ game, onPress, state = 'open', density = 'normal', fill = false, target }: GameTileProps) {
  const color = AppColors.gameTiles[game];
  const isOff = state !== 'open';
  const { icon, padding, name: nameSize } = HOME_TILE_METRICS[density];
  const { width, fontScale } = useWindowDimensions();
  const hintSize = homeHintSize(density, LONGEST_HINT, width, fontScale);
  const { name, hint } = strings.home.games[game];
  return (
    <Pressable
      {...target}
      accessibilityRole="button"
      accessibilityLabel={`${name}. ${hint}`}
      accessibilityState={{ disabled: isOff }}
      disabled={isOff}
      onPress={onPress}
      style={({ pressed }) => [
        styles.tile,
        fill && styles.fill,
        { backgroundColor: color, paddingVertical: padding },
        pressed && styles.pressed,
        isOff && styles.soon,
      ]}>
      <GameIcon game={game} size={icon} color={AppColors.onGameTile} />
      <View style={styles.texts}>
        <View style={styles.nameRow}>
          <ButtonLabel inRow maxLines={1} style={[styles.name, lineOf(nameSize)]}>
            {name}
          </ButtonLabel>
          {state === 'soon' && (
            <View style={styles.badge}>
              <Text style={styles.badgeText} maxFontSizeMultiplier={BADGE_MAX_FONT_SCALE}>
                {strings.home.soonBadge}
              </Text>
            </View>
          )}
        </View>
        {showsTileHint(density) && (
          <Text numberOfLines={1} maxFontSizeMultiplier={HOME_MAX_FONT_SCALE} style={[styles.hint, lineOf(hintSize)]}>
            {hint}
          </Text>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.three,
    borderRadius: AppSizes.radiusCard,
    borderWidth: BORDER,
    borderColor: AppColors.gameTileBorder,
    boxShadow: AppShadows.hardInk,
  },
  // Accueil sans défilement : les lignes se partagent la hauteur, plafonnées sur un grand écran.
  fill: {
    flex: 1,
    minHeight: 0,
    maxHeight: HOME_TILE_MAX_HEIGHT,
  },
  texts: {
    flex: 1,
    minWidth: 0,
  },
  pressed: {
    transform: [{ translateY: 4 }],
    boxShadow: AppShadows.pressed,
  },
  soon: {
    opacity: 0.5,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  name: {
    color: AppColors.onGameTile,
    fontFamily: AppFonts.black,
    textAlign: 'left',
  },
  hint: {
    color: AppColors.onGameTile,
    fontFamily: AppFonts.bold,
    textAlign: 'left',
  },
  badge: {
    paddingHorizontal: Spacing.two,
    paddingVertical: 2,
    borderRadius: AppSizes.radiusPill,
    backgroundColor: AppColors.inkSurface,
  },
  badgeText: {
    ...TEXT_FIT_SAFETY,
    color: AppColors.text,
    fontFamily: AppFonts.black,
    fontSize: 11,
    textTransform: 'uppercase',
  },
});
