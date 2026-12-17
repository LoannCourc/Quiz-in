import { TV_SESSION_FIELDS } from '@shared/publicFields'
import type { TvImage } from '@shared/types'
import { parseTvImages } from '@shared/zoomGame'
import { ref } from 'firebase/database'
import { useEffect, useState } from 'react'

import { getFirebase } from '../lib/firebase'
import { watchValue } from '../lib/subscriptions'

// Blur : images à préparer (sessions/{code}/tvImages : celle en cours et la suivante), écrites par l'hôte et
// lisibles par la TV présente seulement. Écoutées une fois la présence écrite (isActive), du salon à la fin ;
// null : pas encore lues, ou refusées.
const FIELD: (typeof TV_SESSION_FIELDS)[number] = 'tvImages'

export function useTvImages(roomCode: string, isActive: boolean): Record<number, TvImage> | null {
  const [state, setState] = useState<{ roomCode: string; images: Record<number, TvImage> | null } | null>(null)

  useEffect(() => {
    if (!isActive) return
    const { db } = getFirebase()
    return watchValue(
      ref(db, `sessions/${roomCode}/${FIELD}`),
      (snapshot) => setState({ roomCode, images: parseTvImages(snapshot.val()) }),
      (error) => {
        console.warn('[blur] Images refusées', error)
        setState({ roomCode, images: null })
      },
    )
  }, [roomCode, isActive])

  // Présence perdue un instant (réseau coupé) : les images déjà reçues restent, sinon celle affichée disparaîtrait.
  return state?.roomCode === roomCode ? state.images : null
}
