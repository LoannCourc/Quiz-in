import { HOLE_CHECK_TOLERANCE, rectGap, sameRects, type Rect } from '@shared/coachMarkLayout';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useWindowDimensions, type LayoutChangeEvent, type View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { MeasureTarget } from '@/components/ui/measureTarget';
import { useKeyboardInset } from '@/hooks/useKeyboardInset';

interface Measured {
  // Dans le repère de la couche du tutoriel.
  rect: Rect;
  // Bas de l'élément dans la vue qui le décale (frameProps) : ne change pas quand on la décale.
  bottomInFrame: number;
}

type Sample<Key extends string> = Partial<Record<Key, Measured>>;

// Une image (requestAnimationFrame) au plus par mesure ; au-delà, la dernière mesure est gardée.
const SETTLE_MAX_FRAMES = 60;
// Surveillance : ce qui déplace l'élément sans rien signaler (marge de la barre d'état ajoutée après coup, voir plus bas).
const WATCH_INTERVAL_MS = 250;
// Contrôle de développement : trou comparé à l'élément réel, une fois l'étape affichée.
const CHECK_DELAY_MS = 1000;

const rectsOf = <Key extends string>(sample: Sample<Key>) =>
  Object.fromEntries(Object.entries(sample).map(([key, value]) => [key, (value as Measured).rect])) as Partial<Record<Key, Rect>>;

// Vues à mesurer, gardées hors du rendu : leurs références ne servent qu'aux mesures.
function createViews<Key extends string>(keys: readonly Key[]) {
  let root: View | null = null;
  let frame: View | null = null;
  const targets = new Map<Key, View | null>();
  // Toutes les vues mesurées une fois ; un élément absent ou de taille nulle manque à la mesure.
  function sample(onSampled: (sample: Sample<Key>) => void) {
    if (!root) return onSampled({});
    root.measureInWindow((rootX, rootY) => {
      const result: Sample<Key> = {};
      let pending = keys.length;
      const done = () => {
        pending -= 1;
        if (pending === 0) onSampled(result);
      };
      for (const key of keys) {
        const target = targets.get(key);
        if (!target) {
          done();
          continue;
        }
        target.measureInWindow((x, y, width, height) => {
          if (width <= 0 || height <= 0) return done();
          const save = (frameY: number) => {
            result[key] = { rect: { x: x - rootX, y: y - rootY, width, height }, bottomInFrame: y + height - frameY };
            done();
          };
          if (frame) frame.measureInWindow((_frameX, frameY) => save(frameY));
          else save(rootY);
        });
      }
    });
  }
  return {
    rootRef: (view: View | null) => {
      root = view;
    },
    frameRef: (view: View | null) => {
      frame = view;
    },
    targetRefs: Object.fromEntries(keys.map((key) => [key, (view: View | null) => void targets.set(key, view)])) as Record<Key, (view: View | null) => void>,
    sample,
  };
}

// Mesure qui attend que la mise en page soit posée : on mesure à chaque image jusqu'à trouver le même rectangle sur
// deux images de suite, puis on le publie. Une nouvelle demande annule celle en cours.
function createSettler<Key extends string>(keys: readonly Key[], views: ReturnType<typeof createViews<Key>>, publish: (sample: Sample<Key>) => void) {
  let run = 0;
  let published: Sample<Key> | null = null;
  function settle() {
    const current = ++run;
    let previous: Sample<Key> | null = null;
    let frames = 0;
    const step = () => {
      if (current !== run) return;
      views.sample((next) => {
        if (current !== run) return;
        frames += 1;
        const isStable = previous !== null && sameRects(rectsOf(previous), rectsOf(next), keys);
        if (isStable || frames >= SETTLE_MAX_FRAMES) {
          if (!isStable && __DEV__) console.warn('[tutoriel] mesure jamais stable, dernière gardée');
          if (!published || !sameRects(rectsOf(published), rectsOf(next), keys)) {
            published = next;
            publish(next);
          }
          return;
        }
        previous = next;
        requestAnimationFrame(step);
      });
    };
    requestAnimationFrame(step);
  }
  // Mesure de surveillance : si l'élément a bougé depuis la publication, on remesure jusqu'à stabilité.
  function watch() {
    if (!published) return;
    const seen = run;
    views.sample((next) => {
      if (seen === run && published && !sameRects(rectsOf(published), rectsOf(next), keys)) settle();
    });
  }
  return { settle, watch, stop: () => void run++ };
}

// Éléments réels à mettre en avant, mesurés à l'écran : rien n'est écrit en dur, leur position suit la taille du
// téléphone et de sa police. rootProps : la couche du tutoriel (repère du trou) ; targetProps : un jeu de props par
// élément ; frameProps (facultatif) : la vue qui décale l'écran répliqué, quand l'élément serait trop bas pour la bulle.
//
// Rien n'est affiché avant une mesure stable. Pourquoi : sur Android, la marge du haut (barre d'état) des écrans
// (SafeAreaView natif de Screen) n'est appliquée qu'après la première mise en page ; tout l'écran descend alors de la
// hauteur de la barre d'état, sans que l'élément ni la couche ne reçoivent onLayout (leur taille et leur place dans
// leur parent ne changent pas). D'où aussi la surveillance, et la remesure à chaque changement de fenêtre, de police
// système, de clavier ou de marges.
export function useSpotlightTargets<Key extends string>(keys: readonly Key[]) {
  const [views] = useState(() => createViews(keys));
  const [measured, setMeasured] = useState<Sample<Key>>({});
  const [settler] = useState(() => createSettler(keys, views, setMeasured));
  const [rootHeight, setRootHeight] = useState(0);
  const { width, height, fontScale } = useWindowDimensions();
  const keyboardInset = useKeyboardInset();
  const insets = useSafeAreaInsets();

  const measure = useCallback(() => settler.settle(), [settler]);
  const onRootLayout = useCallback(
    (event: LayoutChangeEvent) => {
      setRootHeight(event.nativeEvent.layout.height);
      settler.settle();
    },
    [settler],
  );

  useEffect(() => {
    settler.settle();
  }, [settler, width, height, fontScale, keyboardInset, insets.top, insets.bottom, insets.left, insets.right]);

  useEffect(() => {
    const timer = setInterval(settler.watch, WATCH_INTERVAL_MS);
    return () => {
      clearInterval(timer);
      settler.stop();
    };
  }, [settler]);

  return {
    measured,
    rootHeight,
    measure,
    sample: views.sample,
    rootProps: { ref: views.rootRef, onLayout: onRootLayout },
    targetProps: Object.fromEntries(keys.map((key) => [key, { ref: views.targetRefs[key], onLayout: measure, collapsable: false }])) as Record<Key, MeasureTarget>,
    frameProps: { ref: views.frameRef, onLayout: measure, collapsable: false },
  };
}

const MAIN_KEYS = ['main'] as const;

// Un seul élément à mettre en avant.
export function useSpotlightTarget() {
  const { measured, targetProps, sample, ...rest } = useSpotlightTargets(MAIN_KEYS);
  const rect = measured.main?.rect ?? null;
  useHoleCheck(rect, (onRect) => sample((next) => onRect(next.main?.rect ?? null)));
  return { ...rest, rect, bottomInFrame: measured.main?.bottomInFrame ?? 0, targetProps: targetProps.main };
}

// Contrôle de développement : 1 s après l'apparition du trou, il est comparé à l'élément réel mesuré de nouveau. Plus
// de HOLE_CHECK_TOLERANCE points d'écart : erreur (écran rouge en développement). Ligne « [tutoriel] contrôle » dans la
// console dans tous les cas, lue par les essais sur Android (adb logcat -s ReactNativeJS).
export function useHoleCheck(shown: Rect | null, measureNow: (onRect: (rect: Rect | null) => void) => void) {
  const isShown = shown !== null;
  const check = useRef({ shown, measureNow });
  useEffect(() => {
    check.current = { shown, measureNow };
  });
  useEffect(() => {
    if (!__DEV__ || !isShown) return;
    const timer = setTimeout(() => {
      check.current.measureNow((actual) => {
        const hole = check.current.shown;
        if (!hole || !actual) return console.error('[tutoriel] contrôle : élément introuvable');
        const gap = rectGap(hole, actual);
        const line = `[tutoriel] contrôle : écart ${gap.toFixed(1)} dp (trou y=${hole.y.toFixed(1)}, élément y=${actual.y.toFixed(1)})`;
        if (gap > HOLE_CHECK_TOLERANCE) console.error(`${line} ÉCHEC`);
        else console.log(`${line} OK`);
      });
    }, CHECK_DELAY_MS);
    return () => clearTimeout(timer);
  }, [isShown, check]);
}

// Ce dont a besoin une étape pour placer son trou.
export interface SpotlightTarget {
  rect: Rect | null;
  rootHeight: number;
  rootProps: { ref: (view: View | null) => void; onLayout: (event: LayoutChangeEvent) => void };
  // Remesure (onLayout de la réplique de l'écran).
  measure: () => void;
}
