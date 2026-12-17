import { ZOOM_ENABLED_PATH } from '@shared/constants';
import { blindTestSwitch } from '@shared/quizCatalog';
import { useEffect } from 'react';

import { useLiveValue } from './useLiveValue';

// Dernière valeur confirmée, pour toute l'app (comme useBlindTestEnabled).
let lastKnown: boolean | null = null;

// Dernier état connu sans rien lire (tutoriel d'accueil, qui n'accède jamais à la base) ; null : jamais lu.
export function lastKnownZoomEnabled(): boolean | null {
  return lastKnown;
}

// Interrupteur à distance de Blur (config/zoomEnabled), modifiable dans la console Firebase seulement. Ouvert
// seulement s'il vaut true ; lecture en cours ou impossible : le dernier état connu, null si aucun.
export function useZoomEnabled(): boolean | null {
  const value = useLiveValue<unknown>(ZOOM_ENABLED_PATH, true);
  const enabled = blindTestSwitch(value, lastKnown);
  useEffect(() => {
    if (value.kind === 'ready') lastKnown = enabled;
  }, [value.kind, enabled]);
  return enabled;
}
