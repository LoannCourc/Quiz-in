import { appStoreUrl, downloadStoresFor, googlePlayUrl } from '../../shared/appDownload';
import { describe, expect, it } from 'vitest';

const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Version/18.1 Mobile/15E148 Safari/604.1';
const IPAD_AS_MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.1 Safari/605.1.15';
const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36';

describe('carte « Ça t’a plu ? » : store selon l’appareil', () => {
  it('Android : Google Play seul', () => expect(downloadStoresFor(ANDROID, 5)).toEqual(['googlePlay']));
  it('iPhone : App Store seul', () => expect(downloadStoresFor(IPHONE, 5)).toEqual(['appStore']));
  it('iPad (se présente comme un Mac tactile) : App Store seul', () => expect(downloadStoresFor(IPAD_AS_MAC, 5)).toEqual(['appStore']));
  it('Mac sans écran tactile : les deux', () => expect(downloadStoresFor(IPAD_AS_MAC, 0)).toEqual(['googlePlay', 'appStore']));
  it('ordinateur : les deux', () => expect(downloadStoresFor(WINDOWS, 0)).toEqual(['googlePlay', 'appStore']));
  it('navigateur inconnu : les deux', () => expect(downloadStoresFor('', 0)).toEqual(['googlePlay', 'appStore']));
});

describe('liens des stores', () => {
  it('Google Play porte la source « fin-de-partie »', () => {
    const url = new URL(googlePlayUrl('fin-de-partie'));
    expect(url.searchParams.get('id')).toBe('com.herocorp.quizin');
    expect(url.searchParams.get('referrer')).toBe('utm_source=fin-de-partie&utm_medium=site-joueurs');
  });
  it('App Store sans jeton : fiche simple', () => {
    expect(appStoreUrl('fin-de-partie', null)).toBe('https://apps.apple.com/fr/app/id6820975402');
  });
  it('App Store avec jeton : lien de campagne', () => {
    expect(appStoreUrl('fin-de-partie', '123456')).toBe('https://apps.apple.com/fr/app/id6820975402?pt=123456&ct=fin-de-partie&mt=8');
  });
});
