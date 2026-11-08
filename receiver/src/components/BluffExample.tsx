import { useLayoutEffect, useRef, useState } from 'react'

import { strings } from '../strings'
import './BluffExample.css'

// Au-delà de deux lignes en 28 px, le texte passe en 24 px (maquette A) ; il ne dépasse jamais deux lignes.
const MAX_LINES = 2

// Bluff, pendant l'écriture : bandeau « EXEMPLE » sous la consigne, avec une fausse réponse écrite dans la forme des
// vraies (maquette A). Jamais un des choix du vote. Le texte arrive déjà avec ses espaces insécables.
export function BluffExample({ example }: { example: string }) {
  const textRef = useRef<HTMLParagraphElement>(null)
  const [isSmall, setIsSmall] = useState(false)

  // Mesure avant l'affichage (pas de clignotement) : nombre de lignes en 28 px, d'après la hauteur d'une ligne.
  useLayoutEffect(() => {
    const text = textRef.current
    if (!text) return
    // Taille normale imposée le temps de la mesure (style en ligne, retiré aussitôt), quelle que soit la classe.
    const measure = () => {
      text.style.fontSize = 'var(--example-text-size)'
      const lineHeight = parseFloat(getComputedStyle(text).lineHeight)
      const lines = text.scrollHeight / lineHeight
      text.style.fontSize = ''
      setIsSmall(lines > MAX_LINES + 0.1)
    }
    measure()
    window.addEventListener('resize', measure)
    document.fonts?.addEventListener('loadingdone', measure)
    return () => {
      window.removeEventListener('resize', measure)
      document.fonts?.removeEventListener('loadingdone', measure)
    }
  }, [example])

  return (
    <div className="bluff-example">
      <span className="bluff-example-label">{strings.bluff.exampleLabel}</span>
      <p ref={textRef} className={`bluff-example-text${isSmall ? ' is-small' : ''}`}>
        {strings.bluff.example(example)}
      </p>
    </div>
  )
}
