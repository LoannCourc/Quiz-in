import { checkedZoomSelection, themeTags, zoomSelection, zoomShortage, zoomThemes } from '../../shared/zoomChoice'
import type { QuizEntry } from '../../shared/quizValidation'
import { describe, expect, it } from 'vitest'

function quiz(id: string, theme: string, questionCount: number, gameType: QuizEntry['gameType'] = 'zoom'): QuizEntry {
  return { id, title: id, theme, gameType, language: 'fr', difficulty: 2, difficultyLabel: '', questionCount, estimatedMinutes: 5, description: '', audience: 'all', poster: 'pink', addedAt: '' } as QuizEntry
}

const ENTRIES = [quiz('b', 'Sport', 10), quiz('a', 'Histoire', 10), quiz('c', 'Musique', 0), quiz('d', 'Histoire', 10, 'quiz'), quiz('e', 'Cinéma et séries', 5)]
const THEMES = zoomThemes(ENTRIES)

describe('Blur : thèmes et nombre d’images', () => {
  it('propose seulement les thèmes qui ont des images, sans compter les autres jeux', () => {
    expect(THEMES).toEqual([
      { theme: 'Cinéma et séries', total: 5 },
      { theme: 'Histoire', total: 10 },
      { theme: 'Sport', total: 10 },
    ])
  })

  it('Mélange : tous les thèmes', () => {
    expect(zoomSelection(THEMES, { themes: [], count: 20 })).toMatchObject({ isMix: true, total: 25, available: [10, 15, 20], count: 20 })
    expect(zoomShortage(THEMES, zoomSelection(THEMES, { themes: [], count: 10 }))).toBeNull()
  })

  it('un thème de 10 images : 15 et 20 grisés, avec la raison', () => {
    const selection = zoomSelection(THEMES, { themes: ['Histoire'], count: 10 })
    expect(selection).toMatchObject({ isMix: false, available: [10], count: 10 })
    expect(zoomShortage(THEMES, selection)).toEqual({ scope: 'one', total: 10, missing: [15, 20] })
  })

  it('thème retiré : le nombre repasse au plus grand possible, et revient si on le remet', () => {
    const wanted = 20
    expect(zoomSelection(THEMES, { themes: ['Histoire', 'Sport'], count: wanted }).count).toBe(20)
    expect(zoomSelection(THEMES, { themes: ['Histoire'], count: wanted }).count).toBe(10)
    expect(zoomSelection(THEMES, { themes: ['Cinéma et séries'], count: wanted }).count).toBeNull()
  })

  it('plusieurs thèmes, ou tous : la raison ne propose d’ajouter un thème que s’il en reste', () => {
    expect(zoomShortage(THEMES, zoomSelection(THEMES, { themes: ['Cinéma et séries', 'Histoire'], count: 10 }))).toEqual({ scope: 'several', total: 15, missing: [20] })
    const small = THEMES.slice(0, 2)
    expect(zoomShortage(small, zoomSelection(small, { themes: [], count: 10 }))?.scope).toBe('all')
  })

  it('pastilles de la fiche : à partir de trois thèmes, puis le nombre des autres', () => {
    for (const themes of [[], ['a'], ['a', 'b']]) expect(themeTags(themes)).toEqual({ shown: [], hiddenCount: 0 })
    expect(themeTags(['a', 'b', 'c'])).toEqual({ shown: ['a', 'b', 'c'], hiddenCount: 0 })
    expect(themeTags(['a', 'b', 'c', 'd', 'e'])).toEqual({ shown: ['a', 'b', 'c'], hiddenCount: 2 })
  })

  it('adresse de la fiche : thème inconnu ou nombre impossible refusés', () => {
    expect(checkedZoomSelection(THEMES, ['Histoire'], 10)?.themes).toEqual(['Histoire'])
    expect(checkedZoomSelection(THEMES, [], 20)?.isMix).toBe(true)
    expect(checkedZoomSelection(THEMES, ['Histoire'], 15)).toBeNull()
    expect(checkedZoomSelection(THEMES, ['Musique'], 10)).toBeNull()
    expect(checkedZoomSelection(THEMES, ['Histoire'], Number.NaN)).toBeNull()
  })
})
