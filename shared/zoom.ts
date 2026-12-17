import type { ImageCredit } from './types'

// Jeu d'image dézoomée. Seul endroit où son nom est écrit. Les identifiants du code restent neutres
// (« zoom »).
export const ZOOM_GAME_NAME = 'Blur'
// Question unique du jeu, la même pour toutes les images.
export const ZOOM_QUESTION_TEXT = 'Qu’est-ce que c’est ?'

// Durées d'une question (décision de Loann) : choix multiples, puis saisie libre.
export const ZOOM_CHOICE_MS = 20_000
export const ZOOM_FREE_MS = 30_000
// Le recul occupe les premiers 85 % du temps ; l'image reste entière jusqu'à la fin.
export const ZOOM_MOVING_SHARE = 0.85
// Grossissement de départ, et le plus petit accepté (image d'origine un peu petite, spec 23).
export const ZOOM_DEFAULT_FACTOR = 6
export const ZOOM_MIN_FACTOR = 5
// Gros plan immobile au départ : éteint (départ direct par défaut), gardé pour une TV qui aurait un à-coup.
export const ZOOM_HOLD_MS = 600
// Cadre de l'image sur la TV (disposition A), en rem : 1 122 × 711 px sur un écran de 1 920 × 1 080. Les
// images sont recadrées à ses proportions, sans bande sur les côtés.
export const ZOOM_FRAME_REM = { width: 37.4, height: 23.7 }
export const ZOOM_FRAME_RATIO = ZOOM_FRAME_REM.width / ZOOM_FRAME_REM.height

export interface ZoomPoint {
  x: number
  y: number
}

export interface ZoomScene {
  imageWidth: number
  imageHeight: number
  frameWidth: number
  frameHeight: number
  // Point de zoom, en parts de l'image (0 à 1).
  focus: ZoomPoint
  // Grossissement de départ par rapport à l'image entière.
  factor: number
}

// Image affichée dans le cadre : taille et coin haut gauche, en pixels du cadre.
export interface ZoomView {
  left: number
  top: number
  width: number
  height: number
  // Grossissement par rapport à l'image entière (1 à la fin).
  zoom: number
}

export interface ZoomRect {
  x: number
  y: number
  width: number
  height: number
}

// Avancement du recul, de 0 (gros plan) à 1 (image entière). Calculé d'après l'heure de début : une TV
// rechargée en pleine question reprend au bon endroit. holdMs : gros plan immobile avant le recul, pris sur
// son temps (l'image est entière au même moment avec et sans).
export function zoomProgress(elapsedMs: number, durationMs: number, holdMs = 0): number {
  const movingMs = durationMs * ZOOM_MOVING_SHARE - holdMs
  return movingMs <= 0 ? 1 : Math.min(1, Math.max(0, (elapsedMs - holdMs) / movingMs))
}

// Moment où le recul atteint cet avancement (inverse de zoomProgress).
export function zoomTimeOf(progress: number, durationMs: number, holdMs = 0): number {
  return holdMs + progress * Math.max(0, durationMs * ZOOM_MOVING_SHARE - holdMs)
}

// Place d'un axe : image plus petite que le cadre, centrée ; sinon le point de zoom au milieu, sans jamais
// montrer de vide au bord.
function axisOffset(frame: number, image: number, focus: number): number {
  if (image <= frame) return (frame - image) / 2
  return Math.min(0, Math.max(frame - image, frame / 2 - focus * image))
}

// Le recul est régulier à l'œil : le grossissement est divisé par le même facteur à chaque instant. Au
// départ, l'image remplit toujours le cadre, même très allongé.
export function zoomView(scene: ZoomScene, progress: number): ZoomView {
  const { imageWidth, imageHeight, frameWidth, frameHeight, focus, factor } = scene
  const contain = Math.min(frameWidth / imageWidth, frameHeight / imageHeight)
  const cover = Math.max(frameWidth / imageWidth, frameHeight / imageHeight)
  const start = Math.max(contain * factor, cover)
  const scale = start ** (1 - progress) * contain ** progress
  const width = imageWidth * scale
  const height = imageHeight * scale
  return {
    left: axisOffset(frameWidth, width, focus.x),
    top: axisOffset(frameHeight, height, focus.y),
    width,
    height,
    zoom: scale / contain,
  }
}

// Partie de l'image visible dans le cadre, en parts de l'image.
export function visibleRect(scene: ZoomScene, view: ZoomView): ZoomRect {
  const x = Math.max(0, -view.left / view.width)
  const y = Math.max(0, -view.top / view.height)
  return {
    x,
    y,
    width: Math.min(1, scene.frameWidth / view.width),
    height: Math.min(1, scene.frameHeight / view.height),
  }
}

// Dernier avancement (au centième) où toute la partie visible tient dans la zone « détail » ; null si
// même le gros plan de départ en sort.
export function lastProgressInside(scene: ZoomScene, detail: ZoomRect): number | null {
  const margin = 0.002
  let last: number | null = null
  for (let step = 0; step <= 100; step++) {
    const view = visibleRect(scene, zoomView(scene, step / 100))
    const isInside =
      view.x >= detail.x - margin &&
      view.y >= detail.y - margin &&
      view.x + view.width <= detail.x + detail.width + margin &&
      view.y + view.height <= detail.y + detail.height + margin
    if (!isInside) break
    last = step / 100
  }
  return last
}

// Licences acceptées pour les images, en clair (identifiants : content/scripts/images/rules.ts).
export function licenseText(license: string): string {
  if (license === 'PDM-1.0') return 'Domaine public'
  return license.replace('CC0-1.0', 'CC0').replace(/^CC-BY-/, 'CC BY ')
}

// Recadrage à signaler dans le crédit : seule CC BY l'exige (ni le domaine public ni CC0).
export function mustNoteCrop({ license, modified }: Pick<ImageCredit, 'license' | 'modified'>): boolean {
  return modified === true && license.startsWith('CC-BY')
}
