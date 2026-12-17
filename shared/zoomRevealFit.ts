// Blur, écran de résultat du téléphone : la bonne réponse doit se voir sans défiler, même sur un petit écran
// (320 × 568) ou avec une grande police. Même contenu partout ; seules les tailles et les marges changent.
import { DISPLAY_CHAR_WIDTH, linesNeeded, TEXT_CHAR_WIDTH } from './labelFit'
import { trackOptionParts } from './trackOption'

export interface ZoomRevealSizes {
  // Écart entre les blocs.
  gap: number
  title: number
  // Côté de la pièce des points, et taille du nombre.
  coin: number
  coinPoints: number
  coinLabel: number
  // « TA RÉPONSE », en équipes : plus long que « POINTS ».
  coinAnswer: number
  // « Pour l’équipe : … » et « La bonne réponse ».
  text: number
  // Agrandissement au plus par la police du système, pour les textes de cet écran.
  maxFontScale: number
  // Pastille de la réponse : hauteur minimale.
  pill: number
  flame: number
}

// null : tailles habituelles, celles des autres jeux.
export const ZOOM_REVEAL_COMPACT: ZoomRevealSizes = { gap: 12, title: 30, coin: 156, coinPoints: 40, coinLabel: 15, coinAnswer: 14, text: 18, maxFontScale: 1.3, pill: 68, flame: 38 }
export const ZOOM_REVEAL_SMALL: ZoomRevealSizes = { gap: 9, title: 26, coin: 126, coinPoints: 32, coinLabel: 13, coinAnswer: 12, text: 16, maxFontScale: 1.2, pill: 60, flame: 32 }
export const ZOOM_REVEAL_TIGHT: ZoomRevealSizes = { gap: 6, title: 24, coin: 110, coinPoints: 26, coinLabel: 12, coinAnswer: 11, text: 15, maxFontScale: 1.15, pill: 54, flame: 28 }
const USUAL: ZoomRevealSizes = { gap: 24, title: 40, coin: 224, coinPoints: 54, coinLabel: 18, coinAnswer: 18, text: 24, maxFontScale: 1.4, pill: 82, flame: 48 }

export interface ZoomRevealContent {
  title: string
  // Pastille de l'équipe.
  hasTeam: boolean
  // « Pour l’équipe : … », ou « Aucun point pour cette image » ; null : aucune.
  line: string | null
  // Pièce des points (pas pour une image annulée).
  hasCoin: boolean
  hasStreak: boolean
  // « La bonne réponse » au-dessus de la pastille (pas quand le joueur a trouvé).
  hasAnswerLabel: boolean
  answer: string
}

export interface ZoomRevealSpace {
  // Place laissée au contenu : fenêtre, moins les marges sûres et le pied fixe.
  width: number
  height: number
  fontScale: number
}

const DISPLAY_LINE = 1.58
const TEXT_LINE = 1.37
const SCREEN_PADDING = 16
// Étapes, « Prochaine image dans N s » et sa barre (police habituelle).
const WAIT_HEADER = 77
const TEAM_CHIP = 25
// Pastille : lettre, marges et bords autour du texte de la réponse.
const PILL_TEXT_INSET = 112
// Œuvre d'art : l'auteur, une ligne sous le titre.
const AUTHOR_FONT = 16

export function zoomRevealHeight(sizes: ZoomRevealSizes, content: ZoomRevealContent, { width, fontScale }: ZoomRevealSpace): number {
  const scale = Math.min(Math.max(fontScale, 1), sizes.maxFontScale)
  const inner = width - 2 * SCREEN_PADDING
  const text = (value: string, size: number, room: number) => linesNeeded(value, size * scale * TEXT_CHAR_WIDTH, room) * size * scale * TEXT_LINE
  const answer = trackOptionParts(content.answer)
  const title = linesNeeded(content.title, sizes.title * scale * DISPLAY_CHAR_WIDTH, inner) * sizes.title * scale * DISPLAY_LINE
  const blocks = [
    WAIT_HEADER * scale,
    title,
    ...(content.hasCoin ? [sizes.coin] : []),
    ...(content.hasTeam ? [TEAM_CHIP * scale] : []),
    ...(content.line === null ? [] : [text(content.line, sizes.text, inner)]),
    ...(content.hasStreak ? [sizes.flame] : []),
    ...(content.hasAnswerLabel ? [sizes.text * scale * TEXT_LINE] : []),
    Math.max(sizes.pill, text(answer.title, 20, inner - PILL_TEXT_INSET) + (answer.artist === null ? 0 : AUTHOR_FONT * scale * TEXT_LINE) + SCREEN_PADDING),
  ]
  return 2 * SCREEN_PADDING + blocks.reduce((sum, height) => sum + height, 0) + (blocks.length - 1) * sizes.gap
}

// Les plus grandes tailles qui tiennent ; null : tailles habituelles. Rien ne tient : les plus serrées.
export function zoomRevealSizes(content: ZoomRevealContent, space: ZoomRevealSpace): ZoomRevealSizes | null {
  if (zoomRevealHeight(USUAL, content, space) <= space.height) return null
  return [ZOOM_REVEAL_COMPACT, ZOOM_REVEAL_SMALL].find((sizes) => zoomRevealHeight(sizes, content, space) <= space.height) ?? ZOOM_REVEAL_TIGHT
}
