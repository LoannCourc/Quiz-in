import AsyncStorage from '@react-native-async-storage/async-storage';
import { EXISTING_USER_STORAGE_KEYS, ONBOARDING_STORAGE_KEY, ONBOARDING_VERSION, onboardingDecision } from '@shared/onboarding';

// Tutoriel d'accueil (spec 22) : indicateur gardé sur ce téléphone, jamais dans Firebase. Rien ne doit bloquer
// l'accès à l'app : lecture impossible, pas de tutoriel ; écriture impossible, vu pour cette session seulement.
export type OnboardingStatus = 'unknown' | 'show' | 'done';

let status: OnboardingStatus = 'unknown';
let isResolving = false;
let listeners: (() => void)[] = [];

function setStatus(next: OnboardingStatus) {
  status = next;
  listeners.forEach((listener) => listener());
}

export const getOnboardingStatus = (): OnboardingStatus => status;

export function subscribeOnboarding(listener: () => void): () => void {
  listeners = [...listeners, listener];
  return () => {
    listeners = listeners.filter((other) => other !== listener);
  };
}

// Lu une seule fois par lancement de l'app, depuis l'accueil.
export async function resolveOnboarding(): Promise<void> {
  if (status !== 'unknown' || isResolving) return;
  isResolving = true;
  try {
    const [[, rawVersion], ...others] = await AsyncStorage.multiGet([ONBOARDING_STORAGE_KEY, ...EXISTING_USER_STORAGE_KEYS]);
    const decision = onboardingDecision(rawVersion, others.some(([, value]) => value !== null));
    if (decision.versionToSave !== null) await AsyncStorage.setItem(ONBOARDING_STORAGE_KEY, String(decision.versionToSave)).catch(() => undefined);
    setStatus(decision.shouldShow ? 'show' : 'done');
  } catch {
    setStatus('done');
  } finally {
    isResolving = false;
  }
}

// « C'est parti ! » ou « Passer ». Pas appelé quand le tutoriel est revu depuis « À propos » : l'indicateur ne change pas.
export async function completeOnboarding(): Promise<void> {
  setStatus('done');
  try {
    await AsyncStorage.setItem(ONBOARDING_STORAGE_KEY, String(ONBOARDING_VERSION));
  } catch {
    // Non gardé : le tutoriel reviendra au prochain lancement.
  }
}
