import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ButtonLabel } from '@/components/ui/ButtonLabel';
import { AppColors, AppFonts, AppSizes } from '@/constants/appTheme';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';

// Salon : « Joueurs N connectés » et « + Inviter ».
export function LobbyPlayersHeader({ connectedCount, onInvite }: { connectedCount: number; onInvite: () => void }) {
  return (
    <View style={styles.header}>
      <View style={styles.titleRow}>
        <Text style={styles.title}>{strings.hostLobby.playersTitle}</Text>
        <Text style={styles.count}>{strings.hostLobby.connectedCount(connectedCount)}</Text>
      </View>
      <Pressable accessibilityRole="button" onPress={onInvite} style={({ pressed }) => [styles.invite, pressed && styles.pressed]}>
        <ButtonLabel stretch={false} style={styles.inviteLabel}>{`+ ${strings.hostLobby.inviteButton}`}</ButtonLabel>
      </Pressable>
    </View>
  );
}

// Salon : lien discret sous « Afficher sur la TV » (zone de toucher de 44 au moins).
export function DisplayOptionsLink({ onPress }: { onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.displayOptions}>
      <Text style={styles.displayOptionsText}>{strings.hostLobby.displayOptionsLink}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
    paddingHorizontal: Spacing.one,
  },
  titleRow: {
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    columnGap: Spacing.two,
  },
  title: {
    color: AppColors.text,
    fontFamily: AppFonts.black,
    fontSize: AppSizes.textBody,
  },
  count: {
    color: AppColors.textMuted,
    fontFamily: AppFonts.extraBold,
    fontSize: 15,
  },
  invite: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: Spacing.three,
    borderRadius: AppSizes.radiusPill,
    borderWidth: 2,
    borderColor: AppColors.link,
  },
  pressed: {
    opacity: 0.7,
  },
  inviteLabel: {
    color: AppColors.link,
    fontFamily: AppFonts.black,
    fontSize: 15,
  },
  displayOptions: {
    minHeight: 44,
    justifyContent: 'center',
  },
  displayOptionsText: {
    color: AppColors.textMuted,
    fontFamily: AppFonts.bold,
    fontSize: 14,
    textAlign: 'center',
    textDecorationLine: 'underline',
  },
});
