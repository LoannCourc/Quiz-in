import { usePathname } from 'expo-router';
import { useSyncExternalStore } from 'react';

import { canOpenNetworkSettings, getIsOnline, openNetworkSettings, retryConnection, subscribeConnectivity } from '@/lib/connectivity';
import { getOnboardingStatus, subscribeOnboarding } from '@/lib/onboardingStore';

import { ConnectionRequiredPanel } from './ConnectionRequiredPanel';

// Tutoriel d'accueil (spec 22) : aucun appel réseau, et il se suit hors ligne. Surveillance éteinte pendant le tutoriel
// et tant qu'on ne sait pas s'il faut l'afficher à la place de l'accueil.
export function ConnectionGate() {
  const pathname = usePathname();
  const onboarding = useSyncExternalStore(subscribeOnboarding, getOnboardingStatus, getOnboardingStatus);
  if (pathname === '/onboarding' || (pathname === '/' && onboarding !== 'done')) return null;
  return <ConnectionWatch />;
}

// Monté à la racine de l'app et du site des joueurs : le panneau bloque tout tant que le réseau manque, et disparaît seul.
function ConnectionWatch() {
  const isOnline = useSyncExternalStore(subscribeConnectivity, getIsOnline, getIsOnline);
  if (isOnline) return null;
  return <ConnectionRequiredPanel onRetry={retryConnection} onOpenSettings={canOpenNetworkSettings ? () => void openNetworkSettings() : undefined} />;
}
