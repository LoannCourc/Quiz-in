import { AVATARS } from '@shared/avatars';
import { DEFAULT_SESSION_SETTINGS } from '@shared/constants';
import { DRAW_QUIZ_ID } from '@shared/drawGame';
import { TEAM_MODES, teamDrawUpdate } from '@shared/teams';
import type { Player, PlayerId, Session, TeamMode } from '@shared/types';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { HostLobby } from '@/components/host/lobby/HostLobby';
import { LobbyQuizTitle } from '@/components/host/lobby/LobbyHeader';
import type { CastGame } from '@/hooks/useCastGame';

import { DEMO_CATALOG } from './demoCatalog';
import { withPool } from '@shared/questionPool';
import { settingsForGameType } from '@shared/quizCatalog';
import { applyLocalUpdate } from './localUpdate';
import { DEMO_CODE } from './playerScenarios';

// Démo du salon de l'hôte (développement uniquement), sans Firebase :
// /debug/lobby?players=<0 à 20>&tv=<none|connected|unavailable>&host=<1|0>&display=<0|1>
// host=0 : l'hôte n'a pas encore choisi son pseudo (formulaire au-dessus de la liste).
// &teams=random|host|players : Groupe (composition des équipes, actions appliquées sur place) ;
// &drawn=1 : équipes déjà tirées au sort ; &late=3 : 3 joueurs arrivés après le tirage (sans équipe) ; &page=teams : page « Équipes » ouverte ;
// &display=1 : feuille « Autres façons d'afficher » ouverte ;
// &tvsearch=searching|none : iOS, pilule « Recherche des TV… » ou feuille « Aucune TV trouvée » ;
// &settings=1 : feuille « Réglages » ouverte ; &localnetwork=1 : explication du réseau local (iOS) avant la liste des TV ; &invite=1 : feuille « Inviter » ouverte ; &profile=1 : prénom et avatar de l'hôte (« Je joue aussi ») ; &draw=1 : partie de Dessine-moi (à 2 : message du dessinateur unique) ; &zoom=1 : partie de Blur (&tv=none : lancement bloqué).
// Les actions (lancer, s'inscrire) écrivent dans la base : elles échouent ici, c'est attendu.

const HOST_UID: PlayerId = 'host';
const NAMES = ['Loann', 'Maman', 'Papa', 'Camille', 'Léa', 'Tom', 'Noé', 'Inès', 'Hugo', 'Jade'];
// &names=long : pseudos longs (10 à 12 caractères), pour vérifier qu'ils tiennent sur une ligne.
const LONG_NAMES = ['Ordinateur', 'Marie-Hélène', 'Maximilienne', 'Christophe', 'Bartholomew', 'Anne-Sophie'];

function player(index: number, isLong = false): Player {
  const names = isLong ? LONG_NAMES : NAMES;
  return { name: isLong ? names[index % names.length] : names[index % names.length] + (index >= names.length ? ` ${index}` : ''), avatar: AVATARS[index % AVATARS.length], score: 0, rank: 0, connected: true };
}

function isTeamMode(value: string | undefined): value is TeamMode {
  return TEAM_MODES.includes(value as TeamMode);
}

function demoSession(playerCount: number, hostRegistered: boolean, teamMode?: TeamMode, isDraw = false, isLong = false, isZoom = false): Session {
  const players: Record<PlayerId, Player> = {};
  for (let index = 0; index < playerCount; index += 1) {
    if (index === 0 && !hostRegistered) continue;
    players[index === 0 ? HOST_UID : `p${index}`] = player(index, isLong);
  }
  return {
    hostUid: HOST_UID,
    quizId: isDraw ? DRAW_QUIZ_ID : DEMO_CATALOG[0].id,
    status: 'lobby',
    settings: {
      ...DEFAULT_SESSION_SETTINGS,
      ...(teamMode && { teams: true, teamMode }),
      ...(isDraw && { answerMode: 'draw' as const, speedBonus: false }),
      ...(isZoom && withPool(settingsForGameType(DEFAULT_SESSION_SETTINGS, 'zoom'), { kind: 'themes', themes: ['Géographie'] }, 10)),
      ...(isZoom && teamMode && { teams: true, teamMode }),
    },
    currentIndex: 0,
    phaseStartedAt: 0,
    phaseEndsAt: 0,
    players,
  };
}

function demoCast(tv: string | undefined, localNetwork: boolean, search: string | undefined): CastGame {
  return {
    isAvailable: tv !== 'unavailable',
    isTvConnected: tv === 'connected',
    castInterrupted: false,
    showTvPicker: () => undefined,
    needsLocalNetworkExplanation: localNetwork,
    isSearchingTv: search === 'searching',
    isNoTvSheetOpen: search === 'none',
    closeNoTvSheet: () => undefined,
    retryOnReturn: () => undefined,
  };
}

export default function LobbyDemoScreen() {
  const params = useLocalSearchParams<{ players?: string; tv?: string; host?: string; teams?: string; drawn?: string; late?: string; page?: string; display?: string; settings?: string; draw?: string; names?: string; localnetwork?: string; invite?: string; profile?: string; tvsearch?: string; zoom?: string }>();
  const playerCount = Math.min(20, Math.max(0, Number(params.players ?? 4) || 0));
  const teamMode = isTeamMode(params.teams) ? params.teams : undefined;
  // Session en mémoire : les actions du salon (équipes) s'y appliquent, rien n'est écrit dans la base.
  const [session, setSession] = useState(() => {
    const initial = demoSession(playerCount, params.host !== '0', teamMode, params.draw === '1', params.names === 'long', params.zoom === '1');
    // Blur : la TV présente permet de lancer.
    if (params.zoom === '1' && params.tv === 'connected') initial.tvPresence = { 'demo-tv': true };
    const drawn = params.drawn === '1' ? applyLocalUpdate(initial, teamDrawUpdate(initial, Date.now() - 60_000)) : initial;
    return withLateJoiners(drawn, Number(params.late) || 0);
  });
  return (
    <HostLobby
      code={DEMO_CODE}
      session={session}
      applyUpdate={(build) => setSession((current) => applyLocalUpdate(current, build(current, Date.now())))}
      questions={{ kind: 'ready', questions: [], refs: [] }}
      isZoomEnabled={params.zoom === '1'}
      serverOffsetMs={0}
      cast={demoCast(params.tv, params.localnetwork === '1', params.tvsearch)}
      // Gribouille : en-tête réel (fiche locale, sans base).
      header={params.draw === '1' || params.zoom === '1' ? undefined : <LobbyQuizTitle quiz={DEMO_CATALOG[0]} />}
      initialDisplayOptionsOpen={params.display === '1'}
      initialInviteOpen={params.invite === '1'}
      initialProfileOpen={params.profile === '1'}
      initialTeamsOpen={params.page === 'teams'}
      initialSettingsOpen={params.settings === '1'}
    />
  );
}

// &late=N : les N derniers joueurs perdent leur équipe (arrivés après le tirage).
function withLateJoiners(session: Session, count: number): Session {
  const ids = Object.keys(session.players)
  const late = new Set(ids.slice(Math.max(0, ids.length - count)))
  const players = Object.fromEntries(ids.map((id) => [id, late.has(id) ? { ...session.players[id], team: undefined } : session.players[id]]))
  return { ...session, players }
}
