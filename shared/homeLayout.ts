// Accueil de l'hôte (« À quoi on joue ? ») sans défilement : une ligne par jeu, les cinq lignes se partagent la
// hauteur restante. Leur densité se choisit d'après la hauteur mesurée de leur zone et la police du système.
// Jamais de défilement (les liens « À propos » et « Confidentialité » restent visibles en bas, exigence des
// stores) : si même la densité serrée ne tient pas, lignes minimales, sans la phrase d'explication.

export const HOME_GAME_COUNT = 5

export type HomeTileDensity = 'normal' | 'medium' | 'tight' | 'minimal'

export interface HomeTileMetrics {
  // Côté de l'illustration du jeu, posée directement sur la couleur de la ligne.
  icon: number
  // Marge au-dessus et au-dessous du contenu.
  padding: number
  // Tailles de police du nom et de la phrase, une ligne chacun (phrase : au plus, voir homeHintSize).
  name: number
  hint: number
}

export const HOME_TILE_METRICS: Record<HomeTileDensity, HomeTileMetrics> = {
  normal: { icon: 60, padding: 10, name: 22, hint: 15 },
  medium: { icon: 48, padding: 6, name: 20, hint: 14 },
  tight: { icon: 38, padding: 2, name: 17, hint: 13 },
  minimal: { icon: 30, padding: 1, name: 17, hint: 13 },
}

// Lignes minimales : le nom seul, sans la phrase d'explication.
export function showsTileHint(density: HomeTileDensity): boolean {
  return density !== 'minimal'
}

// Largeur prise autour de la phrase : marges de l'écran, bords et marges de la ligne, écart avec l'icône.
const AROUND_HINT = 32 + 8 + 32 + 16
// Largeur moyenne d'un caractère de la phrase (Nunito Bold), en part de sa taille de police.
const HINT_CHAR_WIDTH = 0.53
const HINT_MIN_SIZE = 9

// Taille de la phrase, la même sur les cinq lignes : celle qui laisse la plus longue tenir sur une ligne.
export function homeHintSize(density: HomeTileDensity, longestHint: number, windowWidth: number, fontScale: number): number {
  const { icon, hint } = HOME_TILE_METRICS[density]
  const scale = Math.min(Math.max(fontScale, 1), HOME_MAX_FONT_SCALE)
  const fitted = (windowWidth - AROUND_HINT - icon) / (longestHint * HINT_CHAR_WIDTH * scale)
  return Math.max(HINT_MIN_SIZE, Math.min(hint, Math.floor(fitted * 2) / 2))
}

const DENSITIES: readonly HomeTileDensity[] = ['normal', 'medium', 'tight', 'minimal']
// Hauteur de ligne du texte, en part de sa taille de police.
export const HOME_TILE_LINE_HEIGHT = 1.3
// Bords de la ligne (4 + 4).
const BORDERS = 8
// Police du système plafonnée sur les libellés des lignes (ButtonLabel).
export const HOME_MAX_FONT_SCALE = 1.4
// Écart entre deux lignes, et hauteur maximale d'une ligne (grand écran).
export const HOME_ROWS_GAP = 10
export const HOME_TILE_MAX_HEIGHT = 112

export function homeTileHeightNeeded(density: HomeTileDensity, fontScale: number): number {
  const { icon, padding, name, hint } = HOME_TILE_METRICS[density]
  const scale = Math.min(Math.max(fontScale, 1), HOME_MAX_FONT_SCALE)
  const text = (name + (showsTileHint(density) ? hint : 0)) * HOME_TILE_LINE_HEIGHT * scale
  return 2 * padding + Math.max(icon, text) + BORDERS
}

// Densité la plus confortable qui tient dans la zone des lignes ; minimale si rien ne tient.
// null : mesure inutilisable (zone pas encore dessinée), à ignorer.
export function homeTileDensity(gridHeight: number, fontScale: number): HomeTileDensity | null {
  if (!Number.isFinite(gridHeight) || gridHeight <= 0) return null
  const tileHeight = (gridHeight - (HOME_GAME_COUNT - 1) * HOME_ROWS_GAP) / HOME_GAME_COUNT
  return DENSITIES.find((density) => homeTileHeightNeeded(density, fontScale) <= tileHeight) ?? 'minimal'
}

// Sous cette hauteur de fenêtre, accueil compact : logo, titre et bouton « J'ai un code » plus petits.
export const HOME_COMPACT_BELOW_HEIGHT = 760

// Écart entre les blocs de l'accueil, réduit par paliers sur un écran bas.
export function homeBlockGap(windowHeight: number): number {
  if (windowHeight >= 760) return 20
  if (windowHeight >= 640) return 12
  return 8
}
