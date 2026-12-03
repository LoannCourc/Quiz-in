import { useState, type ReactNode } from 'react';
import { Image } from 'react-native';

import { ICON_ASSETS, type IconSet } from './iconAssets';

interface IllustratedIconProps {
  set: IconSet;
  id: string;
  // Côté de l'icône, en points.
  size: number;
  // Dessin actuel, affiché si l'illustration manque ou ne se charge pas : jamais de trou à l'écran.
  fallback: ReactNode;
}

// Illustration en couleurs fixes (assets/icons/<ensemble>/<id>.png, table générée par scripts/iconAssets.mjs),
// jamais teintée. Metro choisit le fichier @1x, @2x ou @3x d'après la densité de l'écran.
export function IllustratedIcon({ set, id, size, fallback }: IllustratedIconProps) {
  const [hasFailed, setHasFailed] = useState(false);
  const source = illustrationOf(set, id);
  if (!source || hasFailed) return <>{fallback}</>;
  return (
    <Image
      source={source}
      style={{ width: size, height: size }}
      resizeMode="contain"
      onError={() => setHasFailed(true)}
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    />
  );
}

function illustrationOf(set: IconSet, id: string) {
  const table = ICON_ASSETS[set];
  return Object.prototype.hasOwnProperty.call(table, id) ? table[id] : undefined;
}
