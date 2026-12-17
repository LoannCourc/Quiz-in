import { Pressable, StyleSheet } from 'react-native';

import { AppColors, AppFonts, AppShadows, AppSizes, DISPLAY_LINE_HEIGHT } from '@/constants/appTheme';
import { Spacing } from '@/constants/theme';

import { ButtonLabel } from './ButtonLabel';

interface BigButtonProps {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  // Bouton grisé touché : de quoi expliquer pourquoi. Absent : le bouton grisé ne réagit pas.
  onDisabledPress?: () => void;
  variant?: 'primary' | 'secondary';
  // compact : texte plus petit (deux boutons côte à côte).
  size?: 'large' | 'compact';
  // Une seule ligne, hauteur fixe, texte centré (« Reprendre la partie 746N » : jamais une pastille haute).
  singleLine?: boolean;
}

// Grosse pilule à ombre dure : à l'appui, elle « s'enfonce » (décalage vers le bas, ombre réduite).
// Texte : règle commune des boutons (ButtonLabel : toujours lisible en entier, deux lignes au plus).
export function BigButton({ label, onPress, disabled = false, onDisabledPress, variant = 'primary', size = 'large', singleLine = false }: BigButtonProps) {
  const isPrimary = variant === 'primary';
  const isCompact = size === 'compact';
  // Grisé mais touchable : pas annoncé « désactivé », sinon Android ignore l'appui fait avec le lecteur d'écran.
  const isBlocked = disabled && !onDisabledPress;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isBlocked }}
      onPress={disabled ? onDisabledPress : onPress}
      disabled={isBlocked}
      style={({ pressed }) => [
        styles.button,
        singleLine && styles.singleLine,
        isPrimary ? styles.primary : styles.secondary,
        pressed && !disabled && styles.pressed,
        disabled && styles.disabled,
      ]}>
      <ButtonLabel
        maxLines={singleLine ? 1 : undefined}
        style={[
          isPrimary ? styles.primaryLabel : styles.secondaryLabel,
          isCompact && (isPrimary ? styles.compactPrimaryLabel : styles.compactLabel),
          disabled && styles.disabledLabel,
        ]}>
        {label}
      </ButtonLabel>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: AppSizes.buttonHeight,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.two,
    borderRadius: AppSizes.radiusPill,
    boxShadow: AppShadows.hard,
  },
  singleLine: {
    height: AppSizes.buttonHeight,
    paddingVertical: 0,
  },
  primary: {
    backgroundColor: AppColors.accent,
  },
  secondary: {
    backgroundColor: AppColors.surface,
  },
  pressed: {
    transform: [{ translateY: 4 }],
    boxShadow: AppShadows.pressed,
  },
  // Désactivé : pilule translucide et texte atténué (l'or à demi transparent virait au brun).
  disabled: {
    backgroundColor: AppColors.surface,
    boxShadow: 'none',
  },
  disabledLabel: {
    color: AppColors.textMuted,
  },
  primaryLabel: {
    color: AppColors.onAccent,
    fontFamily: AppFonts.display,
    fontSize: AppSizes.textLarge,
    lineHeight: Math.round(AppSizes.textLarge * DISPLAY_LINE_HEIGHT),
    textTransform: 'uppercase',
  },
  compactPrimaryLabel: {
    fontSize: AppSizes.textBody,
    lineHeight: Math.round(AppSizes.textBody * DISPLAY_LINE_HEIGHT),
  },
  compactLabel: {
    fontSize: AppSizes.textBody,
  },
  secondaryLabel: {
    color: AppColors.text,
    fontFamily: AppFonts.black,
    fontSize: AppSizes.textLarge,
  },
});
