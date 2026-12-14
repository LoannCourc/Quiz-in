import { storedPreviewResolver } from '@shared/audioResolution';

import type { AudioSource } from './audioSource';

// Adresse stable gardée avec le morceau (music.previewUrl, écrite par le contenu) : aucune API à appeler,
// seulement une requête HEAD pour vérifier que le fichier existe encore. Aucun fournisseur précis ici.
const resolveStored = storedPreviewResolver((url, init) => fetch(url, init));

export const storedSource: AudioSource = {
  resolve: resolveStored,
};
