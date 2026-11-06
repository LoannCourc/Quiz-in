import { DEFAULT_SESSION_SETTINGS } from '@shared/constants';
import { ONBOARDING_ROOM_CODE } from '@shared/onboarding';
import { estimateGameMinutes } from '@shared/quizCatalog';
import { RECOMMENDED_QUESTION_COUNT } from '@shared/themeCatalog';
import { DEFAULT_SOUND_SETTINGS } from '@shared/sound';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { LobbyCodeHero } from '@/components/host/lobby/LobbyCodeHero';
import { LobbyTitle } from '@/components/host/lobby/LobbyHeader';
import { LobbyPlayerGrid } from '@/components/host/lobby/LobbyPlayerGrid';
import { DisplayOptionsLink, LobbyPlayersHeader } from '@/components/host/lobby/LobbyPlayersHeader';
import { PlayAlsoCard } from '@/components/host/lobby/PlayAlsoCard';
import { TvCastPill } from '@/components/host/lobby/TvCastPill';
import { SoundQuickAccess } from '@/components/host/settings/SoundQuickAccess';
import { BackButton } from '@/components/ui/BackButton';
import { BigButton } from '@/components/ui/BigButton';
import { Screen } from '@/components/ui/Screen';
import { AppSizes } from '@/constants/appTheme';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';

import { CastIcon } from './CastIcon';
import { SpotlightStep } from './SpotlightStep';
import { TAP_CYCLE_MS, TAP_PRESS_AT_MS, TAP_RELEASE_AT_MS } from './TapHint';
import type { OnboardingStepProps } from './steps';
import { useSpotlightTarget } from './useSpotlightTarget';

const HAND = { insetX: 34, insetY: 38 };
const NO_PLAYERS = {};
const noop = () => undefined;

// Vrai pendant que le doigt appuie (calé sur le cycle de TapHint, à partir de son apparition).
function useTapPress(isRunning: boolean): boolean {
  const [isPressed, setIsPressed] = useState(false);
  useEffect(() => {
    if (!isRunning) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const playOnce = () => {
      timers.push(setTimeout(() => setIsPressed(true), TAP_PRESS_AT_MS));
      timers.push(setTimeout(() => setIsPressed(false), TAP_RELEASE_AT_MS));
    };
    playOnce();
    const cycle = setInterval(playOnce, TAP_CYCLE_MS);
    return () => {
      clearInterval(cycle);
      timers.forEach(clearTimeout);
    };
  }, [isRunning]);
  return isPressed;
}

// Étape 4 : les vrais éléments du salon, sans partie ni Cast (le vrai salon lit la base : il n'est pas monté) ; trou sur
// « Afficher sur la TV », dont l'icône est dessinée.
export function ShowOnTvStep(props: OnboardingStepProps) {
  const target = useSpotlightTarget();
  const isPressed = useTapPress(props.isAnimated && target.rect !== null);
  const { title, text } = strings.onboarding.showOnTv;
  const footer = <BigButton label={strings.hostLobby.launchButton} onPress={noop} disabled />;
  return (
    <SpotlightStep {...props} target={target} radius={AppSizes.radiusPill} preferred="below" title={title} text={text} hand={HAND}>
      <Screen footer={footer} footerDivider>
        <View style={styles.top}>
          <View style={styles.headerRow}>
            <BackButton />
            <View style={styles.fill}>
              <LobbyTitle
                title={strings.home.games.quiz.name}
                meta={strings.hostLobby.quizMeta(RECOMMENDED_QUESTION_COUNT, estimateGameMinutes(RECOMMENDED_QUESTION_COUNT, DEFAULT_SESSION_SETTINGS))}
              />
            </View>
            <SoundQuickAccess sound={DEFAULT_SOUND_SETTINGS} onChange={noop} />
          </View>
          <LobbyCodeHero code={ONBOARDING_ROOM_CODE} />
          <View {...target.targetProps}>
            <TvCastPill onPress={noop} castIcon={<CastIcon isAnimated={props.isAnimated} />} isPressedLook={isPressed} />
          </View>
          <DisplayOptionsLink onPress={noop} />
        </View>
        <View style={styles.players}>
          <LobbyPlayersHeader connectedCount={0} onInvite={noop} />
          <LobbyPlayerGrid players={NO_PLAYERS} hostUid="" />
        </View>
        <View style={styles.playAlso}>
          <PlayAlsoCard onToggle={noop} onEdit={noop} />
        </View>
      </Screen>
    </SpotlightStep>
  );
}

const styles = StyleSheet.create({
  top: {
    gap: Spacing.three,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.two,
  },
  fill: {
    flex: 1,
  },
  players: {
    gap: Spacing.two,
  },
  playAlso: {
    flexGrow: 1,
    justifyContent: 'flex-end',
  },
});
