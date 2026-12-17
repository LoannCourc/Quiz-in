import type { BadgeId } from '@shared/badges';
import { isValidRoomCode } from '@shared/roomCode';
import { Redirect, router, useLocalSearchParams, type Href } from 'expo-router';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { BADGES_HOME_BUTTON_SIZE, BadgesHomeButton } from '@/components/badges/BadgesHomeButton';
import { BadgeNotice } from '@/components/badges/LazyBadges';
import { SupportAppDialog } from '@/components/badges/SupportAppDialog';
import { SupportHomeButton } from '@/components/badges/SupportHomeButton';
import { HomeFooterLinks, homeFooterLinkStyle } from '@/components/host/home/HomeFooterLinks';
import { HomeView } from '@/components/host/home/HomeView';
import { UpdateRequiredScreen } from '@/components/update/UpdateRequiredScreen';
import { UpdateSheet } from '@/components/update/UpdateSheet';
import { BigButton } from '@/components/ui/BigButton';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Screen, ScreenBackground } from '@/components/ui/Screen';
import { textStyles } from '@/components/ui/textStyles';
import { strings, type GameType } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import { useAppUpdate } from '@/hooks/useAppUpdate';
import { useBlindTestEnabled } from '@/hooks/useBlindTestEnabled';
import { useDrawEnabled } from '@/hooks/useDrawEnabled';
import { useHomeFit } from '@/hooks/useHomeFit';
import { useResumableGame } from '@/hooks/useResumableGame';
import { useZoomEnabled } from '@/hooks/useZoomEnabled';
import { getOnboardingStatus, resolveOnboarding, subscribeOnboarding } from '@/lib/onboardingStore';
import { isPublishedWeb } from '@/lib/platform';

// Accueil de l'hôte (choix du jeu). Sur le site des joueurs (web publié), redirige vers la saisie du code.
export default function HomeRoute() {
  return isPublishedWeb ? <Redirect href="/join" /> : <FirstOpenGate />;
}

// Première ouverture (spec 22) : le tutoriel à la place de l'accueil, qui n'est pas monté (aucune lecture Firebase).
// Le temps de lire l'indicateur, le fond seul, sous la page de démarrage.
function FirstOpenGate() {
  const status = useSyncExternalStore(subscribeOnboarding, getOnboardingStatus, getOnboardingStatus);
  useEffect(() => {
    void resolveOnboarding();
  }, []);
  if (status === 'unknown') return <ScreenBackground />;
  return status === 'show' ? <Redirect href="/onboarding" /> : <HomeScreen />;
}

// room : Changer de jeu, le jeu choisi remplacera celui de cette partie (pas de nouveau salon).
function openGame(game: GameType, room: string | undefined) {
  router.push({ pathname: '/catalog/[gameType]', params: room ? { gameType: game, room } : { gameType: game } });
}

function HomeScreen() {
  const params = useLocalSearchParams<{ room?: string }>();
  const room = params.room && isValidRoomCode(params.room) ? params.room : undefined;
  const resumableCode = useResumableGame();
  const isBlindTestEnabled = useBlindTestEnabled();
  const isDrawEnabled = useDrawEnabled();
  const isZoomEnabled = useZoomEnabled();
  const [isSupportOpen, setIsSupportOpen] = useState(false);
  const [unlocked, setUnlocked] = useState<BadgeId[]>([]);
  const [badgesReloadKey, setBadgesReloadKey] = useState(0);
  // Mise à jour disponible (spec 21) : jamais en mode salon (une partie est ouverte), lue sans retarder l'accueil.
  const update = useAppUpdate(room === undefined);
  const resumeButton = resumableCode && (
    <BigButton
      label={strings.catalog.resumeGame(resumableCode)}
      size="compact"
      singleLine
      onPress={() => router.push({ pathname: '/host/[code]', params: { code: resumableCode } })}
    />
  );

  const fit = useHomeFit();

  if (update.prompt.kind === 'required') return <UpdateRequiredScreen storeUrl={update.prompt.storeUrl} />;

  return (
    <View style={styles.fill}>
      <Screen scrollable={false}>
        <HomeView
          onOpenGame={(game) => openGame(game, room)}
          onJoinWithCode={room ? undefined : () => router.push('/join')}
          banner={room ? <RoomBanner code={room} /> : resumeButton}
          isBlindTestEnabled={isBlindTestEnabled}
          isDrawEnabled={isDrawEnabled !== false}
          isZoomEnabled={isZoomEnabled}
          fit={fit}
          headerAction={
            <View style={styles.headerButtons}>
              <SupportHomeButton onPress={() => setIsSupportOpen(true)} />
              {/* Badge débloqué ici : trophée remonté, sa pastille est relue. */}
              <BadgesHomeButton key={badgesReloadKey} />
            </View>
          }
        />

        <HomeFooterLinks />
        {/* Démos : en développement seulement (absentes de l'APK publié), en haut, à gauche du trophée des badges,
            hors de la mise en page : l'accueil a exactement la même disposition que dans le build publié. */}
        {__DEV__ && <DemosLink />}
      </Screen>
      <SupportAppDialog
        isOpen={isSupportOpen}
        onClose={() => setIsSupportOpen(false)}
        onUnlocked={(badges) => {
          setUnlocked(badges);
          setBadgesReloadKey((key) => key + 1);
        }}
      />
      <BadgeNotice badges={unlocked} delayMs={SUPPORT_NOTICE_DELAY_MS} onDismiss={() => setUnlocked([])} />
      {update.prompt.kind === 'soft' && <UpdateSheet isOpen storeUrl={update.prompt.storeUrl} onClose={update.dismiss} />}
    </View>
  );
}

// Notification d'un badge débloqué depuis la fenêtre « Soutenir » : après la disparition de celle-ci.
const SUPPORT_NOTICE_DELAY_MS = 400;
const HEADER_BUTTONS_GAP = Spacing.two;

const DEMOS: readonly { href: Href; label: string }[] = [
  { href: '/debug/catalog', label: strings.catalog.demoCatalogLink },
  { href: '/debug/player', label: strings.catalog.playerDemoLink },
];

// « Démos » ouvre une feuille avec les démos de développement.
function DemosLink() {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <Text accessibilityRole="link" onPress={() => setIsOpen(true)} style={[homeFooterLinkStyle, styles.demosLink]}>
        {strings.catalog.demosLink}
      </Text>
      <BottomSheet isOpen={isOpen} onClose={() => setIsOpen(false)} title={strings.catalog.demosTitle}>
        {DEMOS.map((demo) => (
          <BigButton
            key={demo.label}
            label={demo.label}
            variant="secondary"
            size="compact"
            onPress={() => {
              setIsOpen(false);
              router.push(demo.href);
            }}
          />
        ))}
      </BottomSheet>
    </>
  );
}

// Changer de jeu : rappel du salon gardé ouvert, et retour à la partie sans rien changer.
function RoomBanner({ code }: { code: string }) {
  return (
    <View style={styles.roomBanner}>
      <Text style={[textStyles.body, styles.roomText]}>{strings.home.roomBanner(code)}</Text>
      <BigButton label={strings.home.roomCancel} variant="secondary" size="compact" onPress={() => router.back()} />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  // Cœur « Soutenir » puis trophée des badges.
  headerButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: HEADER_BUTTONS_GAP,
  },
  roomBanner: {
    gap: Spacing.two,
  },
  roomText: {
    textAlign: 'center',
  },
  demosLink: {
    position: 'absolute',
    top: 0,
    right: 2 * BADGES_HOME_BUTTON_SIZE + HEADER_BUTTONS_GAP + Spacing.three,
  },
});
