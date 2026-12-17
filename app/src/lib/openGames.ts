import type { BadgeGame } from '@shared/badges';
import { BLIND_TEST_ENABLED_PATH, DRAW_ENABLED_PATH, ZOOM_ENABLED_PATH } from '@shared/constants';
import { withTimeout } from '@shared/gameCreation';
import { openGamesOf } from '@shared/quizCatalog';
import { get, ref } from 'firebase/database';

import { db } from './firebase';

const READ_TIMEOUT_MS = 5_000;

// Interrupteur lu une fois ; null si illisible (réseau, délai).
async function readSwitch(path: string): Promise<unknown> {
  try {
    return (await withTimeout(get(ref(db, path)), READ_TIMEOUT_MS)).val();
  } catch {
    return null;
  }
}

// Jeux ouverts aujourd'hui (badge Touche-à-tout), mêmes règles que l'accueil.
export async function readOpenGames(): Promise<BadgeGame[]> {
  const [blindTest, draw, zoom] = await Promise.all([BLIND_TEST_ENABLED_PATH, DRAW_ENABLED_PATH, ZOOM_ENABLED_PATH].map(readSwitch));
  return openGamesOf({ blindTest, draw, zoom });
}
