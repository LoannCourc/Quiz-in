import type { Rect } from '@shared/coachMarkLayout';
import { useCallback, useState } from 'react';
import type { LayoutChangeEvent, View } from 'react-native';

interface Measured {
  // Dans le repère de la couche du tutoriel.
  rect: Rect;
  // Bas de l'élément dans la vue qui le décale (frameProps) : ne change pas quand on la décale.
  bottomInFrame: number;
}

// Vues à mesurer, gardées hors du rendu : leurs références ne servent qu'aux mesures.
function createViews() {
  const views: { root: View | null; target: View | null; frame: View | null } = { root: null, target: null, frame: null };
  return {
    rootRef: (view: View | null) => {
      views.root = view;
    },
    targetRef: (view: View | null) => {
      views.target = view;
    },
    frameRef: (view: View | null) => {
      views.frame = view;
    },
    measure: (onMeasured: (measured: Measured) => void) => {
      views.root?.measureInWindow((rootX, rootY) => {
        views.target?.measureInWindow((x, y, width, height) => {
          if (width <= 0 || height <= 0) return;
          const save = (frameY: number) => onMeasured({ rect: { x: x - rootX, y: y - rootY, width, height }, bottomInFrame: y + height - frameY });
          if (views.frame) views.frame.measureInWindow((_frameX, frameY) => save(frameY));
          else save(rootY);
        });
      });
    },
  };
}

// Élément réel à mettre en avant, mesuré à l'écran : rien n'est écrit en dur, la position suit la taille du téléphone
// et de sa police. rootProps : la couche du tutoriel (repère du trou) ; targetProps : l'élément ; frameProps
// (facultatif) : la vue qui décale l'écran répliqué, quand l'élément serait trop bas pour la bulle.
export function useSpotlightTarget() {
  const [views] = useState(createViews);
  const [measured, setMeasured] = useState<Measured | null>(null);
  const [rootHeight, setRootHeight] = useState(0);

  const measure = useCallback(() => views.measure(setMeasured), [views]);
  const onRootLayout = useCallback(
    (event: LayoutChangeEvent) => {
      setRootHeight(event.nativeEvent.layout.height);
      measure();
    },
    [measure],
  );

  return {
    rect: measured?.rect ?? null,
    bottomInFrame: measured?.bottomInFrame ?? 0,
    rootHeight,
    measure,
    rootProps: { ref: views.rootRef, onLayout: onRootLayout },
    targetProps: { ref: views.targetRef, onLayout: measure },
    frameProps: { ref: views.frameRef, onLayout: measure },
  };
}

export type SpotlightTarget = ReturnType<typeof useSpotlightTarget>;
