import type { Rect } from '@shared/coachMarkLayout';
import { useCallback, useRef, useState } from 'react';
import type { View } from 'react-native';

// Élément réel à mettre en avant, mesuré à l'écran : rien n'est écrit en dur, la position suit la taille du téléphone
// et de sa police. rootProps : la couche du tutoriel (repère du trou) ; targetProps : l'élément.
export function useSpotlightTarget() {
  const rootRef = useRef<View>(null);
  const targetRef = useRef<View>(null);
  const [rect, setRect] = useState<Rect | null>(null);

  const measure = useCallback(() => {
    rootRef.current?.measureInWindow((rootX, rootY) => {
      targetRef.current?.measureInWindow((x, y, width, height) => {
        if (width > 0 && height > 0) setRect({ x: x - rootX, y: y - rootY, width, height });
      });
    });
  }, []);

  return { rect, measure, rootProps: { ref: rootRef, onLayout: measure }, targetProps: { ref: targetRef, onLayout: measure } };
}

export type SpotlightTargetProps = ReturnType<typeof useSpotlightTarget>['targetProps'];
