import { DEFAULT_SESSION_SETTINGS } from '@shared/constants';
import { CONFIGURE_BEAT_DURATIONS_MS, isSheetOpenDuringBeat, nextConfigureBeat } from '@shared/onboarding';
import { withAnswerMode } from '@shared/quizCatalog';
import { DEFAULT_SOUND_SETTINGS } from '@shared/sound';
import type { Rect } from '@shared/coachMarkLayout';
import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, useWindowDimensions } from 'react-native';

import { GameSettingsPanel } from '@/components/host/catalog/GameSettingsSheet';
import { QuizDetails } from '@/components/host/catalog/QuizDetails';
import { USE_NATIVE_DRIVER } from '@/components/ui/motion';
import { AppColors, AppSizes } from '@/constants/appTheme';
import { strings } from '@/constants/strings';

import { ONBOARDING_SPOTLIGHT_QUIZ } from './catalogData';
import { SpotlightStep } from './SpotlightStep';
import { TAP_PRESS_AT_MS } from './TapHint';
import type { OnboardingStepProps } from './steps';
import { useHoleCheck, useSpotlightTargets } from './useSpotlightTarget';

const SHEET_SLIDE_MS = 350;
const SELECTION_FADE_MS = 200;
const SELECTION_FADE_FROM = 0.35;
// Le bouton « Terminé » s'enfonce quand le doigt l'appuie.
const DONE_PRESS_OFFSET = 4;
// Mesures gardées une fois stables : la feuille se mesure à sa place, invisible, avant de descendre.
const MEASURE_SETTLE_MS = 150;

const TARGET_KEYS = ['settingsCard', 'answerModes', 'done', 'choose'] as const;
type TargetKey = (typeof TARGET_KEYS)[number];

// Pour chaque temps : élément mis en avant, côté de la bulle, rayon du trou, doigt (distance au coin bas droit).
const BEATS: readonly {
  target: TargetKey;
  side: 'above' | 'below';
  radius: number;
  hand: (hole: Rect) => { insetX: number; insetY: number };
}[] = [
  { target: 'settingsCard', side: 'above', radius: AppSizes.radiusPill, hand: (hole) => ({ insetX: 40, insetY: hole.height / 2 }) },
  // Dans le coin vide de la tuile « Réponse libre », à droite du bloc : son texte reste lisible.
  { target: 'answerModes', side: 'below', radius: AppSizes.radiusCard, hand: (hole) => ({ insetX: 40, insetY: hole.height - 32 }) },
  { target: 'done', side: 'above', radius: AppSizes.radiusPill, hand: (hole) => ({ insetX: 34, insetY: hole.height / 2 }) },
  { target: 'choose', side: 'above', radius: AppSizes.radiusPill, hand: (hole) => ({ insetX: 34, insetY: hole.height / 2 }) },
];

const FREE_ANSWER_SETTINGS = withAnswerMode(DEFAULT_SESSION_SETTINGS, 'free');
const noop = () => undefined;

// Étape 3 : la vraie fiche et la vraie feuille des réglages, en quatre temps qui s'enchaînent en boucle (« Suivant »
// marche à tout moment). Tout est factice : les réglages n'existent que dans cet écran, rien n'est écrit nulle part.
// « Réduire les animations » : le premier temps seul, figé.
export function ConfigureQuizStep(props: OnboardingStepProps) {
  const { isAnimated } = props;
  const { height } = useWindowDimensions();
  const targets = useSpotlightTargets(TARGET_KEYS);
  const [rects, setRects] = useState<Record<TargetKey, Rect> | null>(null);
  const [beat, setBeat] = useState(0);
  // Temps pendant lequel le doigt a déjà appuyé.
  const [pressedBeat, setPressedBeat] = useState<number | null>(null);
  // 0 : feuille à sa place ; 1 : sortie par le bas.
  const [sheetSlide] = useState(() => new Animated.Value(0));
  const [selectionOpacity] = useState(() => new Animated.Value(1));
  const { measured, sample } = targets;
  // Contrôle de développement du premier temps (trou figé dans rects).
  const firstTarget = BEATS[0].target;
  useHoleCheck(rects?.[firstTarget] ?? null, (onRect) => sample((next) => onRect(next[firstTarget]?.rect ?? null)));

  useEffect(() => {
    if (rects || !TARGET_KEYS.every((key) => measured[key])) return;
    const timer = setTimeout(() => {
      setRects(Object.fromEntries(TARGET_KEYS.map((key) => [key, measured[key]?.rect])) as Record<TargetKey, Rect>);
      sheetSlide.setValue(1);
    }, MEASURE_SETTLE_MS);
    return () => clearTimeout(timer);
  }, [measured, rects, sheetSlide]);

  // Les temps s'enchaînent seulement une fois les mesures prêtes.
  useEffect(() => {
    if (!rects || !isAnimated) return;
    const timer = setTimeout(() => {
      setPressedBeat(null);
      setBeat(nextConfigureBeat);
    }, CONFIGURE_BEAT_DURATIONS_MS[beat]);
    return () => clearTimeout(timer);
  }, [rects, beat, isAnimated]);

  // Feuille qui monte ou descend.
  useEffect(() => {
    if (!rects || !isAnimated) return;
    Animated.timing(sheetSlide, {
      toValue: isSheetOpenDuringBeat(beat) ? 0 : 1,
      duration: SHEET_SLIDE_MS,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: USE_NATIVE_DRIVER,
    }).start();
  }, [rects, beat, isAnimated, sheetSlide]);

  // Ce que le doigt déclenche, à l'instant où il appuie.
  useEffect(() => {
    if (!rects || !isAnimated || (beat !== 1 && beat !== 2)) return;
    const timer = setTimeout(() => {
      setPressedBeat(beat);
      if (beat === 2) return;
      selectionOpacity.setValue(SELECTION_FADE_FROM);
      Animated.timing(selectionOpacity, { toValue: 1, duration: SELECTION_FADE_MS, useNativeDriver: USE_NATIVE_DRIVER }).start();
    }, TAP_PRESS_AT_MS);
    return () => clearTimeout(timer);
  }, [rects, beat, isAnimated, selectionOpacity]);

  // Factice : « Réponse libre » dès que le doigt l'a touchée, jusqu'à la fin du tour. Jamais écrit nulle part.
  const settings = pressedBeat === 1 || beat >= 2 ? FREE_ANSWER_SETTINGS : DEFAULT_SESSION_SETTINGS;
  const isDonePressed = beat === 2 && pressedBeat === 2;
  const current = BEATS[beat];
  const rect = rects?.[current.target] ?? null;
  const { title, text } = strings.onboarding.configureQuiz[beat];
  return (
    <SpotlightStep
      {...props}
      target={{ rect, rootHeight: targets.rootHeight, rootProps: targets.rootProps, measure: targets.measure }}
      beat={beat}
      radius={current.radius}
      preferred={current.side}
      title={title}
      text={text}
      hand={rect ? current.hand(rect) : undefined}>
      <QuizDetails
        quiz={ONBOARDING_SPOTLIGHT_QUIZ}
        settings={settings}
        onSettingsChange={noop}
        sound={DEFAULT_SOUND_SETTINGS}
        onSoundChange={noop}
        onChoose={noop}
        targets={{ choose: targets.targetProps.choose, settings: targets.targetProps.settingsCard }}
      />
      <Animated.View
        style={[
          styles.sheetBackdrop,
          { opacity: sheetSlide.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) },
        ]}
      />
      <Animated.View
        style={[
          styles.sheetLayer,
          !rects && styles.measuring,
          { transform: [{ translateY: sheetSlide.interpolate({ inputRange: [0, 1], outputRange: [0, height] }) }] },
        ]}>
        <GameSettingsPanel
          settings={settings}
          onChange={noop}
          sound={DEFAULT_SOUND_SETTINGS}
          onSoundChange={noop}
          onClose={noop}
          targets={{ answerModes: targets.targetProps.answerModes, done: targets.targetProps.done }}
          answerModesOpacity={selectionOpacity}
          doneOffset={isDonePressed ? DONE_PRESS_OFFSET : 0}
        />
      </Animated.View>
    </SpotlightStep>
  );
}

const styles = StyleSheet.create({
  sheetBackdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: AppColors.onboardingSheetBackdrop,
  },
  sheetLayer: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'flex-end',
  },
  measuring: {
    opacity: 0,
  },
});
