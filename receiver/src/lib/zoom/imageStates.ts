import { createContext, useContext } from 'react'

import type { ZoomImageState, ZoomImageStates } from './imageLoader'

// Images de Blur préparées ou en cours de préparation, par numéro de question (components/ZoomImagesProvider).
export const ZoomImagesContext = createContext<ZoomImageStates>({})

export function useZoomImage(index: number): ZoomImageState | undefined {
  return useContext(ZoomImagesContext)[index]
}
