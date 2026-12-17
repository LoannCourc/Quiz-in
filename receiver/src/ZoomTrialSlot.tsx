import { lazy, Suspense } from 'react'

// Partie d'essai de Blur : en développement, ou dans un build fait avec VITE_BLUR_ESSAI=1 (canal d'essai). Dans un
// build normal, cette condition vaut false et Vite retire le code de l'essai.
const ZoomTrial =
  import.meta.env.DEV || import.meta.env.VITE_BLUR_ESSAI === '1' ? lazy(() => import('./demo/ZoomTrial').then((module) => ({ default: module.ZoomTrial }))) : null

export const ZoomTrialSlot =
  ZoomTrial &&
  function ZoomTrialSlot({ search }: { search: string }) {
    return (
      <Suspense fallback={null}>
        <ZoomTrial search={search} />
      </Suspense>
    )
  }
