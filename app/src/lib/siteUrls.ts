import { siteUrls, usesTestSites } from '@shared/testSites';

// Adresses de la TV et du site des joueurs : production, sauf dans l'APK d'essai (shared/testSites.ts).
// Expo n'injecte une variable EXPO_PUBLIC_* que si elle est lue en toutes lettres.
const projectId = process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID;
const testSites = process.env.EXPO_PUBLIC_TEST_SITES;

export const SITE_URLS = siteUrls(projectId, testSites);
export const IS_TEST_APP = usesTestSites(projectId, testSites);
