import type { PublicSession, Session } from './types'

// Champs publics de sessions/{code}, lus un par un par les joueurs et la TV (les règles interdisent
// de lire la session d'un bloc : answers est réservé à l'hôte). Une seule liste pour tous : un champ
// ajouté à PublicSession sans être listé ici est une erreur de typage, jamais un oubli d'un côté.
const PUBLIC_FIELD_SET: Record<keyof PublicSession, true> = {
  hostUid: true,
  quizId: true,
  status: true,
  settings: true,
  currentIndex: true,
  questionCount: true,
  phaseStartedAt: true,
  phaseEndsAt: true,
  pausedFrom: true,
  remainingMs: true,
  hostLeftAt: true,
  currentQuestion: true,
  reveal: true,
  players: true,
  answeredBy: true,
  teams: true,
  teamPoints: true,
  teamPresence: true,
  teamDrawAt: true,
  teamsValidatedAt: true,
  bluffedBy: true,
  votedBy: true,
  bluffHidden: true,
  sound: true,
  tvPresence: true,
  drawTurn: true,
  drawing: true,
  drawFound: true,
  nextGameAt: true,
  cancelledImages: true,
}

export type PublicField = keyof PublicSession

export const PUBLIC_SESSION_FIELDS = Object.keys(PUBLIC_FIELD_SET) as readonly PublicField[]

// Champs lus par la TV seule, en plus des champs publics : réservés par les règles à la TV présente
// (sessions/{code}/tvPresence/{uid}) et à l'hôte. La TV ne s'y abonne qu'après avoir écrit sa présence, et
// ignore un refus (règles pas encore déployées, présence perdue) : ces champs sont des bonus.
export const TV_SESSION_FIELDS = ['nextAudio', 'tvImages'] as const satisfies readonly (keyof Session)[]

// La base ne stocke pas les objets vides : players (personne n'a rejoint) et reveal.stats (Dessine-moi,
// Réponse libre sans réponse…) manquent à la lecture. Toute session lue dans la base (TV, joueurs, hôte,
// moteur) passe par ici avant usage.
export function withStoredDefaults<T extends Pick<PublicSession, 'players' | 'reveal'>>(raw: T): T {
  const reveal = raw.reveal && { ...raw.reveal, stats: raw.reveal.stats ?? {} }
  return { ...raw, players: raw.players ?? {}, reveal }
}

// Session publique assemblée à partir des champs lus un par un (TV et joueurs). null : pas de status,
// la partie n'existe pas. La forme est garantie par les règles de validation de la base. Tous les champs
// reçus sont gardés tels quels (players/{id}/streak compris).
export function toPublicSession(values: Partial<Record<PublicField, unknown>>): PublicSession | null {
  if (values.status == null) return null
  return withStoredDefaults(values as PublicSession)
}
