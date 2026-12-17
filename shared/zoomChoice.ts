import { catalogThemes, filterByGameType } from './catalogRows'
import { availableQuestionCounts, poolQuestionTotal } from './questionPool'
import type { QuizEntry } from './quizValidation'
import { imageCountFor, ZOOM_QUESTION_COUNTS } from './zoomGame'

// Choix d'une partie de Blur (spec 23) : « Mélange » ou un à plusieurs thèmes, puis le nombre d'images.
// Logique pure, commune à l'écran du choix et à la fiche de la partie.

export interface ZoomTheme {
  theme: string
  total: number
}

// Thèmes qui ont des images, par ordre alphabétique. Un thème sans image n'est jamais proposé.
export function zoomThemes(entries: readonly QuizEntry[]): ZoomTheme[] {
  const quizzes = filterByGameType(entries, 'zoom')
  return catalogThemes(quizzes)
    .map((theme) => ({ theme, total: poolQuestionTotal(quizzes.filter((quiz) => quiz.theme === theme)) }))
    .filter(({ total }) => total > 0)
}

export interface ZoomChoice {
  // Thèmes cochés, dans l'ordre du catalogue ; vide : « Mélange » (tous les thèmes).
  themes: readonly string[]
  // Nombre d'images voulu par l'hôte.
  count: number
}

export interface ZoomSelection {
  themes: string[]
  isMix: boolean
  total: number
  // Nombres possibles (les autres sont grisés).
  available: number[]
  // Nombre retenu : celui voulu, sinon le plus grand possible ; null : pas assez d'images pour une partie.
  count: number | null
}

export function zoomSelection(all: readonly ZoomTheme[], choice: ZoomChoice): ZoomSelection {
  const chosen = all.filter(({ theme }) => choice.themes.includes(theme))
  const isMix = chosen.length === 0
  const used = isMix ? all : chosen
  const total = used.reduce((sum, theme) => sum + theme.total, 0)
  return {
    themes: used.map(({ theme }) => theme),
    isMix,
    total,
    available: availableQuestionCounts(ZOOM_QUESTION_COUNTS, total),
    count: imageCountFor(choice.count, total),
  }
}

// Pourquoi des nombres sont grisés ; null : aucun ne l'est.
export interface ZoomShortage {
  // Un seul thème choisi, plusieurs, ou tous (aucun thème à ajouter).
  scope: 'one' | 'several' | 'all'
  total: number
  missing: number[]
}

export function zoomShortage(all: readonly ZoomTheme[], selection: ZoomSelection): ZoomShortage | null {
  const missing = ZOOM_QUESTION_COUNTS.filter((count) => !selection.available.includes(count))
  if (missing.length === 0) return null
  const scope = selection.themes.length === all.length ? 'all' : selection.themes.length === 1 ? 'one' : 'several'
  return { scope, total: selection.total, missing }
}

// Pastilles des thèmes sur la fiche : seulement à partir de trois thèmes (avec un ou deux, le titre les nomme déjà),
// les trois premiers, puis « +2 » pour les autres.
const THEME_TAGS = 3

export function themeTags<T>(themes: readonly T[]): { shown: T[]; hiddenCount: number } {
  if (themes.length < THEME_TAGS) return { shown: [], hiddenCount: 0 }
  const shown = themes.slice(0, THEME_TAGS)
  return { shown, hiddenCount: themes.length - shown.length }
}

// Choix reçu par l'adresse de la fiche : null si un thème n'a pas d'images ou si le nombre est impossible.
export function checkedZoomSelection(all: readonly ZoomTheme[], themes: readonly string[], count: number): ZoomSelection | null {
  if (themes.some((theme) => !all.some((known) => known.theme === theme))) return null
  const selection = zoomSelection(all, { themes, count })
  return selection.count === count ? selection : null
}
