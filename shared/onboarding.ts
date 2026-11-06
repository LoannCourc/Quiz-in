// Tutoriel d'accueil (spec 22) : affiché à la première ouverture de l'app, gardé sur le téléphone seulement.

// Monter ce nombre réaffiche le tutoriel à tout le monde, sans autre code (après une grosse mise à jour).
export const ONBOARDING_VERSION = 1
export const ONBOARDING_STEP_COUNT = 5
// Code affiché par les répliques du salon et de la TV : aucune partie n'existe derrière.
export const ONBOARDING_ROOM_CODE = 'X5WR'
export const ONBOARDING_STORAGE_KEY = 'quizin:onboardingVersion'

// Données laissées par une app d'avant le tutoriel : quelqu'un qui a déjà joué ou créé une partie sur ce téléphone.
export const EXISTING_USER_STORAGE_KEYS = ['quizin:badges', 'quizin:played', 'quizin:playedQuestions', 'quizin:hostedGame'] as const

// Version à laquelle revient un utilisateur d'avant le tutoriel : il n'a pas à voir celle-ci, mais verra les suivantes.
const VERSION_BEFORE_ONBOARDING = 1

export interface OnboardingDecision {
  shouldShow: boolean
  // Version à enregistrer tout de suite, une seule fois (utilisateur d'avant le tutoriel) ; null : rien à écrire.
  versionToSave: number | null
}

// Étape 3 : quatre temps en boucle (environ 14 s). 0 : la fiche, carte des réglages ; 1 : la feuille, choix de la
// réponse ; 2 : la feuille, « Terminé » ; 3 : la fiche, « Choisir ce quiz ».
export const CONFIGURE_BEAT_DURATIONS_MS = [3500, 4500, 3000, 3000] as const

export function nextConfigureBeat(beat: number): number {
  return (beat + 1) % CONFIGURE_BEAT_DURATIONS_MS.length
}

export function isSheetOpenDuringBeat(beat: number): boolean {
  return beat === 1 || beat === 2
}

function storedVersion(raw: string | null): number | null {
  const version = Number(raw)
  return raw !== null && Number.isInteger(version) && version >= 0 ? version : null
}

// Une valeur illisible vaut une valeur absente.
export function onboardingDecision(rawVersion: string | null, hasExistingData: boolean): OnboardingDecision {
  const stored = storedVersion(rawVersion)
  if (stored !== null) return { shouldShow: stored < ONBOARDING_VERSION, versionToSave: null }
  if (!hasExistingData) return { shouldShow: true, versionToSave: null }
  return { shouldShow: VERSION_BEFORE_ONBOARDING < ONBOARDING_VERSION, versionToSave: VERSION_BEFORE_ONBOARDING }
}
