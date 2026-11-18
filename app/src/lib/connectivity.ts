import { createConnectivityMonitor, type ProbeOutcome } from '@shared/connectivity';
import { getApp } from 'firebase/app';
import { get, onValue, ref } from 'firebase/database';
import { AppState, Linking, Platform } from 'react-native';

import { db } from './firebase';

// Réseau de l'app, sans dépendance : état de la connexion à la base, plus un petit appel réel au serveur de la base.
// Toute réponse HTTP, même un refus (la racine n'est pas lisible), prouve que l'internet passe ; une erreur ou un délai
// dépassé, non : un Wi-Fi sans internet ou un portail captif échoue (adresse https de Firebase).
const PROBE_TIMEOUT_MS = 6_000;
// Lecture par le canal de la base (celui de la partie) : un nœud jamais écouté ailleurs, sinon la base répondrait depuis
// sa copie locale sans rien demander au serveur. Il n'existe pas : la réponse est vide, seule compte son arrivée.
const DB_PROBE_PATH = 'config/connectivityProbe';
const DB_PROBE_TIMEOUT_MS = 5_000;

const errorReason = (error: unknown): string => (error instanceof Error ? `${error.name} : ${error.message}` : String(error));

async function probeServer(): Promise<ProbeOutcome> {
  const url = getApp().options.databaseURL;
  if (!url) return true;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS);
  try {
    // Web : no-cors, la réponse n'a pas besoin d'être lue, seule compte son arrivée.
    await fetch(`${url}/.json?shallow=true`, { cache: 'no-store', signal: controller.signal, ...(Platform.OS === 'web' ? { mode: 'no-cors' as const } : null) });
    return true;
  } catch (error) {
    return controller.signal.aborted ? `appel : délai de ${PROBE_TIMEOUT_MS / 1000} s` : `appel : ${errorReason(error)}`;
  } finally {
    clearTimeout(timer);
  }
}

// Une seule lecture à la fois : sans réponse, une lecture reste en attente dans la base jusqu'à la reconnexion ; après
// le délai, la vérification suivante attend la même au lieu d'en empiler une autre.
let pendingRead: Promise<ProbeOutcome> | null = null;

function probeDatabase(): Promise<ProbeOutcome> {
  pendingRead ??= get(ref(db, DB_PROBE_PATH))
    .then(
      (): ProbeOutcome => true,
      // Un refus des règles (avant la connexion anonyme) prouve aussi que le serveur répond.
      (error: unknown): ProbeOutcome => (errorReason(error).includes('permission_denied') ? true : `base : ${errorReason(error)}`),
    )
    .finally(() => {
      pendingRead = null;
    });
  const read = pendingRead;
  return new Promise<ProbeOutcome>((resolve) => {
    const timer = setTimeout(() => resolve(`base : délai de ${DB_PROBE_TIMEOUT_MS / 1000} s`), DB_PROBE_TIMEOUT_MS);
    void read.then(resolve).finally(() => clearTimeout(timer));
  });
}

let isOnline = true;
let listeners: (() => void)[] = [];

const monitor = createConnectivityMonitor({
  probe: probeServer,
  dbProbe: probeDatabase,
  // Lignes [réseau] : console Metro, et `adb logcat -s ReactNativeJS` sur un build publié.
  log: (message) => console.info(`[réseau] ${message}`),
  onChange: (value) => {
    isOnline = value;
    listeners.forEach((listener) => listener());
  },
});

let stopWatching: (() => void) | null = null;

function startWatching(): () => void {
  monitor.start();
  const offConnected = onValue(ref(db, '.info/connected'), (snapshot) => monitor.connectedChanged(snapshot.val() === true));
  const appState = AppState.addEventListener('change', (state) => {
    if (state === 'active') monitor.checkNow();
  });
  return () => {
    offConnected();
    appState.remove();
    monitor.stop();
  };
}

// useSyncExternalStore : la surveillance tourne tant qu'un écran écoute.
export function subscribeConnectivity(listener: () => void): () => void {
  listeners = [...listeners, listener];
  stopWatching ??= startWatching();
  return () => {
    listeners = listeners.filter((other) => other !== listener);
    if (listeners.length === 0) {
      stopWatching?.();
      stopWatching = null;
    }
  };
}

export const getIsOnline = (): boolean => isOnline;
export const retryConnection = (): Promise<boolean> => monitor.retry();

// Le site des joueurs ne peut pas ouvrir les réglages du téléphone : lien masqué.
export const canOpenNetworkSettings = Platform.OS === 'android' || Platform.OS === 'ios';

// Android : réglages réseau ; iOS : seule la page de l'app est permise par le système.
export async function openNetworkSettings(): Promise<void> {
  try {
    if (Platform.OS === 'android') await Linking.sendIntent('android.settings.WIRELESS_SETTINGS');
    else await Linking.openSettings();
  } catch {
    await Linking.openSettings().catch(() => undefined);
  }
}
