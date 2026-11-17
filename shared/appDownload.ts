import { ANDROID_PACKAGE, IOS_APP_STORE_ID } from './constants';

// Carte « Ça t’a plu ? » de fin de partie (site des joueurs) : quel store proposer et avec quel lien.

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

// Étiquette de source des téléchargements venus de la carte (rapports d'acquisition de la Play Console).
export const END_CARD_SOURCE = 'fin-de-partie';

// Jeton de fournisseur (`pt`) d'un lien de campagne créé dans App Store Connect ; null tant qu'il n'existe
// pas : le lien reste celui de la fiche, sans campagne.
export const APP_STORE_PROVIDER_TOKEN: string | null = null;

export function googlePlayUrl(source: string): string {
  const referrer = encodeURIComponent(`utm_source=${source}&utm_medium=site-joueurs`);
  return `https://play.google.com/store/apps/details?id=${ANDROID_PACKAGE}&referrer=${referrer}`;
}

export function appStoreUrl(campaign: string, providerToken: string | null): string {
  const base = `https://apps.apple.com/fr/app/id${IOS_APP_STORE_ID}`;
  return providerToken ? `${base}?pt=${encodeURIComponent(providerToken)}&ct=${encodeURIComponent(campaign)}&mt=8` : base;
}

export function storeUrl(store: AppStore): string {
  return store === 'googlePlay' ? googlePlayUrl(END_CARD_SOURCE) : appStoreUrl(END_CARD_SOURCE, APP_STORE_PROVIDER_TOKEN);
}
