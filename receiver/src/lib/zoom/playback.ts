import { lastProgressInside, zoomProgress, zoomTimeOf, zoomView, type ZoomRect, type ZoomScene, type ZoomView } from '@shared/zoom'

// Recul de l'image, joué par le compositeur de la TV (element.animate) : le fil principal n'y travaille pas, et le
// mode allégé ne le coupe pas (le recul EST le jeu). Utilisé par components/ZoomImage.

// Image entière, et gros plan plus fin du départ (absent : l'image entière sert seule).
export interface ZoomImages {
  main: HTMLImageElement
  detail: HTMLImageElement | null
}

export interface ZoomPlayback {
  scene: ZoomScene
  detail: ZoomRect
  durationMs: number
  // Temps déjà écoulé depuis le début de la question.
  elapsedMs: number
  isFrozen: boolean
  // Gros plan immobile au départ (ZOOM_HOLD_MS) ; 0 : départ direct.
  holdMs: number
}

export type Cleanup = () => void

// Courbe du recul découpée en segments droits : linear() n'existe pas dans Chrome 92.
const KEYFRAMES = 60

// Taille de mise en page d'une image animée : jamais plus que sa définition réelle, sinon la TV fabrique
// une texture plus lourde sans aucun détail en plus.
function layerWidth(image: HTMLImageElement, maxWidth: number): number {
  return Math.min(maxWidth, image.naturalWidth / window.devicePixelRatio)
}

export function place(image: HTMLImageElement, width: number): void {
  image.className = 'zoom-layer'
  image.style.width = `${width}px`
  image.style.height = `${(width * image.naturalHeight) / image.naturalWidth}px`
}

export function transformOf(view: Pick<ZoomView, 'left' | 'top' | 'width'>, width: number): string {
  return `translate(${view.left.toFixed(3)}px, ${view.top.toFixed(3)}px) scale(${(view.width / width).toFixed(6)})`
}

// Place de la zone « détail » quand l'image entière occupe view.
function detailView(view: ZoomView, detail: ZoomRect): Pick<ZoomView, 'left' | 'top' | 'width'> {
  return { left: view.left + detail.x * view.width, top: view.top + detail.y * view.height, width: detail.width * view.width }
}

function start(animation: Animation, { elapsedMs, isFrozen }: ZoomPlayback): Cleanup {
  animation.currentTime = elapsedMs
  if (isFrozen) animation.pause()
  return () => animation.cancel()
}

// Étapes de l'animation, en parts de la durée : le départ, puis le recul seul (l'immobilité reste parfaite).
function samples({ durationMs, holdMs }: ZoomPlayback): number[] {
  const moving = Array.from({ length: KEYFRAMES + 1 }, (_, index) => zoomTimeOf(index / KEYFRAMES, durationMs, holdMs) / durationMs)
  return [...(holdMs > 0 ? [0] : []), ...moving, 1]
}

// Recul continu d'une image, joué par le compositeur : le fil principal n'y travaille pas.
export function animateLayer(frame: HTMLElement, image: HTMLImageElement, playback: ZoomPlayback, viewOf: (progress: number) => Pick<ZoomView, 'left' | 'top' | 'width'>): Cleanup {
  const width = layerWidth(image, viewOf(0).width)
  place(image, width)
  image.style.willChange = 'transform'
  frame.append(image)
  const frames = samples(playback).map((offset) => ({ offset, transform: transformOf(viewOf(zoomProgress(offset * playback.durationMs, playback.durationMs, playback.holdMs)), width) }))
  return start(image.animate(frames, { duration: playback.durationMs, fill: 'both' }), playback)
}

// Deux petites images au lieu d'une grande : l'image réduite, et dessus un gros plan fin tant que le
// cadre ne montre que lui ; il s'efface juste avant d'en sortir.
export function mountTwoImages(frame: HTMLElement, { main, detail }: ZoomImages, playback: ZoomPlayback): Cleanup {
  const { scene, durationMs, holdMs } = playback
  const lastInside = detail ? lastProgressInside(scene, playback.detail) : null
  const swapMs = zoomTimeOf(lastInside ?? 0, durationMs, holdMs)
  const stopBase = animateLayer(frame, main, playback, (progress) => zoomView(scene, progress))
  if (!detail || lastInside === null) return stopBase

  const stopDetail = animateLayer(frame, detail, playback, (progress) => detailView(zoomView(scene, progress), playback.detail))
  const endOffset = Math.max(0.001, swapMs / durationMs)
  const fade = detail.animate(
    [
      { offset: 0, opacity: 1 },
      { offset: Math.max(0, endOffset - 0.05), opacity: 1 },
      { offset: endOffset, opacity: 0 },
      { offset: 1, opacity: 0 },
    ],
    { duration: durationMs, fill: 'both' },
  )
  const stopFade = start(fade, playback)
  return () => {
    stopBase()
    stopDetail()
    stopFade()
  }
}
