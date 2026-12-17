import type { TvImage } from '@shared/types'
import { useEffect, useMemo, useState } from 'react'

import { brokenImage, readImageProblem, type TrialQuestion } from './zoomTrialImages'

// Retard de l'image de la démo (&img=late).
const DEMO_LATE_MS = 4_000

// Image donnée à la TV par la démo, comme le ferait l'hôte : tout de suite, en retard, illisible, ou jamais.
export function useDemoZoomImages(index: number, question: TrialQuestion | null, problemParam: string | null): Record<number, TvImage> | null {
  const problem = readImageProblem(problemParam)
  const [isLateOver, setIsLateOver] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setIsLateOver(true), DEMO_LATE_MS)
    return () => clearTimeout(timer)
  }, [])
  const image = question?.image
  const isHidden = problem === 'missing' || (problem === 'late' && !isLateOver)
  return useMemo(() => (!image || isHidden ? null : { [index]: problem === 'broken' ? brokenImage(image) : image }), [image, isHidden, index, problem])
}
