import { siteUrls } from '@shared/testSites'

// Développement seulement : VITE_PLAYERS_SITE_URL (receiver/.env.test) fait pointer le QR code vers le site des joueurs
// servi par le PC (docs/essai-famille-blur.md). Jamais dans le bundle publié : production, sauf dans la TV d'essai
// construite pour le projet de test (shared/testSites.ts).
const playersSiteUrl: string = (import.meta.env.DEV && import.meta.env.VITE_PLAYERS_SITE_URL) || siteUrls(import.meta.env.VITE_FIREBASE_PROJECT_ID, import.meta.env.VITE_TEST_SITES).players

// Adresse encodée dans le QR code du lobby (spec 6.6), réglée dans shared/constants.ts.
export const JOIN_URL_BASE = `${playersSiteUrl}/join/`

// Adresse courte affichée à côté du code (« quizin-play.web.app »).
export const PLAYERS_SITE_HOST = new URL(playersSiteUrl).host
