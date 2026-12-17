// Images de test du jeu d'image dézoomée (spec 23), partagées par les tests unitaires et les tests des règles.
import type { Question, ZoomImage } from '../../shared/types'
import { makeQuestion } from './engineFixtures'

const credit = { title: 'Titre', author: 'Auteur', license: 'CC0-1.0', licenseUrl: 'https://a.fr/l', sourceName: 'Musée', sourceUrl: 'https://a.fr/s' }

// Fichiers nommés par une empreinte, comme les vrais : jamais par la réponse.
export function zoomImage(index: number): ZoomImage {
  const file = (letter: string) => `https://images.test/${String(index).padStart(12, letter)}.webp`
  return { full: file('a'), detail: file('b'), focusX: 0.3, focusY: 0.4, detailArea: { x: 0.1, y: 0.2, width: 0.4, height: 0.4 }, zoom: 6, credit }
}

// Bonne réponse : B (1). Dix images et deux de réserve.
export const ZOOM_QUESTIONS: (Question & { image: ZoomImage })[] = Array.from({ length: 12 }, (_, index) => ({ ...makeQuestion(index), image: zoomImage(index) }))
