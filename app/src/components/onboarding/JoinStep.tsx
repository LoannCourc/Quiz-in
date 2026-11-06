import { StyleSheet, Text, View } from 'react-native';

import { Screen } from '@/components/ui/Screen';
import { AppColors, AppFonts, AppShadows, DISPLAY_LINE_HEIGHT } from '@/constants/appTheme';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';

import { JoinIllustration } from './JoinIllustration';
import { NextButton } from './NextButton';
import type { OnboardingStepProps } from './steps';

const TITLE_SIZE = 24;
const HEADING_SIZE = 18;
const MAX_FONT_SCALE = 1.3;

// Étape 5, la dernière : une illustration et un bloc de texte, sans trou ni « Passer ». « C'est parti ! » termine le
// tutoriel (OnboardingScreen enregistre l'indicateur et ouvre l'accueil). Défile seulement si la police du système est
// très grande.
export function JoinStep({ stepNumber, onNext, isAnimated }: OnboardingStepProps) {
  const { onboarding: texts } = strings;
  const footer = <NextButton label={texts.finish} accessibilityLabel={texts.finish} onPress={onNext} isAnimated={isAnimated} />;
  return (
    <Screen footer={footer}>
      <View style={styles.content}>
        <View>
          <Text style={styles.title} maxFontSizeMultiplier={MAX_FONT_SCALE}>
            {texts.join.title}
          </Text>
          <Text style={styles.step} maxFontSizeMultiplier={MAX_FONT_SCALE}>
            {texts.stepLabel(stepNumber)}
          </Text>
        </View>
        <View style={styles.middle}>
          <JoinIllustration isAnimated={isAnimated} />
          <View style={styles.block}>
            <Text style={styles.heading} maxFontSizeMultiplier={MAX_FONT_SCALE}>
              {texts.join.heading}
            </Text>
            <Text style={styles.text} maxFontSizeMultiplier={MAX_FONT_SCALE}>
              {texts.join.text}
            </Text>
          </View>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    gap: Spacing.three,
  },
  // Écran haut : l'illustration et le texte restent groupés, au milieu de la place.
  middle: {
    flexGrow: 1,
    justifyContent: 'center',
    gap: Spacing.four,
  },
  title: {
    color: AppColors.accent,
    fontFamily: AppFonts.display,
    fontSize: TITLE_SIZE,
    lineHeight: Math.round(TITLE_SIZE * DISPLAY_LINE_HEIGHT),
    textTransform: 'uppercase',
  },
  step: {
    color: AppColors.textMuted,
    fontFamily: AppFonts.extraBold,
    fontSize: 14,
  },
  block: {
    gap: Spacing.one,
    padding: Spacing.three,
    borderWidth: 3,
    borderColor: AppColors.onboardingBubbleBorder,
    borderRadius: 30,
    backgroundColor: AppColors.onboardingBubble,
    boxShadow: AppShadows.onboardingBubble,
  },
  heading: {
    color: AppColors.accent,
    fontFamily: AppFonts.display,
    fontSize: HEADING_SIZE,
    lineHeight: Math.round(HEADING_SIZE * DISPLAY_LINE_HEIGHT),
    textTransform: 'uppercase',
  },
  text: {
    color: AppColors.text,
    fontFamily: AppFonts.extraBold,
    fontSize: 16,
    lineHeight: 22,
  },
});
