import { HOME_ROWS_GAP, type HomeTileDensity } from '@shared/homeLayout';
import { gameTileState } from '@shared/quizCatalog';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Logo } from '@/components/ui/Logo';
import { ButtonLabel } from '@/components/ui/ButtonLabel';
import { KeyboardIcon } from '@/components/ui/KeyboardIcon';
import type { MeasureTarget } from '@/components/ui/measureTarget';
import { AppColors, AppFonts, AppSizes, DISPLAY_LINE_HEIGHT } from '@/constants/appTheme';
import { strings, type GameType } from '@/constants/strings';
import { Spacing } from '@/constants/theme';

import { GameTile } from './GameTile';

const GAMES: readonly GameType[] = ['quiz', 'blindTest', 'bluff', 'draw', 'zoom'];
const TITLE_SIZE = 28;
const TITLE_SIZE_COMPACT = 22;
const JOIN_HEIGHT_COMPACT = 48;
const JOIN_ICON_SIZE = 22;

interface HomeViewProps {
  onOpenGame: (game: GameType) => void;
  // Bandeau en haut (« Reprendre la partie », choix du prochain jeu) ; il remplace « À quoi on joue ? », pour que
  // les lignes tiennent sans défilement.
  banner?: ReactNode;
  // Interrupteurs à distance : la tuile reste visible mais « Bientôt » si son jeu est coupé.
  // null : pas encore confirmé (tuile grisée, jamais « Bientôt »).
  isBlindTestEnabled: boolean | null;
  isDrawEnabled: boolean;
  isZoomEnabled: boolean | null;
  // Maquette J1 : rejoindre la partie d'un autre hôte avec son code (absent : pas de bouton).
  onJoinWithCode?: () => void;
  // Sans défilement : les lignes prennent la hauteur restante (densité donnée), les blocs sont
  // espacés de gap ; la hauteur de leur zone est mesurée (onGridHeight) pour choisir la densité.
  // isCompact : écran bas (logo, titre et bouton plus petits).
  fit?: { density: HomeTileDensity; gap: number; isCompact: boolean; onGridHeight: (height: number) => void };
  // À droite du logo (maquette G3 : trophée des badges).
  headerAction?: ReactNode;
  // Tutoriel d'accueil : tuiles mesurées pour les mettre en avant.
  tileTargets?: Partial<Record<GameType, MeasureTarget>>;
}

// Accueil de l'hôte (maquette C, « liste de cinq lignes ») : logo, « À quoi on joue ? », une ligne par jeu, qui
// ouvre le catalogue de ce jeu. Pas de recherche ici : elle reste dans chaque catalogue.
export function HomeView({ onOpenGame, banner, isBlindTestEnabled, isDrawEnabled, isZoomEnabled, onJoinWithCode, fit, headerAction, tileTargets }: HomeViewProps) {
  const isCompact = fit?.isCompact ?? false;
  const tile = (game: GameType) => (
    <GameTile
      key={game}
      game={game}
      state={gameTileState(game, { blindTest: isBlindTestEnabled, draw: isDrawEnabled, zoom: isZoomEnabled })}
      onPress={() => onOpenGame(game)}
      density={fit?.density}
      fill={fit !== undefined}
      target={tileTargets?.[game]}
    />
  );
  return (
    <View style={[styles.column, fit && { flex: 1, gap: fit.gap }]}>
      <View style={styles.header}>
        <Logo size={isCompact ? 'small' : 'medium'} align="start" />
        {headerAction}
      </View>
      {banner ?? (
        <ButtonLabel maxLines={1} style={[styles.title, isCompact && styles.titleCompact]}>
          {strings.home.title}
        </ButtonLabel>
      )}
      {fit ? (
        <View style={styles.fitGrid} onLayout={(event) => fit.onGridHeight(event.nativeEvent.layout.height)}>
          {GAMES.map(tile)}
        </View>
      ) : (
        <View style={styles.grid}>{GAMES.map(tile)}</View>
      )}
      {onJoinWithCode && (
        <Pressable
          accessibilityRole="button"
          onPress={onJoinWithCode}
          style={({ pressed }) => [styles.joinButton, isCompact && styles.joinCompact, pressed && styles.joinPressed]}>
          <KeyboardIcon size={JOIN_ICON_SIZE} color={AppColors.link} />
          <ButtonLabel inRow style={styles.joinLabel}>
            {strings.home.joinWithCode}
          </ButtonLabel>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  column: {
    gap: Spacing.four,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
  },
  joinButton: {
    minHeight: AppSizes.submitHeight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
    borderRadius: AppSizes.radiusPill,
    borderWidth: 3,
    borderColor: AppColors.link,
  },
  joinPressed: {
    opacity: 0.7,
  },
  joinLabel: {
    color: AppColors.link,
    fontFamily: AppFonts.black,
    fontSize: 14,
  },
  title: {
    color: AppColors.text,
    fontFamily: AppFonts.display,
    fontSize: TITLE_SIZE,
    lineHeight: Math.round(TITLE_SIZE * DISPLAY_LINE_HEIGHT),
    textAlign: 'left',
    textTransform: 'uppercase',
  },
  grid: {
    gap: HOME_ROWS_GAP,
  },
  // Sans défilement : la zone des lignes prend la place restante.
  fitGrid: {
    flex: 1,
    minHeight: 0,
    justifyContent: 'center',
    gap: HOME_ROWS_GAP,
  },
  titleCompact: {
    fontSize: TITLE_SIZE_COMPACT,
    lineHeight: Math.round(TITLE_SIZE_COMPACT * DISPLAY_LINE_HEIGHT),
  },
  joinCompact: {
    minHeight: JOIN_HEIGHT_COMPACT,
  },
});
