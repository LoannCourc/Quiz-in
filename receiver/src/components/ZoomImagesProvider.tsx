import type { TvImage } from '@shared/types'
import { useEffect, useRef, useState, type ReactNode } from 'react'

import { ZoomImageLoader, type ZoomImageStates } from '../lib/zoom/imageLoader'
import { ZoomImagesContext } from '../lib/zoom/imageStates'

const NO_IMAGES = {}

// Blur : prépare les images reçues, du salon à la fin de la partie (monté au-dessus des écrans : une pause ou un
// classement n'interrompt rien). null : aucune image (autre jeu, ou liste pas encore lue).
export function ZoomImagesProvider({ images, children }: { images: Readonly<Record<number, TvImage>> | null; children: ReactNode }) {
  const [states, setStates] = useState<ZoomImageStates>(NO_IMAGES)
  const loaderRef = useRef<ZoomImageLoader | null>(null)

  useEffect(() => {
    const loader = new ZoomImageLoader(setStates)
    loaderRef.current = loader
    return () => loader.stop()
  }, [])

  useEffect(() => {
    loaderRef.current?.sync(images ?? NO_IMAGES)
  }, [images])

  return <ZoomImagesContext value={states}>{children}</ZoomImagesContext>
}
