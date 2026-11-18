import { useLocalSearchParams } from 'expo-router';

import { ConnectionLostBanner } from '@/components/connection/ConnectionLostBanner';
import { ConnectionRequiredPanel } from '@/components/connection/ConnectionRequiredPanel';
import { Screen } from '@/components/ui/Screen';
import { Logo } from '@/components/ui/Logo';

// /debug/connection : panneau « Connexion requise » sans couper le réseau. « Réessayer » échoue toujours, après 1 s.
// &nosettings=1 : sans le lien « Ouvrir les réglages » (site des joueurs). &banner=1 : bandeau affiché pendant une partie.
export default function ConnectionDemoScreen() {
  const { nosettings, banner } = useLocalSearchParams<{ nosettings?: string; banner?: string }>();
  return (
    <Screen>
      <Logo size="medium" />
      {banner === '1' ? (
        <ConnectionLostBanner />
      ) : (
        <ConnectionRequiredPanel
          onRetry={() => new Promise((resolve) => setTimeout(() => resolve(false), 1_000))}
          onOpenSettings={nosettings === '1' ? undefined : () => undefined}
        />
      )}
    </Screen>
  );
}
