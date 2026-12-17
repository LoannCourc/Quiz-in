import type { ChoiceOptions, Question, TvImage, ZoomImage } from '@shared/types'
import { useEffect, useState } from 'react'

// Images d'essai de Blur (receiver/blur-essai/, fabriquées par npm run images:essai dans content/) : servies par la TV
// elle-même, donc sans hébergeur. Jamais dans un build normal.
const FOLDER = '/blur-essai'

export type TrialQuestion = Question & { image: ZoomImage }

export function useTrialQuestions(isActive: boolean): readonly TrialQuestion[] | null {
  const [questions, setQuestions] = useState<readonly TrialQuestion[] | null>(null)
  useEffect(() => {
    if (!isActive) return
    fetch(`${FOLDER}/questions.json`)
      .then((response) => response.json() as Promise<TrialQuestion[]>)
      .then((list) => setQuestions(list.map((question) => ({ ...question, image: { ...question.image, full: `${FOLDER}/images/${question.image.full}`, detail: `${FOLDER}/images/${question.image.detail}` } }))))
      .catch((error: unknown) => console.warn('[blur] Images d’essai absentes : npm run images:essai dans content/', error))
  }, [isActive])
  return questions
}

// &image=4 : image n° 4 ; &options=A|B|C|D : propositions de mise en page.
export function demoZoomQuestion(questions: readonly TrialQuestion[] | null, params: URLSearchParams): TrialQuestion | null {
  if (!questions || questions.length === 0) return null
  const question = questions[Math.max(0, (Number(params.get('image')) || 1) - 1) % questions.length]
  const options = params.get('options')?.split('|')
  return options?.length === 4 ? { ...question, options: options as unknown as ChoiceOptions } : question
}

export type ImageProblem = 'late' | 'missing' | 'broken' | null

export function readImageProblem(value: string | null): ImageProblem {
  return value === 'late' || value === 'missing' || value === 'broken' ? value : null
}

// Image illisible : une adresse qui n'existe pas.
export function brokenImage(image: TvImage): TvImage {
  return { ...image, full: `${FOLDER}/images/0000.webp`, detail: `${FOLDER}/images/0000.webp` }
}
