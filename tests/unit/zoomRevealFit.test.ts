import { describe, expect, test } from 'vitest'

import { ZOOM_REVEAL_COMPACT, ZOOM_REVEAL_TIGHT, zoomRevealHeight, zoomRevealSizes, type ZoomRevealContent } from '../../shared/zoomRevealFit'

const team: ZoomRevealContent = { title: 'Bonne réponse !', hasTeam: true, line: 'Pour l’équipe : +1 000 (3 mauvaises lettres)', hasCoin: true, hasStreak: false, hasAnswerLabel: false, answer: 'Champ de blé avec cyprès' }
const wrong: ZoomRevealContent = { ...team, title: 'Trop tard', hasAnswerLabel: true, answer: 'Une réponse de quarante caractères, là' }
const art: ZoomRevealContent = { ...wrong, answer: 'La Liberté guidant le peuple – Léonard de Vinci' }
const solo: ZoomRevealContent = { ...team, hasTeam: false, line: null }
const cancelled: ZoomRevealContent = { ...wrong, title: 'Image annulée', line: 'Aucun point pour cette image', hasCoin: false }

describe('Blur : la bonne réponse visible sans défiler', () => {
  test('grand écran : tailles habituelles', () => {
    expect(zoomRevealSizes(solo, { width: 390, height: 844, fontScale: 1 })).toBeNull()
  })

  test.each([
    [320, 568, 1],
    [320, 568, 1.3],
    [360, 640, 1],
    [360, 640, 1.3],
    [360, 640, 2],
    [390, 844, 1.3],
  ])('%i × %i, police × %f : tout tient, en équipes, avec ou sans bonne réponse', (width, height, fontScale) => {
    const space = { width, height, fontScale }
    expect(zoomRevealSizes(team, space)).not.toBeNull()
    for (const content of [team, wrong, art, { ...team, hasStreak: true }, cancelled]) {
      const sizes = zoomRevealSizes(content, space)
      expect(zoomRevealHeight(sizes ?? ZOOM_REVEAL_TIGHT, content, space)).toBeLessThanOrEqual(height)
    }
  })

  test('les tailles se resserrent seulement quand il le faut', () => {
    expect(zoomRevealSizes(team, { width: 360, height: 700, fontScale: 1 })).toBe(ZOOM_REVEAL_COMPACT)
    expect(zoomRevealSizes(team, { width: 320, height: 500, fontScale: 1.3 })).toBe(ZOOM_REVEAL_TIGHT)
  })
})
