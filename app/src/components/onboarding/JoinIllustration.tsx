import { ONBOARDING_ROOM_CODE } from '@shared/onboarding';
import { Animated, StyleSheet, Text, View } from 'react-native';

import { RoomCode } from '@/components/host/lobby/LobbyCodeHero';
import { useLoop } from '@/components/ui/motion';
import { AppColors, AppFonts, AppShadows, AppSizes } from '@/constants/appTheme';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';

// QR code factice, purement décoratif : 15 modules de côté, une taille qui n'existe pas (le plus petit QR code en a 21),
// donc impossible à scanner et sans aucune adresse.
const QR_ROWS = [
  '1111111.1111111',
  '1.....1.1.....1',
  '1.111.1.1.111.1',
  '1.111.1.1.111.1',
  '1.111.1.1.111.1',
  '1.....1.1.....1',
  '1111111.1111111',
  '........1..1...',
  '1111111.11.1.11',
  '1.....1..1.11..',
  '1.111.1.11...1.',
  '1.111.1...1.11.',
  '1.111.1.1.11..1',
  '1.....1.11...1.',
  '1111111..1.11.1',
];
const QR_MODULE = 6;
const QR_PADDING = 6;
const QR_SIZE = QR_ROWS.length * QR_MODULE + 2 * QR_PADDING;

const SEATED_AVATARS = ['🦊', '🐼', '🐸'];
const NEW_AVATAR = '🦄';
const AVATAR_SIZE = 40;

const PHONE_WIDTH = 76;
const PHONE_HEIGHT = 112;
const PHONE_OVERHANG = 14;
const VIEWFINDER_WIDTH = 48;
const VIEWFINDER_HEIGHT = 60;
const CORNER_SIZE = 12;
const SCAN_LINE_HEIGHT = 3;
// Deux passages de la ligne (aller et retour), puis le nouveau joueur arrive.
const CYCLE_MS = 4400;
const SCAN_PASSES = [0, 0.25, 0.5, 0.75, 1];

function FakeQrCode() {
  return (
    <View style={styles.qr}>
      {QR_ROWS.flatMap((row, y) =>
        [...row].map((cell, x) =>
          cell === '1' ? <View key={`${x}-${y}`} style={[styles.qrModule, { left: QR_PADDING + x * QR_MODULE, top: QR_PADDING + y * QR_MODULE }]} /> : null,
        ),
      )}
    </View>
  );
}

function Avatar({ emoji }: { emoji: string }) {
  return (
    <View style={styles.avatar}>
      <Text style={styles.avatarEmoji} maxFontSizeMultiplier={1}>
        {emoji}
      </Text>
    </View>
  );
}

// Coins de viseur : deux bords de chaque coin, par sa position.
const CORNERS = [
  { top: 0, left: 0, borderTopWidth: 3, borderLeftWidth: 3 },
  { top: 0, right: 0, borderTopWidth: 3, borderRightWidth: 3 },
  { bottom: 0, left: 0, borderBottomWidth: 3, borderLeftWidth: 3 },
  { bottom: 0, right: 0, borderBottomWidth: 3, borderRightWidth: 3 },
];

// Une TV avec le QR code, le code et les joueurs, et un téléphone incliné qui scanne : la ligne cyan va et vient, puis un
// quatrième joueur apparaît. Sans animation : les quatre joueurs sont là, la ligne immobile. Décor seul, caché aux
// lecteurs d'écran (le texte de l'étape dit la même chose). Aucune adresse web écrite.
export function JoinIllustration({ isAnimated }: { isAnimated: boolean }) {
  const cycle = useLoop({ durationMs: CYCLE_MS, isAnimated });
  const scanY = cycle.interpolate({ inputRange: SCAN_PASSES, outputRange: [0, 1, 0, 1, 0].map((end) => end * (VIEWFINDER_HEIGHT - SCAN_LINE_HEIGHT)) });
  const newAvatar = isAnimated
    ? {
        opacity: cycle.interpolate({ inputRange: [0, 0.52, 0.56, 0.94, 1], outputRange: [0, 0, 1, 1, 0] }),
        transform: [{ scale: cycle.interpolate({ inputRange: [0, 0.52, 0.58, 0.62, 1], outputRange: [0.3, 0.3, 1.15, 1, 1] }) }],
      }
    : null;
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.scene}>
      <View style={styles.tv}>
        <View style={styles.tvTop}>
          <FakeQrCode />
          <View style={styles.tvCode}>
            <Text style={styles.codeLabel} numberOfLines={1} maxFontSizeMultiplier={1}>
              {strings.hostLobby.codeLabel}
            </Text>
            <RoomCode code={ONBOARDING_ROOM_CODE} size="illustration" />
          </View>
        </View>
        <View style={styles.avatars}>
          {SEATED_AVATARS.map((emoji) => (
            <Avatar key={emoji} emoji={emoji} />
          ))}
          <View style={styles.emptySeat}>
            <Animated.View style={[styles.newAvatar, newAvatar]}>
              <Avatar emoji={NEW_AVATAR} />
            </Animated.View>
          </View>
        </View>
      </View>
      <View style={styles.phone}>
        <View style={styles.viewfinder}>
          {CORNERS.map((corner, index) => (
            <View key={index} style={[styles.corner, corner]} />
          ))}
          <View style={styles.target} />
          <Animated.View style={[styles.scanLine, { transform: [{ translateY: scanY }] }]} />
        </View>
        <Text style={styles.scanLabel} numberOfLines={1} maxFontSizeMultiplier={1}>
          {strings.onboarding.join.scanner}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  scene: {
    marginBottom: PHONE_OVERHANG,
  },
  tv: {
    gap: Spacing.two,
    padding: Spacing.three,
    borderWidth: 4,
    borderColor: AppColors.card,
    borderRadius: AppSizes.radiusCard,
    backgroundColor: AppColors.background,
    boxShadow: AppShadows.onboardingTv,
  },
  tvTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  tvCode: {
    flex: 1,
    alignItems: 'flex-start',
  },
  codeLabel: {
    color: AppColors.textMuted,
    fontFamily: AppFonts.black,
    fontSize: 10,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  qr: {
    width: QR_SIZE,
    height: QR_SIZE,
    borderRadius: 10,
    backgroundColor: AppColors.qrBackground,
  },
  qrModule: {
    position: 'absolute',
    width: QR_MODULE,
    height: QR_MODULE,
    backgroundColor: AppColors.qrModule,
  },
  avatars: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  avatar: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    borderRadius: AVATAR_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: AppColors.surface,
  },
  avatarEmoji: {
    fontSize: 22,
    lineHeight: 28,
  },
  emptySeat: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    borderRadius: AVATAR_SIZE / 2,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: AppColors.chipBorder,
  },
  newAvatar: {
    position: 'absolute',
    top: -2,
    left: -2,
  },
  phone: {
    position: 'absolute',
    right: -Spacing.one,
    bottom: -PHONE_OVERHANG,
    width: PHONE_WIDTH,
    height: PHONE_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.one,
    borderWidth: 3,
    borderColor: AppColors.card,
    borderRadius: 16,
    backgroundColor: AppColors.onboardingBubble,
    transform: [{ rotate: '8deg' }],
  },
  viewfinder: {
    width: VIEWFINDER_WIDTH,
    height: VIEWFINDER_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  corner: {
    position: 'absolute',
    width: CORNER_SIZE,
    height: CORNER_SIZE,
    borderColor: AppColors.accent,
  },
  target: {
    width: VIEWFINDER_WIDTH - 18,
    height: VIEWFINDER_HEIGHT - 18,
    borderRadius: 4,
    backgroundColor: AppColors.card,
  },
  scanLine: {
    position: 'absolute',
    top: 0,
    left: -3,
    right: -3,
    height: SCAN_LINE_HEIGHT,
    borderRadius: SCAN_LINE_HEIGHT / 2,
    backgroundColor: AppColors.link,
  },
  scanLabel: {
    color: AppColors.textMuted,
    fontFamily: AppFonts.black,
    fontSize: 10,
  },
});
