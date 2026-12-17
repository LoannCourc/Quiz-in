// Constantes de jeu issues de la spec (sections 5 et 6), ajustables après les tests.
import type { AnswerMode, AudioSourceId, PosterPalette, QuizAudience, SessionSettings } from './types';

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 20;
// Lobby : un joueur déconnecté depuis plus longtemps est retiré par l'hôte (joueur fantôme).
export const LOBBY_GHOST_GRACE_MS = 30_000;
export const QUESTIONS_PER_GAME = 10;
// Partie courte proposée en développement seulement (tests manuels).
export const DEV_SHORT_GAME_QUESTIONS = 3;
export const CHOICE_COUNT = 4;

// Catalogue de l'hôte (spec 4.1 et 7).
export const QUIZ_DESCRIPTION_MAX_LENGTH = 160;
export const FEATURED_QUIZ_COUNT = 10;
export const NEW_QUIZ_COUNT = 10;
export const QUIZ_AUDIENCES: readonly QuizAudience[] = ['all', 'kids', 'experts'];
export const POSTER_PALETTES: readonly PosterPalette[] = ['pink', 'blue', 'green', 'orange', 'red', 'cyan', 'violet', 'gold'];

// Durées en secondes.
export const STARTING_DURATION_S = 3;
// Bluff : écriture d'une fausse réponse (une phrase).
export const QUESTION_DURATION_S: Record<AnswerMode, number> = { choice: 20, free: 30, bluff: 75, draw: 75 };
export const ALL_ANSWERED_DELAY_S = 2;
// Bluff : durée de base (la vraie réponse), plus le retournement des fausses propositions (revealDurationS).
// Dessine-moi (spec 19) : essais par manche, écart minimal entre deux essais, longueur d'un essai.
// Limite anti-abus, jamais affichée au joueur (même valeur écrite en dur dans database.rules.json).
export const DRAW_MAX_GUESSES = 30;
export const DRAW_GUESS_MIN_INTERVAL_MS = 1_500;
// Derniers mots tirés sur le téléphone de l'hôte, évités tant qu'il reste assez d'autres mots.
export const DRAW_WORD_HISTORY_SIZE = 200;
export const DRAW_GUESS_MAX_LENGTH = 40;
// Points : devineur de 1 000 (tout de suite) à 200 (dernière seconde du chrono) ; dessinateur 1 000 au plus.
export const DRAW_GUESS_MAX_POINTS = 1_000;
export const DRAW_GUESS_MIN_POINTS = 200;
export const DRAW_DRAWER_MAX_POINTS = 1_000;

export const REVEAL_DURATION_S: Record<AnswerMode, number> = { choice: 6, free: 6, bluff: 4, draw: 6 };
export const SCORES_DURATION_S = 5;
// Fin du classement : annonce plein écran de la question suivante (comprise dans SCORES_DURATION_S).
export const NEXT_QUESTION_ANNOUNCE_MS = 1_500;
// Hôte absent (coupure) : au-delà, joueurs ou TV suppriment la partie (spec 6.6).
// Même valeur écrite en dur dans database.rules.json (300000 ms), vérifiée par les tests des règles.
export const HOST_DISCONNECT_TIMEOUT_S = 300;
// Marge avant la révélation, après la fin du chrono : laisse arriver les dernières réponses
// (les règles acceptent submittedAt jusqu'à phaseEndsAt + 1 000 ms).
export const REVEAL_GRACE_MS = 1200;
// Durée maximale d'attente d'une transition de l'hôte avant de relâcher son verrou (écriture en attente).
export const TRANSITION_LOCK_MAX_MS = 10_000;
// Joueurs et TV : phase considérée comme bloquée (« En attente de l'hôte… ») au-delà de cette
// marge après phaseEndsAt sans changement de phase (l'hôte avance normalement bien avant).
export const STALE_PHASE_MARGIN_MS = 5_000;

// Points : bonne réponse, plus bonus de rapidité jusqu'à MAX_SPEED_BONUS_POINTS. Blind test « both »
// en Réponse libre : la moitié pour le titre, la moitié pour l'artiste.
export const CORRECT_ANSWER_POINTS = 100;
export const MAX_SPEED_BONUS_POINTS = 100;

export const SCORES_TOP_COUNT = 5;

// TV, Pas à pas : le bandeau « L’hôte doit passer à la suite » apparaît après ce délai sans action de l'hôte.
export const HOST_WAIT_BANNER_DELAY_MS = 20_000;

// Groupe (équipes) : à partir de 4 joueurs, 2 à 4 équipes, au moins 2 joueurs par équipe.
export const MIN_TEAM_GAME_PLAYERS = 4;
export const MIN_TEAMS = 2;
export const MAX_TEAMS = 4;
export const MIN_TEAM_SIZE = 2;

// Réglages proposés par défaut sur la fiche d'un quiz. Pas à pas par défaut (retour du test fermé) : l'hôte
// choisit l'option « Automatique » pour que les questions s'enchaînent seules (spec 5.1).
export const DEFAULT_SESSION_SETTINGS: SessionSettings = {
  answerMode: 'choice',
  speedBonus: true,
  control: false,
  teams: false,
  stepByStep: true,
  suspense: false,
};

// Réponse libre : une faute de frappe tolérée si la réponse attendue a au moins ce nombre de lettres,
// deux à partir de TYPO_TOLERANCE_TWO_MIN_LETTERS (spec 6.3).
export const TYPO_TOLERANCE_MIN_LETTERS = 5;
export const TYPO_TOLERANCE_TWO_MIN_LETTERS = 10;
// Réponse « proche » (à vérifier par l'hôte) : au moins ce nombre de lettres pour une réponse contenue
// dans l'autre (« Hallyday » pour « Johnny Hallyday »).
export const CLOSE_ANSWER_MIN_LETTERS = 3;
// Longueur maximale d'une saisie (chaque champ), identique à database.rules.json.
export const FREE_ANSWER_MAX_LENGTH = 60;
// Révélation en Réponse libre : groupes de réponses publiés pour la TV, les plus nombreux d'abord.
export const FREE_ANSWER_GROUPS_MAX = 8;
// Texte affiché à la place d'une réponse filtrée (mot interdit) ou masquée par l'hôte.
export const HIDDEN_ANSWER_TEXT = '•••';
// Estimation de la durée d'une validation par l'hôte (Contrôle), pour la durée affichée sur la fiche.
export const VALIDATION_ESTIMATE_S = 15;

// Bluff (spec 16) : vote sans minuteur (il se termine quand tous les joueurs connectés ont voté, ou
// par « Clore le vote » de l'hôte) ; durée moyenne estimée pour la fiche du quiz. Révélation allongée
// de 2 s par fausse proposition.
export const BLUFF_VOTE_ESTIMATE_S = 30;
// Révélation : une fausse proposition retournée toutes les 2 s jusqu'à 6, toutes les 0,4 s à partir de 12,
// entre les deux de plus en plus vite ; jamais plus de 12 s de retournements (bluffRevealStepMs).
export const BLUFF_REVEAL_SLOW_STEP_MS = 2_000;
export const BLUFF_REVEAL_FAST_STEP_MS = 400;
export const BLUFF_REVEAL_SLOW_MAX = 6;
export const BLUFF_REVEAL_FAST_MIN = 12;
export const BLUFF_REVEAL_FLIPS_MAX_MS = 12_000;
// Longueur maximale d'une proposition, d'une vraie réponse et d'un leurre : des phrases (identique à
// database.rules.json), et essais au plus quand une
// proposition est refusée (même valeur écrite en dur dans database.rules.json).
export const BLUFF_MAX_LENGTH = 100;
// Écran du vote : style de la vraie réponse et des leurres. 'clean' : sans faute ; 'light' : fautes légères, comme les
// propositions de la manche (majuscule, accents, point final ; shared/bluffStyle.ts), à partir de 2 propositions.
export const BLUFF_ANSWER_STYLE_LEVEL: 'clean' | 'light' = 'light';
export const BLUFF_STYLE_MIN_SAMPLES = 2;
export const BLUFF_MAX_ATTEMPTS = 3;
// Choix visés au vote (leurres ajoutés tant qu'il en manque), et choix votables garantis à chaque joueur
// (hors sa propre proposition).
export const BLUFF_TARGET_CHOICES = 6;
export const BLUFF_MIN_VOTABLE = 3;
// Leurres d'une question, écrits dans content/.
export const BLUFF_MIN_DECOYS = 2;
export const BLUFF_MAX_DECOYS = 3;
// Points : vote pour la vraie réponse, et chaque joueur piégé par sa proposition (pas de bonus de rapidité).
export const BLUFF_TRUTH_POINTS = 500;
export const BLUFF_TRAP_POINTS = 750;

export const PLAYER_NAME_MIN_LENGTH = 2;
export const PLAYER_NAME_MAX_LENGTH = 12;
// Limites de contenu, identiques aux règles de validation de database.rules.json.
export const QUESTION_TEXT_MAX_LENGTH = 140;
export const OPTION_TEXT_MAX_LENGTH = 80;
export const EXPLANATION_MAX_LENGTH = 300;
export const QUESTION_TIME_LIMIT_MAX_S = 300;

// Code de salle sans caractères ambigus (ni O/0, ni I/1).
export const ROOM_CODE_LENGTH = 4;
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
// Codes tirés au plus à la création d'une partie, si les précédents sont déjà pris.
export const ROOM_CODE_MAX_ATTEMPTS = 5;
// Création d'une partie : délai d'attente de chaque accès à Firebase (hors ligne, une écriture ne répond jamais).
export const CREATE_GAME_TIMEOUT_MS = 10_000;
// Création refusée alors que le code est libre : jeton rafraîchi, puis ce délai avant un seul nouvel essai
// (la connexion à la base reprend le bon compte ; 500 ms suffisaient sur l'émulateur, marge pour le réseau mobile).
export const AUTH_RETRY_DELAY_MS = 1_000;

export const SESSION_TTL_HOURS = 24;

// Site Firebase Hosting des joueurs (cible « players » dans .firebaserc). Le QR code du lobby
// pointe vers `${PLAYERS_SITE_URL}/join/CODE` (spec 6.6).
export const PLAYERS_SITE_URL = 'https://quizin-play.web.app';
// Politique de confidentialité (page statique du site des joueurs ; adresse donnée aux stores).
export const PRIVACY_URL = `${PLAYERS_SITE_URL}/confidentialite`;

// Site vitrine (cible « site ») : lien partagé par « Partager l’app » (badge Partager).
export const SHOWCASE_SITE_URL = 'https://quizin-site.web.app';
// Comptes de Quiz'in sur les réseaux (fenêtre « Quiz'in te plaît ? ») : adresses https, ouvertes dans l'app du
// réseau si elle est installée (lien universel), sinon dans le navigateur.
export const TIKTOK_URL = 'https://www.tiktok.com/@quizin.officiel';
export const INSTAGRAM_URL = 'https://www.instagram.com/quizin.officiel/';
// Fiches des stores (badge Noter) : identifiant App Store de l’app et paquet Android.
export const IOS_APP_STORE_ID = '6820975402';
export const ANDROID_PACKAGE = 'com.herocorp.quizin';

// Site Firebase Hosting du récepteur TV (cible « tv ») : il affiche la partie de `?code=CODE`.
export const RECEIVER_SITE_URL = 'https://quiz-in-7dbd6.web.app';
export const RECEIVER_CODE_PARAM = 'code';

// Seuils de la difficulté moyenne d'un quiz : en dessous = Facile, jusqu'à = Moyen, au-delà = Difficile.
export const DIFFICULTY_EASY_MAX = 1.67;
export const DIFFICULTY_MEDIUM_MAX = 2.33;

// Blind test (spec 15) : extrait joué par la TV, pris dans la preview de 30 s de la source audio.
export const AUDIO_SOURCES: readonly AudioSourceId[] = ['deezer'];
export const AUDIO_PREVIEW_S = 30;
// L'extrait joue pendant tout le timer de la question : début + timer ≤ AUDIO_PREVIEW_S. Avec le timer
// des Choix multiples (20 s), le début se choisit entre 0 et 10 s.
export const AUDIO_EXTRACT_START_S = 0;
// Les adresses des extraits expirent (Deezer : environ 15 min) : l'hôte renouvelle toute adresse à
// laquelle il reste moins de AUDIO_URL_MIN_VALIDITY_MS, en vérifiant toutes les AUDIO_URL_REFRESH_INTERVAL_MS.
export const AUDIO_URL_MIN_VALIDITY_MS = 5 * 60_000;
export const AUDIO_URL_REFRESH_INTERVAL_MS = 60_000;
// Adresse d'un extrait publiée dans la session : https et 2 048 caractères au plus (règle de la base
// currentQuestion/audio/url et nextAudio/url). Une adresse gardée (music.previewUrl) suit la même limite.
export const AUDIO_URL_MAX_LENGTH = 2048;
// Réglage à distance de la façon d'obtenir les extraits (console Firebase seulement, lu par l'hôte) : absent
// ou « deezer », l'hôte demande l'adresse à la source du morceau (comportement d'origine) ; « stored », il
// prend d'abord l'adresse gardée avec le morceau (music.previewUrl), avec repli sur la source. Voir
// shared/audioResolution.ts.
export const AUDIO_SOURCE_SETTING_PATH = 'config/audioSource';
// Fin de l'extrait à la fin de son timing (20 s ou 30 s), fondus en cosinus joués par la rampe native du
// moteur audio de la TV :
// - tout le monde a répondu avant la fin du chrono : l'extrait continue, puis s'éteint sur ses
//   AUDIO_TAIL_FADE_MS dernières millisecondes (réponses plus tardives : fondu sur le temps qui reste) ;
// - chrono allé au bout : fondu court AUDIO_END_FADE_MS, juste pour éviter le clic.
export const AUDIO_TAIL_FADE_MS = 5_000;
export const AUDIO_END_FADE_MS = 400;
// La musique qui prend le relais (salon, jeu) entre en fondu, juste après la fin de l'extrait.
export const AUDIO_TAIL_MUSIC_FADE_IN_MS = 2_000;
// Volume de l'extrait quand il continue après la question (tout le monde a répondu avant la fin du chrono) :
// 1 = inchangé. Prévu pour une baisse de volume réglable plus tard.
export const AUDIO_TAIL_VOLUME = 1;
// Fondus courts du lecteur de la TV : entrée au démarrage, sortie quand l'extrait est coupé par un
// changement d'étape (question suivante, pause…), jamais de coupure sèche (elle produit un clic ou une
// bouffée de son sur certaines TV).
export const AUDIO_FADE_IN_MS = 80;
export const AUDIO_STOP_FADE_MS = 150;
// Interrupteur à distance du blind test : absent ou false = désactivé (modifiable dans la console seulement).
// blindTestV2Enabled depuis la refonte de novembre 2026 (lot BT-8) : les apps 1.0.1 et 1.1.0 lisent l'ancien
// config/blindTestEnabled, qui reste à false pour toujours : elles rejettent les questions de difficulté 4
// (« Impossible » : 0 question jouable, « Tous niveaux » : 8 sur 10) et gardent donc le blind test fermé (« Bientôt »).
export const BLIND_TEST_ENABLED_PATH = 'config/blindTestV2Enabled';
// Interrupteur à distance de Dessine-moi : absent ou true, le jeu est ouvert ; false (console Firebase),
// la tuile passe en « Bientôt » sans nouvelle version de l'app.
export const DRAW_ENABLED_PATH = 'config/drawEnabled';
// Interrupteur à distance du jeu d'image dézoomée (spec 23) : ouvert seulement s'il vaut true.
export const ZOOM_ENABLED_PATH = 'config/zoomEnabled';
// Mise à jour disponible (spec 21) : { android, ios }, chacun { latest, minimum, storeUrl, enabled }, console seulement.
export const APP_VERSION_PATH = 'config/appVersion';

// Modes de réponse connus de cette version (liste exhaustive par le typage). Un site des joueurs resté
// ouvert depuis une version plus ancienne ne connaît pas un mode récent : il demande de recharger la page
// au lieu d'afficher un écran de jeu faux.
const KNOWN_ANSWER_MODES: Record<AnswerMode, true> = { free: true, choice: true, bluff: true, draw: true }

export function isKnownAnswerMode(mode: unknown): mode is AnswerMode {
  return typeof mode === 'string' && Object.prototype.hasOwnProperty.call(KNOWN_ANSWER_MODES, mode)
}
