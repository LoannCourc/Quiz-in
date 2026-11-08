// Tutoriel d'accueil (spec 22) : où poser la bulle d'explication par rapport au trou lumineux. Elle reste toujours
// entière à l'écran : du côté demandé, sinon de l'autre, sinon du côté qui a le plus de place, posée sur le trou et
// sans pointe (petit écran, grande police).

export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

export type CoachMarkSide = 'above' | 'below'

export interface CoachMarkInput {
  hole: Rect
  bubbleHeight: number
  screenHeight: number
  preferred: CoachMarkSide
  safeTop: number
  safeBottom: number
  gap: number
}

export interface CoachMarkLayout {
  top: number
  side: CoachMarkSide
  hasPointer: boolean
}

export function coachMarkLayout({ hole, bubbleHeight, screenHeight, preferred, safeTop, safeBottom, gap }: CoachMarkInput): CoachMarkLayout {
  const lowest = screenHeight - safeBottom - bubbleHeight
  const tops: Record<CoachMarkSide, number> = { below: hole.y + hole.height + gap, above: hole.y - gap - bubbleHeight }
  const fits: Record<CoachMarkSide, boolean> = { below: tops.below <= lowest, above: tops.above >= safeTop }
  const other: CoachMarkSide = preferred === 'below' ? 'above' : 'below'
  if (fits[preferred]) return { top: tops[preferred], side: preferred, hasPointer: true }
  if (fits[other]) return { top: tops[other], side: other, hasPointer: true }
  const roomBelow = screenHeight - safeBottom - (hole.y + hole.height)
  const roomAbove = hole.y - safeTop
  const side: CoachMarkSide = roomBelow >= roomAbove ? 'below' : 'above'
  return { top: Math.max(safeTop, side === 'below' ? lowest : safeTop), side, hasPointer: false }
}

// Trou agrandi autour de l'élément mis en avant, sans sortir de l'écran.
export function holeAround(target: Rect, padding: number, screenWidth: number): Rect {
  const x = Math.max(0, target.x - padding)
  const right = Math.min(screenWidth, target.x + target.width + padding)
  return { x, y: target.y - padding, width: right - x, height: target.height + 2 * padding }
}

// Élément trop bas pour laisser sa place à la bulle dessous : de combien remonter l'écran (comme s'il avait défilé).
export function shiftToFitBelow(targetBottom: number, roomBelow: number, screenHeight: number): number {
  return screenHeight > 0 ? Math.max(0, targetBottom + roomBelow - screenHeight) : 0
}

// Pointe de la bulle : sous le centre du trou, sans sortir des coins arrondis de la bulle.
export function coachMarkPointerLeft(hole: Rect, bubbleLeft: number, bubbleWidth: number, cornerMargin: number): number {
  const center = hole.x + hole.width / 2 - bubbleLeft
  return Math.min(bubbleWidth - cornerMargin, Math.max(cornerMargin, center))
}

// Plus grand écart, en points, entre deux rectangles (bords et taille).
export function rectGap(a: Rect, b: Rect): number {
  return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y), Math.abs(a.width - b.width), Math.abs(a.height - b.height))
}

// Mesure stable : les mêmes éléments, chacun au même endroit à l'image précédente (à un demi-point près, arrondis).
export const RECT_STABLE_TOLERANCE = 0.5

export function sameRects<Key extends string>(previous: Partial<Record<Key, Rect>>, next: Partial<Record<Key, Rect>>, keys: readonly Key[], tolerance = RECT_STABLE_TOLERANCE): boolean {
  return keys.every((key) => {
    const a = previous[key]
    const b = next[key]
    if (!a || !b) return a === b
    return rectGap(a, b) <= tolerance
  })
}

// Contrôle de développement : écart toléré entre le trou affiché et l'élément réel.
export const HOLE_CHECK_TOLERANCE = 2
