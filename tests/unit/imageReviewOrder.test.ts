// Page de contrôle des images : celles qui attendent Loann d'abord, sans jamais toucher aux fiches.
import { describe, expect, test } from 'vitest'

// @ts-expect-error script du navigateur sans types
import { filterViews, nextImage, sortViews, statusOf, summaryText } from '../../content/scripts/images/page/order.js'

const THEMES = ['Culture générale', 'Géographie']
const NONE = { license: false, people: false, marks: false, answers: false, difficulty: false }
const ALL = { license: true, people: true, marks: true, answers: true, difficulty: true }
const view = (id: string, decision: string, checks: object, isApproved = false) => ({ isApproved, fiche: { id, theme: id.startsWith('cg') ? THEMES[0] : THEMES[1], decision, checks: { ...NONE, ...checks } } })

const VIEWS = [
  view('cg-a', 'approved', ALL, true),
  view('cg-b', 'rejected', NONE),
  view('cg-c', 'pending', { ...ALL, answers: false }),
  view('ge-a', 'approved', ALL, true),
  // Approuvée, puis proposition changée dans le fichier.
  view('ge-b', 'approved', ALL, false),
  view('ge-c', 'pending', NONE),
  // Changée dans la page après l'approbation : seule la licence reste cochée.
  view('cg-d', 'pending', { license: true }),
  view('cg-e', 'pending', NONE),
]
const ids = (views: { fiche: { id: string } }[]) => views.map(({ fiche }) => fiche.id)

describe('ordre de la page de contrôle', () => {
  test('à contrôler ou à re-valider, à terminer, approuvées, refusées ; puis thème et identifiant', () => {
    const before = JSON.stringify(VIEWS)
    const sorted = sortViews(VIEWS, THEMES)
    expect(ids(sorted)).toEqual(['cg-d', 'cg-e', 'ge-b', 'ge-c', 'cg-c', 'cg-a', 'ge-a', 'cg-b'])
    expect(sorted.map(statusOf)).toEqual(['changed', 'todo', 'changed', 'todo', 'started', 'approved', 'approved', 'rejected'])
    expect(JSON.stringify(VIEWS)).toBe(before)
  })

  test('compteur et filtres', () => {
    expect(summaryText(VIEWS)).toBe('5 à contrôler / 2 approuvées / 1 refusée / 8 en tout')
    expect(ids(filterViews(VIEWS, { theme: 'Géographie', status: '' }))).toEqual(['ge-a', 'ge-b', 'ge-c'])
    expect(ids(filterViews(VIEWS, { theme: '', status: 'approved' }))).toEqual(['cg-a', 'ge-a'])
    expect(filterViews(VIEWS, { theme: '', status: 'waiting' })).toHaveLength(5)
  })

  test('image suivante : la prochaine à contrôler, même si la première vient d’être approuvée', () => {
    const order = ids(sortViews(VIEWS, THEMES))
    const after = VIEWS.map((item) => (item.fiche.id === 'cg-d' ? view('cg-d', 'approved', ALL, true) : item))
    expect(nextImage(order, 'cg-d', after)).toBe('cg-e')
    expect(nextImage(order, 'cg-c', after)).toBe('cg-e')
    const done = order.map((id) => view(id, 'approved', ALL, true))
    expect(nextImage(order, 'cg-d', done)).toBe('cg-e')
  })
})
