import type { Rect } from '@shared/coachMarkLayout';
import { useCallback, useState } from 'react';
import type { LayoutChangeEvent, View } from 'react-native';

import type { MeasureTarget } from '@/components/ui/measureTarget';

interface Measured {
  // Dans le repère de la couche du tutoriel.
  rect: Rect;
  // Bas de l'élément dans la vue qui le décale (frameProps) : ne change pas quand on la décale.
  bottomInFrame: number;
}

// Vues à mesurer, gardées hors du rendu : leurs références ne servent qu'aux mesures.
function createViews<Key extends string>(keys: readonly Key[]) {
  let root: View | null = null;
  let frame: View | null = null;
  const targets = new Map<Key, View | null>();
  return {
    rootRef: (view: View | null) => {
      root = view;
    },
    frameRef: (view: View | null) => {
      frame = view;
    },
    targetRefs: Object.fromEntries(keys.map((key) => [key, (view: View | null) => void targets.set(key, view)])) as Record<Key, (view: View | null) => void>,
    measure: (onMeasured: (key: Key, measured: Measured) => void) => {
      root?.measureInWindow((rootX, rootY) => {
        for (const key of keys) {
          targets.get(key)?.measureInWindow((x, y, width, height) => {
            if (width <= 0 || height <= 0) return;
            const save = (frameY: number) => onMeasured(key, { rect: { x: x - rootX, y: y - rootY, width, height }, bottomInFrame: y + height - frameY });
            if (frame) frame.measureInWindow((_frameX, frameY) => save(frameY));
            else save(rootY);
          });
        }
      });
    },
  };
}

// Éléments réels à mettre en avant, mesurés à l'écran : rien n'est écrit en dur, leur position suit la taille du
// téléphone et de sa police. rootProps : la couche du tutoriel (repère du trou) ; targetProps : un jeu de props par
// élément ; frameProps (facultatif) : la vue qui décale l'écran répliqué, quand l'élément serait trop bas pour la bulle.
export function useSpotlightTargets<Key extends string>(keys: readonly Key[]) {
  const [views] = useState(() => createViews(keys));
  const [measured, setMeasured] = useState<Partial<Record<Key, Measured>>>({});
  const [rootHeight, setRootHeight] = useState(0);

  const measure = useCallback(() => {
    views.measure((key, value) => setMeasured((current) => ({ ...current, [key]: value })));
  }, [views]);
  const onRootLayout = useCallback(
    (event: LayoutChangeEvent) => {
      setRootHeight(event.nativeEvent.layout.height);
      measure();
    },
    [measure],
  );

  return {
    measured,
    rootHeight,
    measure,
    rootProps: { ref: views.rootRef, onLayout: onRootLayout },
    targetProps: Object.fromEntries(keys.map((key) => [key, { ref: views.targetRefs[key], onLayout: measure }])) as Record<Key, MeasureTarget>,
    frameProps: { ref: views.frameRef, onLayout: measure },
  };
}

const MAIN_KEYS = ['main'] as const;

// Un seul élément à mettre en avant.
export function useSpotlightTarget() {
  const { measured, targetProps, ...rest } = useSpotlightTargets(MAIN_KEYS);
  return { ...rest, rect: measured.main?.rect ?? null, bottomInFrame: measured.main?.bottomInFrame ?? 0, targetProps: targetProps.main };
}

// Ce dont a besoin une étape pour placer son trou.
export interface SpotlightTarget {
  rect: Rect | null;
  rootHeight: number;
  rootProps: { ref: (view: View | null) => void; onLayout: (event: LayoutChangeEvent) => void };
}
