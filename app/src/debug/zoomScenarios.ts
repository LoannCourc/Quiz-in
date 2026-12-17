import { ZOOM_QUESTION_TEXT } from '@shared/zoom';
import { teamStandings } from '@shared/teams';
import type { ImageCredit, Player, PlayerId, PlayerResult, PublicQuestion, PublicSession, Reveal, TeamId } from '@shared/types';

import { parseQuizCatalog, type QuizEntry } from '@shared/quizValidation';

// Parties de Blur de la démo (/debug/player, développement uniquement).
export type ZoomScenarioId =
  | 'zoomStarting'
  | 'zoomQuestion'
  | 'zoomSent'
  | 'zoomRevealCorrect'
  | 'zoomRevealWrong'
  | 'zoomRevealNoAnswer'
  | 'zoomRevealTeams'
  | 'zoomRevealTeamsNone'
  | 'zoomRevealTeamsWrong'
  | 'zoomCancelled'
  | 'zoomScores'
  | 'zoomScoresTeams'
  | 'zoomAnnounce'
  | 'zoomEndTeams';

export const ZOOM_SCENARIO_LABELS: Record<ZoomScenarioId, string> = {
  zoomStarting: 'Blur : démarrage',
  zoomQuestion: 'Blur : question',
  zoomSent: 'Blur : réponse envoyée',
  zoomRevealCorrect: 'Blur : bonne réponse',
  zoomRevealWrong: 'Blur : mauvaise réponse',
  zoomRevealNoAnswer: 'Blur : pas de réponse',
  zoomRevealTeams: 'Blur : révélation en équipes',
  zoomRevealTeamsNone: 'Blur : révélation en équipes, aucune mauvaise lettre',
  zoomRevealTeamsWrong: 'Blur : révélation en équipes, joueur qui s’est trompé',
  zoomCancelled: 'Blur : image annulée',
  zoomScores: 'Blur : classement',
  zoomScoresTeams: 'Blur : classement des équipes',
  zoomAnnounce: 'Blur : annonce de l’image suivante',
  zoomEndTeams: 'Blur : fin en équipes',
};

const QUESTION: PublicQuestion = {
  text: ZOOM_QUESTION_TEXT,
  options: ['Les Coquelicots – Monet', 'La Nuit étoilée – Van Gogh', 'Les Glaneuses – Millet', 'Champ de blé avec cyprès – Van Gogh'],
  difficulty: 2,
  timeLimit: 20,
};

const CREDIT: ImageCredit = {
  title: 'Wheat Field with Cypresses',
  author: 'Vincent van Gogh',
  license: 'CC0-1.0',
  licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
  sourceName: 'The Metropolitan Museum of Art',
  sourceUrl: 'https://www.metmuseum.org/art/collection/search/436535',
  modified: true,
};

export const DEMO_IMAGE_CREDITS: ImageCredit[] = [
  CREDIT,
  {
    title: 'The Night Watch Militia Company of District II under the Command of Captain Frans Banninck Cocq',
    author: 'Rembrandt van Rijn',
    license: 'PDM-1.0',
    licenseUrl: 'https://creativecommons.org/publicdomain/mark/1.0/',
    sourceName: 'Rijksmuseum',
    sourceUrl: 'https://www.rijksmuseum.nl/en/collection/SK-C-5',
  },
];

const TEAM_POINTS = { 0: { pink: 620, cyan: 910, gold: 0 }, 1: { pink: 480, cyan: 300, gold: 702 }, 2: { pink: 915, cyan: 581, gold: 0 } };

interface DemoBase {
  session: PublicSession;
  me: PlayerId;
  teamOf: Record<PlayerId, TeamId>;
}

// Image 3 sur 10. Les équipes : Cyan (moi), Rose, Or.
export function buildZoomScenario(id: ZoomScenarioId, { session, me, teamOf }: DemoBase, now: number): PublicSession {
  const isTeams = id === 'zoomRevealTeams' || id === 'zoomRevealTeamsNone' || id === 'zoomRevealTeamsWrong' || id === 'zoomScoresTeams' || id === 'zoomEndTeams';
  const players: Record<PlayerId, Player> = isTeams
    ? Object.fromEntries(Object.entries(session.players).map(([uid, player]) => [uid, { ...player, team: teamOf[uid] }]))
    : session.players;
  const base: PublicSession = {
    ...session,
    players,
    settings: { answerMode: 'choice', speedBonus: false, control: false, teams: isTeams, images: true, questionCount: 10, ...(isTeams && { teamCount: 3 }) },
    questionCount: 10,
    currentQuestion: QUESTION,
    ...(isTeams && { teamPoints: TEAM_POINTS, teams: teamStandings(TEAM_POINTS, ['pink', 'cyan', 'gold'], session.currentIndex) }),
  };
  const timed = (seconds: number, elapsed = 0) => ({ phaseStartedAt: now - elapsed * 1000, phaseEndsAt: now + (seconds - elapsed) * 1000 });
  const reveal = (mine: PlayerResult | undefined, wrongLetters = 0): Reveal => ({
    correctAnswer: 'Champ de blé avec cyprès – Van Gogh',
    stats: { choiceCounts: [1, 1, 0, 3] },
    results: { lea: { correct: true, points: 915 }, ...(mine && { [me]: mine }) },
    image: CREDIT,
    ...(isTeams && wrongLetters > 0 && { teamErrors: { cyan: wrongLetters } }),
  });
  const revealed = (mine: PlayerResult | undefined, wrongLetters = 0): PublicSession => ({
    ...base,
    status: 'reveal',
    reveal: reveal(mine, wrongLetters),
    ...timed(60),
  });

  switch (id) {
    case 'zoomStarting':
      return { ...base, status: 'starting', currentIndex: 0, ...timed(3) };
    case 'zoomQuestion':
      return { ...base, status: 'question', ...timed(20, 6) };
    case 'zoomSent':
      return { ...base, status: 'question', answeredBy: { 2: { lea: true, [me]: true } }, ...timed(20, 6) };
    case 'zoomRevealCorrect':
      return revealed({ correct: true, points: 775 });
    case 'zoomRevealWrong':
      return revealed({ correct: false, points: 0 });
    case 'zoomRevealNoAnswer':
      return revealed(undefined);
    case 'zoomRevealTeams':
      return revealed({ correct: true, points: 775 }, 1);
    case 'zoomRevealTeamsNone':
      return { ...revealed({ correct: true, points: 775 }), teamPoints: { ...TEAM_POINTS, 2: { ...TEAM_POINTS[2], cyan: 775 } } };
    case 'zoomRevealTeamsWrong':
      return revealed({ correct: false, points: 0 }, 2);
    case 'zoomCancelled':
      return { ...revealed(undefined), cancelledImages: { 2: true } };
    case 'zoomScores':
    case 'zoomScoresTeams':
      return { ...base, status: 'scores', reveal: reveal({ correct: true, points: 775 }), settings: { ...base.settings, stepByStep: true }, phaseStartedAt: now, phaseEndsAt: 0 };
    case 'zoomAnnounce':
      return { ...base, status: 'scores', reveal: reveal({ correct: true, points: 775 }), ...timed(1) };
    case 'zoomEndTeams':
      return { ...base, status: 'ended' };
  }
}

// Catalogue fictif : deux thèmes de 10 images, un de 15, un de 4.
const DEMO_THEMES: [string, number][] = [
  ['Culture générale', 10],
  ['Géographie', 15],
  ['Histoire', 10],
  ['Sciences et nature', 4],
];

// Neuf thèmes de 10 images : les huit du jeu, et « Animaux » que l'application ne connaît pas. Passe par la même
// lecture que le vrai catalogue ; icon : icône écrite dans la fiche d'« Animaux » (inconnue : « ? » sur fond rose).
export function demoNineThemes(icon: string): QuizEntry[] {
  const known = ['Cinéma et séries', 'Culture générale', 'Géographie', 'Histoire', 'Loisirs', 'Musique', 'Sciences et nature', 'Sport'];
  const entry = (theme: string) => ({ title: theme, theme, gameType: 'zoom', language: 'fr', difficulty: 2, difficultyLabel: 'Moyen', questionCount: 10, estimatedMinutes: 5 });
  return parseQuizCatalog({
    ...Object.fromEntries(known.map((theme, index) => [`demo-zoom-${index + 1}`, entry(theme)])),
    'demo-zoom-animaux': { ...entry('Animaux'), themeIcon: icon, themeColor: 'lime' },
  }).valid;
}

export const DEMO_ZOOM_CATALOG: QuizEntry[] = DEMO_THEMES.map(([theme, questionCount], index) => ({
  id: `demo-zoom-${index + 1}`,
  title: theme,
  theme,
  gameType: 'zoom',
  language: 'fr',
  difficulty: 2,
  difficultyLabel: 'Moyen',
  questionCount,
  estimatedMinutes: 5,
  description: '',
  audience: 'all',
  poster: 'violet',
  addedAt: '',
}));
