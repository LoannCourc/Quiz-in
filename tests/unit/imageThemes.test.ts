// Thèmes de Blur : icône et couleur lues dans le catalogue (spec 23).
import { describe, expect, test } from 'vitest'

// @ts-expect-error script Node sans types
import { blurCatalog } from '../../scripts/test-project/blurTrial.mjs'
import { imageThemeErrors, imageThemeLook } from '../../shared/imageThemes'
import { parseQuizCatalog } from '../../shared/quizValidation'

const fiche = (theme: string, look: object = {}) => ({
  title: theme, theme, gameType: 'zoom', language: 'fr', difficulty: 2, difficultyLabel: 'Moyen', questionCount: 10, estimatedMinutes: 5, ...look,
})
const lookOf = (theme: string, ...fiches: object[]) => {
  const catalog = parseQuizCatalog(Object.fromEntries(fiches.map((entry, index) => [`blur-${index}`, entry])))
  expect(catalog.ignoredCount).toBe(0)
  return imageThemeLook(catalog.valid, theme)
}

describe('apparence d’un thème de Blur', () => {
  test('nouveau thème : icône et couleur du catalogue', () => {
    expect(lookOf('Animaux', fiche('Animaux', { themeIcon: 'paw', themeColor: 'lime' }))).toEqual({ icon: 'paw', color: 'lime' })
  })

  test('icône inconnue ou absente : repli, sans la couleur (le « ? » reste rose)', () => {
    for (const themeIcon of ['licorne', 'toString', 12, undefined]) {
      expect(lookOf('Animaux', fiche('Animaux', { themeIcon, themeColor: 'lime' }))).toEqual({ icon: null, color: null })
    }
  })

  test('couleur inconnue : l’icône reste', () => {
    expect(lookOf('Animaux', fiche('Animaux', { themeIcon: 'paw', themeColor: 'bordeaux' }))).toEqual({ icon: 'paw', color: null })
  })

  test('plusieurs fiches du même thème : la première qui a une icône connue', () => {
    expect(lookOf('Animaux', fiche('Sport', { themeIcon: 'trophy' }), fiche('Animaux'), fiche('Animaux', { themeIcon: 'dog', themeColor: 'blue' }))).toEqual({ icon: 'dog', color: 'blue' })
  })

  test('essai en famille : l’apparence suit jusqu’au catalogue', () => {
    const { quizzes } = blurCatalog([{ id: 'a', theme: 'Animaux', difficulty: 1, image: { full: 'f', detail: 'd' } }], 'https://x.web.app/images', { Animaux: { icon: 'paw', color: 'lime' } })
    expect(imageThemeLook(parseQuizCatalog(quizzes).valid, 'Animaux')).toEqual({ icon: 'paw', color: 'lime' })
  })

  test('contrôle du contenu', () => {
    expect(imageThemeErrors({ theme: 'Animaux', icon: 'paw', color: 'lime' })).toEqual([])
    expect(imageThemeErrors({ theme: 'Animaux', icon: 'licorne', color: 'bordeaux' })).toHaveLength(2)
    expect(imageThemeErrors({ theme: 'A|B', icon: 'paw', color: 'lime' })).toHaveLength(1)
    expect(imageThemeErrors({ theme: 'x'.repeat(41), icon: 'paw', color: 'lime' })).toHaveLength(1)
  })
})
