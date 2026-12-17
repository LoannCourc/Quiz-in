import { useEffect, useLayoutEffect, useRef, useState } from 'react'

import { estimateServerNow, useServerTimeOffset } from '../lib/serverTime'
import { useZoomImage } from '../lib/zoom/imageStates'
import { mountTwoImages } from '../lib/zoom/playback'
import { strings } from '../strings'
import './ZoomFrame.css'
import './ZoomImage.css'

// Adresse de l'image jamais reçue (droits refusés, par exemple) : délai avant de la dire indisponible.
const MISSING_MS = 8_000

interface ZoomImageProps {
  // Numéro de la question : sa clé dans les images préparées.
  index: number
  phaseStartedAt: number
  phaseEndsAt: number
  // Révélation : image entière, immobile.
  isWhole: boolean
}

// Cadre de l'image de Blur. Elle recule d'après l'heure du serveur : une TV rechargée, ou une image arrivée en
// retard, reprend au niveau de zoom du moment. Posée hors de React : aucun rendu pendant le recul.
export function ZoomImage({ index, phaseStartedAt, phaseEndsAt, isWhole }: ZoomImageProps) {
  const frameRef = useRef<HTMLDivElement>(null)
  const offsetMs = useServerTimeOffset()
  const state = useZoomImage(index)
  const isMissing = useIsMissing(state === undefined)
  const files = state?.files ?? null
  const image = state?.image
  // Révélation : les heures de sa phase n'ont rien à voir avec le recul ; l'image est à la fin du sien.
  const durationMs = isWhole ? 1 : Math.max(1, phaseEndsAt - phaseStartedAt)
  const startedAt = isWhole ? null : phaseStartedAt

  useLayoutEffect(() => {
    const frame = frameRef.current
    if (!frame || !files || !image) return
    let stop = () => {}
    const mount = () => {
      stop()
      const stopPlayback = mountTwoImages(frame, files, {
        scene: {
          imageWidth: files.main.naturalWidth,
          imageHeight: files.main.naturalHeight,
          frameWidth: frame.clientWidth,
          frameHeight: frame.clientHeight,
          focus: { x: image.focusX, y: image.focusY },
          factor: image.zoom,
        },
        detail: image.detailArea,
        durationMs,
        elapsedMs: startedAt === null ? durationMs : Math.max(0, estimateServerNow(offsetMs) - startedAt),
        isFrozen: startedAt === null,
        holdMs: 0,
      })
      stop = () => {
        stopPlayback()
        frame.replaceChildren()
      }
    }
    mount()
    window.addEventListener('resize', mount)
    return () => {
      window.removeEventListener('resize', mount)
      stop()
    }
  }, [files, image, startedAt, durationMs, offsetMs])

  const isUnavailable = state?.status === 'failed' || isMissing
  return (
    <div className="zoom-image">
      <div className="zoom-frame" ref={frameRef} />
      {!files && (
        <p className="zoom-image-message" role="status">
          <span>{isUnavailable ? strings.zoom.unavailable : strings.zoom.loading}</span>
          {isUnavailable && !isWhole && <span className="zoom-image-hint">{strings.zoom.unavailableHint}</span>}
        </p>
      )}
    </div>
  )
}

function useIsMissing(isWaiting: boolean): boolean {
  const [isMissing, setIsMissing] = useState(false)
  useEffect(() => {
    if (!isWaiting) return
    const timer = setTimeout(() => setIsMissing(true), MISSING_MS)
    return () => {
      clearTimeout(timer)
      setIsMissing(false)
    }
  }, [isWaiting])
  return isWaiting && isMissing
}
