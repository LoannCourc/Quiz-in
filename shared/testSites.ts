import { PLAYERS_SITE_URL, RECEIVER_SITE_URL } from './constants'

// Essais sans serveur sur le PC (docs/essai-famille-blur.md) : la TV et le site des joueurs sont servis par le projet
// Firebase de test. Mêmes noms dans scripts/test-project/testProject.mjs (égalité vérifiée par un test).
export const TEST_PROJECT = 'quiz-in-test'

export interface SiteUrls {
  players: string
  receiver: string
}

const PRODUCTION_SITES: SiteUrls = { players: PLAYERS_SITE_URL, receiver: RECEIVER_SITE_URL }
const TEST_SITES: SiteUrls = { players: 'https://quiz-in-test-joueurs.web.app', receiver: 'https://quiz-in-test.web.app' }

// Il faut les deux, écrits par les scripts d'essai : la base du projet de test ET le réglage TEST_SITES=1. Dans tous
// les autres cas, adresses de production.
export function usesTestSites(projectId: string | undefined, testSites: string | undefined): boolean {
  return projectId === TEST_PROJECT && testSites === '1'
}

export function siteUrls(projectId: string | undefined, testSites: string | undefined): SiteUrls {
  return usesTestSites(projectId, testSites) ? TEST_SITES : PRODUCTION_SITES
}
