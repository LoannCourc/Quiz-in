import { router } from 'expo-router';
import { useEffect } from 'react';
import { BackHandler, Platform } from 'react-native';

import { BigButton } from '@/components/ui/BigButton';
import { strings } from '@/constants/strings';

// Retour à l'accueil depuis un écran de fin (partie terminée, supprimée, joueur retiré) : tous les écrans au-dessus
// de l'accueil sont retirés de la pile, le retour système ne ramène donc jamais à la partie. Les écoutes Firebase de
// la partie s'arrêtent avec l'écran qui les a ouvertes ; rien n'est supprimé dans la base.
function backToMenu(): void {
  router.dismissTo('/');
}

// Bouton « Retour au menu » du joueur, dans l'appli seulement (sur le site des joueurs, l'onglet se ferme). Tant
// qu'il est affiché, le bouton retour d'Android fait la même chose.
export function BackToMenuButton() {
  const isApp = Platform.OS !== 'web';
  useEffect(() => {
    if (!isApp) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      backToMenu();
      return true;
    });
    return () => subscription.remove();
  }, [isApp]);

  if (!isApp) return null;
  return <BigButton label={strings.game.quit.backToMenu} onPress={backToMenu} />;
}
