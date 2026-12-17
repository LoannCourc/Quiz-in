/// <reference types="vite/client" />

// Variables lues dans receiver/.env (voir .env.example).
interface ImportMetaEnv {
  readonly VITE_FIREBASE_API_KEY?: string
  readonly VITE_FIREBASE_AUTH_DOMAIN?: string
  readonly VITE_FIREBASE_DATABASE_URL?: string
  readonly VITE_FIREBASE_PROJECT_ID?: string
  readonly VITE_FIREBASE_STORAGE_BUCKET?: string
  readonly VITE_FIREBASE_MESSAGING_SENDER_ID?: string
  readonly VITE_FIREBASE_APP_ID?: string
  // Développement : « 1 » branche la TV sur les émulateurs locaux (lib/firebase.ts).
  readonly VITE_FIREBASE_EMULATOR?: string
  // Canal d'essai de Blur : « 1 » ajoute au build la partie d'essai et ses images (vite.config.ts, ZoomTrialSlot).
  readonly VITE_BLUR_ESSAI?: string
  // TV d'essai du projet de test : « 1 », écrit par scripts/test-project/blur.mjs (shared/testSites.ts).
  readonly VITE_TEST_SITES?: string
  // Développement : site des joueurs servi par le PC (src/config.ts).
  readonly VITE_PLAYERS_SITE_URL?: string
}

// Version de la TV (vite.config.ts) : heure de construction (ISO) et commit.
declare const __BUILD_TIME__: string
declare const __BUILD_COMMIT__: string

interface ImportMeta {
  readonly env: ImportMetaEnv
}
