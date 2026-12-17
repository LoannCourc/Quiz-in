import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'

import { catalogThemes } from '../../shared/catalogRows'
import { DRAW_CATEGORIES, drawCategoryId } from '../../shared/drawWords'
import type { QuizEntry } from '../../shared/quizValidation'
import {
  GENRE_ICONS,
  hasThemeIcon,
  ICON_THEMES,
  isQuizIconName,
  quizIconOf,
  quizIllustrationOf,
  themeIconOf,
  themeIdOf,
} from '../../shared/themeIcons'
import { IMAGE_THEME_ICONS, imageThemeErrors } from '../../shared/imageThemes'

// Un dossier par type de jeu (content/scripts/quizFiles.mjs).
const QUIZ_DIRS = ['quiz', 'bluff', 'blind-test'].map((folder) => new URL(`../../content/quizzes/${folder}/`, import.meta.url))

// Fiches du contenu actuel : seuls le thème et l'icône comptent ici.
function contentEntries(): (QuizEntry & { icon?: unknown })[] {
  return QUIZ_DIRS.flatMap((dir) =>
    readdirSync(dir)
      .filter((file) => file.endsWith('.json'))
      .map((file) => JSON.parse(readFileSync(new URL(file, dir), 'utf8')) as QuizEntry & { icon?: unknown }),
  )
}

const IMAGE_THEMES = JSON.parse(readFileSync(new URL('../../content/image-themes.json', import.meta.url), 'utf8')) as Record<string, { icon: string; color: string }>

describe('Icônes de thème', () => {
  // Blur : l'icône vient du catalogue ; le nom du thème n'a pas besoin d'être connu de l'application.
  test('chaque thème de Blur a une icône et une couleur que l’application sait afficher', () => {
    expect(Object.keys(IMAGE_THEMES).length).toBeGreaterThan(0)
    expect(Object.entries(IMAGE_THEMES).flatMap(([theme, look]) => imageThemeErrors({ theme, ...look }))).toEqual([])
  })

  test('chaque thème des autres jeux a une icône d’après son nom', () => {
    const themes = catalogThemes(contentEntries())
    expect(themes.length).toBeGreaterThan(0)
    expect(themes.filter((theme) => !hasThemeIcon(theme))).toEqual([])
  })

  test('Culture générale et un thème inconnu gardent le « ? »', () => {
    expect(themeIconOf('Culture générale')).toBe('question')
    expect(themeIconOf('Thème inconnu')).toBe('question')
    expect(themeIconOf('toString')).toBe('question')
    expect(themeIconOf('Musique')).toBe('note')
  })

  test('toute icône choisie par un quiz du contenu existe dans la table', () => {
    const icons = contentEntries().flatMap((entry) => (entry.icon === undefined ? [] : [entry.icon]))
    expect(icons.length).toBeGreaterThan(0)
    expect(icons.filter((icon) => !isQuizIconName(icon))).toEqual([])
  })

  test('icône d’un quiz : la sienne, sinon celle du thème ; un identifiant inconnu est refusé', () => {
    expect(quizIconOf({ theme: 'Musique', icon: 'cassette' })).toBe('cassette')
    expect(quizIconOf({ theme: 'Musique' })).toBe('note')
    expect(isQuizIconName('licorne')).toBe(false)
    expect(GENRE_ICONS).toHaveLength(13)
    expect(isQuizIconName('tv')).toBe(true)
  })
})

// Identifiant technique attendu : libellé en minuscules, sans accents, mots séparés par des tirets.
function slugOf(label: string): string {
  return label
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
}

const ICONS_DIR = new URL('../../app/assets/icons/', import.meta.url)

function hasIllustration(set: string, id: string): boolean {
  return existsSync(new URL(`${set}/${id}.png`, ICONS_DIR))
}

describe('Illustrations', () => {
  test('identifiant de chaque thème : libellé sans accents ; thème inconnu : aucun', () => {
    for (const theme of ICON_THEMES) expect(themeIdOf(theme)).toBe(slugOf(theme))
    expect(themeIdOf('Thème inconnu')).toBeUndefined()
    expect(themeIdOf('toString')).toBeUndefined()
  })

  test('icône de thème → ensemble themes, icône de genre → ensemble blind-test', () => {
    expect(quizIllustrationOf('flask')).toEqual({ set: 'themes', id: 'sciences-et-nature' })
    // Un blind test qui choisit la note, le clap ou la manette prend l'illustration du thème.
    expect(quizIllustrationOf('note', 'Musique')).toEqual({ set: 'themes', id: 'musique' })
    expect(quizIllustrationOf('clapper', 'Musique')).toEqual({ set: 'themes', id: 'cinema-et-series' })
    expect(quizIllustrationOf('discoBall', 'Musique')).toEqual({ set: 'blind-test', id: 'discoBall' })
  })

  test('« ? » : Culture générale a son illustration, un thème inconnu garde le dessin', () => {
    expect(quizIllustrationOf('question', 'Culture générale')).toEqual({ set: 'themes', id: 'culture-generale' })
    expect(quizIllustrationOf(themeIconOf('Thème inconnu'), 'Thème inconnu')).toBeUndefined()
  })

  test('chaque icône de quiz, de jeu et de catégorie de Gribouille a son fichier (avec @2x et @3x)', () => {
    const wanted = [
      ...ICON_THEMES.map((theme) => quizIllustrationOf(themeIconOf(theme), theme)),
      ...GENRE_ICONS.map((icon) => quizIllustrationOf(icon)),
      ...Object.values(IMAGE_THEME_ICONS).map(([set, id]) => ({ set, id })),
      ...['quiz', 'blindTest', 'bluff', 'draw'].map((id) => ({ set: 'jeux', id })),
      ...[...DRAW_CATEGORIES.map(drawCategoryId), 'mix'].map((id) => ({ set: 'gribouille', id })),
    ]
    const missing = wanted.flatMap((entry) =>
      entry === undefined ? ['?'] : ['', '@2x', '@3x'].filter((scale) => !hasIllustration(entry.set, `${entry.id}${scale}`)).map((scale) => `${entry.set}/${entry.id}${scale}`),
    )
    expect(missing).toEqual([])
  })
})
