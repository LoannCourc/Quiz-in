import { usePathname } from 'expo-router';
import { useSyncExternalStore } from 'react';

import { canOpenNetworkSettings, getIsOnline, openNetworkSettings, retryConnection, subscribeConnectivity } from '@/lib/connectivity';
import { getOnboardingStatus, subscribeOnboarding } from '@/lib/onboardingStore';

import { ConnectionLostBanner } from './ConnectionLostBanner';
import { ConnectionRequiredPanel } from './ConnectionRequiredPanel';

// Tutoriel d'accueil (spec 22) : aucun appel réseau, et il se suit hors ligne. Surveillance éteinte pendant le tutoriel
// et tant qu'on ne sait pas s'il faut l'afficher à la place de l'accueil.
export function ConnectionGate() {
  const pathname = usePathname();
  const onboarding = useSyncExternalStore(subscribeOnboarding, getOnboardingStatus, getOnboardingStatus);
  if (pathname === '/onboarding' || (pathname === '/' && onboarding !== 'done')) return null;
  return <ConnectionWatch isInGame={isGameRoute(pathname)} />;
}

// Écran d'une partie : salon et partie de l'hôte (/host/CODE), écrans du joueur (/join/CODE). Pas la saisie du code (/join).
const GAME_ROUTE = /^\/(host|join)\/[^/]+$/;
const isGameRoute = (pathname: string): boolean => GAME_ROUTE.test(pathname);

// Monté à la racine de l'app et du site des joueurs, disparaît seul au retour du réseau. Hors partie : panneau plein écran ;
// pendant une partie : simple bandeau, qui ne bloque jamais les boutons.
function ConnectionWatch({ isInGame }: { isInGame: boolean }) {
  const isOnline = useSyncExternalStore(subscribeConnectivity, getIsOnline, getIsOnline);
  if (isOnline) return null;
  if (isInGame) return <ConnectionLostBanner />;
  return <ConnectionRequiredPanel onRetry={retryConnection} onOpenSettings={canOpenNetworkSettings ? () => void openNetworkSettings() : undefined} />;
}
