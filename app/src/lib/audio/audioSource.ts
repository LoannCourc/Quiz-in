import { resolveTrackAudio, type AudioSourceSetting, type ResolvedAudio } from '@shared/audioResolution';
import type { AudioSourceId, MusicTrack } from '@shared/types';

import { deezerSource } from './deezerSource';
import { storedSource } from './storedSource';

// Source audio interchangeable du blind test : seule l'app de l'hôte l'interroge, puis publie
// l'adresse obtenue dans la session (la TV ne connaît que cette adresse). Changer de source =
// écrire un nouvel AudioSource et l'ajouter à AUDIO_SOURCE_IMPLEMENTATIONS. Réglage à distance
// config/audioSource : « stored » prend d'abord l'adresse gardée avec le morceau (storedSource).

export type { ResolvedAudio };

export interface AudioSource {
  resolve(track: MusicTrack): Promise<ResolvedAudio>;
}

// Morceau introuvable, retiré ou sans extrait, ou source injoignable.
export class AudioUnavailableError extends Error {}

const AUDIO_SOURCE_IMPLEMENTATIONS: Record<AudioSourceId, AudioSource> = {
  deezer: deezerSource,
};

export function resolveAudio(track: MusicTrack, setting: AudioSourceSetting): Promise<ResolvedAudio> {
  return resolveTrackAudio(track, setting, {
    catalog: (music) => AUDIO_SOURCE_IMPLEMENTATIONS[music.source].resolve(music),
    stored: (music) => storedSource.resolve(music),
    onStoredFailure: (music, error) => console.warn('[audio] Adresse gardée en échec, repli sur la source', music.id, error),
  });
}
