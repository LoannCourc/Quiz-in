import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';

import { APP_LINK_SOURCES, appLinkUrl, downloadStoresFor, END_APP_CARD_MAX_PLAYERS, showsEndAppCard } from '../../shared/appDownload';
import { describe, expect, it } from 'vitest';

const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Version/18.1 Mobile/15E148 Safari/604.1';
const IPAD_AS_MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.1 Safari/605.1.15';
const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36';

describe('carte de fin du téléphone : store selon l’appareil', () => {
  it('Android : Google Play seul', () => expect(downloadStoresFor(ANDROID, 5)).toEqual(['googlePlay']));
  it('iPhone : App Store seul', () => expect(downloadStoresFor(IPHONE, 5)).toEqual(['appStore']));
  it('iPad (se présente comme un Mac tactile) : App Store seul', () => expect(downloadStoresFor(IPAD_AS_MAC, 5)).toEqual(['appStore']));
  it('Mac sans écran tactile : les deux', () => expect(downloadStoresFor(IPAD_AS_MAC, 0)).toEqual(['googlePlay', 'appStore']));
  it('ordinateur : les deux', () => expect(downloadStoresFor(WINDOWS, 0)).toEqual(['googlePlay', 'appStore']));
  it('navigateur inconnu : les deux', () => expect(downloadStoresFor('', 0)).toEqual(['googlePlay', 'appStore']));
});

describe('liens vers la page /app', () => {
  it('carte du téléphone : source « fin-de-partie » et store choisi', () => {
    expect(appLinkUrl(APP_LINK_SOURCES.phoneEndCard, 'appStore')).toBe('https://quizin-play.web.app/app?src=fin-de-partie&store=appStore');
  });
  it('QR code de la TV : source « tv-fin », store déduit par la page', () => {
    expect(appLinkUrl(APP_LINK_SOURCES.tvEndCard)).toBe('https://quizin-play.web.app/app?src=tv-fin');
  });
});

describe('carte de fin de la TV', () => {
  it(`affichée jusqu’à ${END_APP_CARD_MAX_PLAYERS} joueurs, jamais au-delà`, () => {
    expect(showsEndAppCard(2)).toBe(true);
    expect(showsEndAppCard(12)).toBe(true);
    expect(showsEndAppCard(13)).toBe(false);
  });
});

// Script de la page app/public/app.html, exécuté tel quel (sans document : rien n'est redirigé).
interface AppLinksPage {
  APP_STORE_PROVIDER_TOKEN: string | null;
  sourceFrom(search: string): string;
  targetStore(search: string, userAgent: string, maxTouchPoints: number): string | null;
  googlePlayUrl(source: string): string;
  appStoreUrl(source: string, providerToken: string | null): string;
}

function loadPage(): AppLinksPage {
  const html = readFileSync(join(__dirname, '../../app/public/app.html'), 'utf8');
  const script = /<script id="app-links">([\s\S]*?)<\/script>/.exec(html)?.[1];
  if (!script) throw new Error('script app-links introuvable');
  const context = { URLSearchParams } as unknown as AppLinksPage;
  runInNewContext(script, context);
  return context;
}

describe('page /app : redirection vers le store', () => {
  const page = loadPage();

  it('Android → Google Play, iPhone et iPad → App Store, ordinateur → les deux boutons', () => {
    expect(page.targetStore('?src=tv-fin', ANDROID, 5)).toBe('googlePlay');
    expect(page.targetStore('?src=tv-fin', IPHONE, 5)).toBe('appStore');
    expect(page.targetStore('?src=tv-fin', IPAD_AS_MAC, 5)).toBe('appStore');
    expect(page.targetStore('?src=tv-fin', WINDOWS, 0)).toBeNull();
  });
  it('store imposé par la carte du téléphone, même sur ordinateur', () => {
    expect(page.targetStore('?src=fin-de-partie&store=appStore', WINDOWS, 0)).toBe('appStore');
    expect(page.targetStore('?store=autre', WINDOWS, 0)).toBeNull();
  });
  it('source : lue dans l’adresse, « direct » si absente ou invalide', () => {
    expect(page.sourceFrom('?src=tv-fin')).toBe('tv-fin');
    expect(page.sourceFrom('')).toBe('direct');
    expect(page.sourceFrom('?src=<script>')).toBe('direct');
  });
  it('Google Play porte la source dans referrer', () => {
    const url = new URL(page.googlePlayUrl('tv-fin'));
    expect(url.searchParams.get('id')).toBe('com.herocorp.quizin');
    expect(url.searchParams.get('referrer')).toBe('utm_source=tv-fin&utm_medium=quizin');
  });
  it('App Store : fiche simple sans jeton, lien de campagne avec jeton', () => {
    expect(page.appStoreUrl('tv-fin', null)).toBe('https://apps.apple.com/fr/app/id6820975402');
    expect(page.appStoreUrl('tv-fin', '123456')).toBe('https://apps.apple.com/fr/app/id6820975402?pt=123456&ct=tv-fin&mt=8');
  });
  it('jeton App Store : null ou texte non vide', () => {
    expect(page.APP_STORE_PROVIDER_TOKEN === null || (typeof page.APP_STORE_PROVIDER_TOKEN === 'string' && page.APP_STORE_PROVIDER_TOKEN.trim() !== '')).toBe(true);
  });
  it('identifiants des stores identiques à shared/constants.ts', async () => {
    const { ANDROID_PACKAGE, IOS_APP_STORE_ID } = await import('../../shared/constants');
    expect(page.googlePlayUrl('x')).toContain(`id=${ANDROID_PACKAGE}`);
    expect(page.appStoreUrl('x', null)).toContain(`id${IOS_APP_STORE_ID}`);
  });
});
