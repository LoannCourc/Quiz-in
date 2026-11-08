import { describe, expect, test } from 'vitest'

import { coachMarkLayout, coachMarkPointerLeft, holeAround, rectGap, sameRects, shiftToFitBelow } from '../../shared/coachMarkLayout'

const base = { bubbleHeight: 220, screenHeight: 640, safeTop: 24, safeBottom: 0, gap: 16 }
const holeAt = (y: number, height = 100) => ({ x: 20, y, width: 150, height })

describe('Bulle du tutoriel', () => {
  test('du côté demandé quand elle y tient', () => {
    expect(coachMarkLayout({ ...base, hole: holeAt(100), preferred: 'below' })).toEqual({ top: 216, side: 'below', hasPointer: true })
    expect(coachMarkLayout({ ...base, hole: holeAt(400), preferred: 'above' })).toEqual({ top: 164, side: 'above', hasPointer: true })
  })

  test('de l’autre côté si la place manque', () => {
    expect(coachMarkLayout({ ...base, hole: holeAt(450), preferred: 'below' })).toEqual({ top: 214, side: 'above', hasPointer: true })
    expect(coachMarkLayout({ ...base, hole: holeAt(60), preferred: 'above' })).toEqual({ top: 176, side: 'below', hasPointer: true })
  })

  test('aucun côté possible : entière à l’écran, sans pointe, posée sur le trou', () => {
    const below = coachMarkLayout({ ...base, hole: holeAt(150, 300), preferred: 'above' })
    expect(below).toEqual({ top: 420, side: 'below', hasPointer: false })
    expect(below.top + base.bubbleHeight).toBeLessThanOrEqual(base.screenHeight)
    const above = coachMarkLayout({ ...base, hole: holeAt(220, 400), preferred: 'below' })
    expect(above).toEqual({ top: 24, side: 'above', hasPointer: false })
  })

  test('tout juste à la limite de l’écran : elle tient', () => {
    expect(coachMarkLayout({ ...base, hole: holeAt(304), preferred: 'below' }).side).toBe('below')
    expect(coachMarkLayout({ ...base, hole: holeAt(305), preferred: 'below' }).side).toBe('above')
  })

  test('trou agrandi, jamais hors de la largeur de l’écran', () => {
    expect(holeAround({ x: 20, y: 100, width: 150, height: 80 }, 6, 360)).toEqual({ x: 14, y: 94, width: 162, height: 92 })
    expect(holeAround({ x: 2, y: 100, width: 356, height: 80 }, 6, 360)).toEqual({ x: 0, y: 94, width: 360, height: 92 })
  })

  test('écran remonté seulement si l’élément est trop bas ; hauteur pas encore connue : rien', () => {
    expect(shiftToFitBelow(300, 320, 640)).toBe(0)
    expect(shiftToFitBelow(760, 320, 640)).toBe(440)
    expect(shiftToFitBelow(760, 320, 0)).toBe(0)
  })

  test('pointe sous le centre du trou, gardée loin des coins', () => {
    expect(coachMarkPointerLeft(holeAt(100), 20, 320, 40)).toBe(75)
    expect(coachMarkPointerLeft({ x: 0, y: 0, width: 20, height: 20 }, 20, 320, 40)).toBe(40)
    expect(coachMarkPointerLeft({ x: 340, y: 0, width: 20, height: 20 }, 20, 320, 40)).toBe(280)
  })
})

describe('Mesure stable du trou', () => {
  const rect = { x: 20, y: 300, width: 320, height: 56 }

  test('écart entre deux rectangles', () => {
    expect(rectGap(rect, rect)).toBe(0)
    expect(rectGap(rect, { ...rect, y: 250 })).toBe(50)
    expect(rectGap(rect, { ...rect, width: 321.5 })).toBe(1.5)
  })

  test('stable : même rectangle à un demi-point près', () => {
    expect(sameRects({ main: rect }, { main: { ...rect, y: 300.4 } }, ['main'])).toBe(true)
    expect(sameRects({ main: rect }, { main: { ...rect, y: 324 } }, ['main'])).toBe(false)
  })

  test('un élément qui apparaît ou disparaît n’est pas stable', () => {
    expect(sameRects({}, { main: rect }, ['main'])).toBe(false)
    expect(sameRects({ main: rect }, {}, ['main'])).toBe(false)
    expect(sameRects({}, {}, ['main'])).toBe(true)
  })

  test('tous les éléments comptent', () => {
    expect(sameRects({ a: rect, b: rect }, { a: rect, b: { ...rect, x: 30 } }, ['a', 'b'])).toBe(false)
  })
})
