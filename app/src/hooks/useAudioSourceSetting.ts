import { audioSourceSetting, type AudioSourceSetting } from '@shared/audioResolution';
import { AUDIO_SOURCE_SETTING_PATH } from '@shared/constants';
import { useEffect } from 'react';

import { useLiveValue } from './useLiveValue';

// Dernier réglage confirmé, pour toute l'app : un écran monté pendant une coupure ou une relecture le reprend.
let lastKnown: AudioSourceSetting | null = null;

// Réglage à distance de la façon d'obtenir les extraits (config/audioSource, console Firebase seulement) :
// « stored » ou « deezer » (absent ou autre valeur). null tant que la première lecture n'a pas répondu ; lecture
// impossible sans réglage connu : « deezer ». Relu au retour du réseau.
export function useAudioSourceSetting(): AudioSourceSetting | null {
  const value = useLiveValue<unknown>(AUDIO_SOURCE_SETTING_PATH, true);
  const read = value.kind === 'ready' ? { kind: 'ready' as const, value: value.value } : { kind: value.kind };
  const setting = audioSourceSetting(read, lastKnown);
  useEffect(() => {
    if (value.kind === 'ready') lastKnown = setting;
  }, [value.kind, setting]);
  return setting;
}
