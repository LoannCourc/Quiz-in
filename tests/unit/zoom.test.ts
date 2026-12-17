import { describe, expect, test } from 'vitest'

import { lastProgressInside, visibleRect, ZOOM_HOLD_MS, zoomProgress, zoomTimeOf, zoomView, type ZoomScene } from '../../shared/zoom'

const landscape: ZoomScene = { imageWidth: 2560, imageHeight: 1985, frameWidth: 1110, frameHeight: 675, focus: { x: 0.84, y: 0.22 }, factor: 4 }
const portrait: ZoomScene = { ...landscape, imageWidth: 1800, imageHeight: 2560, focus: { x: 0.6, y: 0.2 } }
const wideFrame: ZoomScene = { ...portrait, frameWidth: 1728, frameHeight: 400 }
const steps = Array.from({ length: 101 }, (_, index) => index / 100)

describe('recul de l’image', () => {
  test('avancement : 0 au début, 1 à 85 % du temps, puis image entière', () => {
    expect(zoomProgress(-500, 20_000)).toBe(0)
    expect(zoomProgress(8_500, 20_000)).toBeCloseTo(0.5)
    expect(zoomProgress(17_000, 20_000)).toBe(1)
    expect(zoomProgress(40_000, 20_000)).toBe(1)
  })

  test('gros plan immobile au départ : rien ne bouge avant 0,6 s, image entière au même moment', () => {
    expect(zoomProgress(599, 20_000, ZOOM_HOLD_MS)).toBe(0)
    expect(zoomProgress(700, 20_000, ZOOM_HOLD_MS)).toBeGreaterThan(0)
    expect(zoomProgress(16_900, 20_000, ZOOM_HOLD_MS)).toBeLessThan(1)
    expect(zoomProgress(17_000, 20_000, ZOOM_HOLD_MS)).toBe(1)
    for (const hold of [0, ZOOM_HOLD_MS]) for (const step of [0, 0.25, 0.5, 1]) expect(zoomProgress(zoomTimeOf(step, 20_000, hold), 20_000, hold)).toBeCloseTo(step)
  })

  test.each([['paysage', landscape], ['portrait', portrait], ['cadre très allongé', wideFrame]])('%s : finit entière et centrée', (_, scene) => {
    const end = zoomView(scene, 1)
    expect(end.zoom).toBeCloseTo(1)
    expect(end.left).toBeCloseTo((scene.frameWidth - end.width) / 2)
    expect(end.top).toBeCloseTo((scene.frameHeight - end.height) / 2)
    expect(end.width).toBeLessThanOrEqual(scene.frameWidth + 0.001)
    expect(end.height).toBeLessThanOrEqual(scene.frameHeight + 0.001)
  })

  test.each([['paysage', landscape], ['portrait', portrait], ['cadre très allongé', wideFrame]])('%s : recule sans à-coup ni vide au bord', (_, scene) => {
    const first = zoomView(scene, 0)
    expect(first.width).toBeGreaterThanOrEqual(scene.frameWidth - 0.001)
    expect(first.height).toBeGreaterThanOrEqual(scene.frameHeight - 0.001)
    let previous = first
    for (const step of steps) {
      const view = zoomView(scene, step)
      expect(view.zoom).toBeLessThanOrEqual(previous.zoom + 1e-9)
      if (view.width > scene.frameWidth) {
        expect(view.left).toBeLessThanOrEqual(0)
        expect(view.left + view.width).toBeGreaterThanOrEqual(scene.frameWidth - 0.001)
      }
      previous = view
    }
  })

  test('zone « détail » : quittée en cours de route, jamais utilisée si elle ne couvre pas le départ', () => {
    const detail = { x: 0.43988, y: 0.01673, width: 0.56012, height: 0.40642 }
    const last = lastProgressInside(landscape, detail)
    expect(last).not.toBeNull()
    const view = visibleRect(landscape, zoomView(landscape, last!))
    expect(view.x).toBeGreaterThanOrEqual(detail.x - 0.003)
    expect(view.y + view.height).toBeLessThanOrEqual(detail.y + detail.height + 0.003)
    expect(lastProgressInside(wideFrame, { x: 0.2, y: 0, width: 0.5, height: 0.4 })).toBeNull()
  })
})
