import { PLAYERS_SITE_URL } from './constants';

// Appels à installer l'appli en fin de partie : carte du site des joueurs et carte de la TV. Les deux passent par la
// page de redirection du site des joueurs (`/app`, fichier app/public/app.html), seul endroit où les liens des
// stores sont construits (source de la mesure, jeton de campagne App Store).

export type AppStore = 'googlePlay' | 'appStore';

// iPhone ou iPad d'après le navigateur. iPadOS se présente comme un Mac : reconnu à son écran tactile.
export function isIosUserAgent(userAgent: string, maxTouchPoints: number): boolean {
  return /iPhone|iPad|iPod/.test(userAgent) || (userAgent.includes('Macintosh') && maxTouchPoints > 1);
}

// Un seul store sur un téléphone ou une tablette ; les deux ailleurs (ordinateur, appareil inconnu).
export function downloadStoresFor(userAgent: string, maxTouchPoints: number): AppStore[] {
  if (isIosUserAgent(userAgent, maxTouchPoints)) return ['appStore'];
  if (/Android/i.test(userAgent)) return ['googlePlay'];
  return ['googlePlay', 'appStore'];
}

// Source de chaque appel, transmise aux stores (rapports d'acquisition de la Play Console, campagne App Store).
export const APP_LINK_SOURCES = {
  // Carte « La prochaine soirée, c'est chez toi ? » du site des joueurs.
  phoneEndCard: 'fin-de-partie',
  // QR code de la carte de l'écran de fin de la TV.
  tvEndCard: 'tv-fin',
} as const;

// Adresse de la page de redirection : elle envoie chaque téléphone vers son store ; `store` force le store
// (bouton choisi sur la carte du téléphone), sinon il est déduit de l'appareil (ordinateur : les deux boutons).
export function appLinkUrl(source: string, store?: AppStore): string {
  const params = new URLSearchParams({ src: source });
  if (store) params.set('store', store);
  return `${PLAYERS_SITE_URL}/app?${params.toString()}`;
}

// Carte de l'écran de fin de la TV : en fondu END_APP_CARD_DELAY_MS après que le 1er est posé sur le podium,
// et seulement jusqu'à END_APP_CARD_MAX_PLAYERS joueurs (au-delà, le classement prend la place).
export const END_APP_CARD_DELAY_MS = 6000;
export const END_APP_CARD_MAX_PLAYERS = 12;

export function showsEndAppCard(playerCount: number): boolean {
  return playerCount <= END_APP_CARD_MAX_PLAYERS;
}
