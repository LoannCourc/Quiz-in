import { HOME_COMPACT_BELOW_HEIGHT, homeBlockGap, homeTileDensity, type HomeTileDensity } from '@shared/homeLayout';
import { useState } from 'react';
import { useWindowDimensions } from 'react-native';

import { useKeyboardInset } from '@/hooks/useKeyboardInset';

// Accueil sans défilement (aussi avec « Reprendre la partie » ou le choix du prochain jeu, à la place du titre) :
// les lignes prennent la hauteur restante, mesurée ; densité d'après cette hauteur et la police du système,
// jusqu'aux lignes minimales (shared/homeLayout.ts). Les liens du bas restent toujours visibles.
// Clavier ouvert sur un autre écran (/join, l'accueil reste monté dessous) : la place du clavier est retirée de
// l'accueil aussi ; ces mesures-là sont ignorées (avant : l'accueil passait en défilement, tuiles agrandies, et y
// restait au retour).
export function useHomeFit() {
  const { height, fontScale } = useWindowDimensions();
  const isKeyboardOpen = useKeyboardInset() > 0;
  const sizeKey = `${height}|${fontScale}`;
  const [measured, setMeasured] = useState<{ sizeKey: string; density: HomeTileDensity } | null>(null);
  const density = measured?.sizeKey === sizeKey ? measured.density : 'normal';
  return {
    density,
    gap: homeBlockGap(height),
    isCompact: height < HOME_COMPACT_BELOW_HEIGHT,
    onGridHeight: (gridHeight: number) => {
      const fitted = homeTileDensity(gridHeight, fontScale);
      if (fitted !== null && !isKeyboardOpen) setMeasured({ sizeKey, density: fitted });
    },
  };
}
