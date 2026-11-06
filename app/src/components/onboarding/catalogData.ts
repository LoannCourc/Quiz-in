import { nbspFr } from '@shared/typography';
import type { QuizEntry } from '@shared/quizValidation';
import type { QuizIconName } from '@shared/themeIcons';
import type { PosterPalette } from '@shared/types';

import { strings } from '@/constants/strings';

// Catalogue Quiz affiché par le tutoriel (spec 22) : copie figée du contenu réel, pour rester hors ligne et ne dépendre
// d'aucune donnée. Seuls comptent ce qui se voit à l'écran et les totaux par thème : pas besoin de le tenir à jour à
// chaque ajout de quiz, sauf si le quiz mis en avant change de nom.
export const SPOTLIGHT_QUIZ_ID = 'moyen-age';
const FEATURED_THEME = 'Histoire';
const SPOTLIGHT_QUIZ_DESCRIPTION = 'Donjons, croisades et rois légendaires : dix questions pour plonger dans le Moyen Âge.';
const QUESTION_COUNT = 10;
const MINUTES = 6;

type QuizLevel = 'easy' | 'medium' | 'hard';
const DIFFICULTY: Record<QuizLevel, number> = { easy: 1, medium: 2, hard: 3 };

const QUIZZES: readonly (readonly [id: string, title: string, theme: string, poster: PosterPalette, level: QuizLevel, addedAt: string, icon?: QuizIconName])[] = [
  ['au-jardin', 'Au jardin', 'Loisirs', 'green', 'easy', '2026-10-14'],
  ['moyen-age', 'Châteaux et chevaliers', 'Histoire', 'violet', 'easy', '2026-10-14'],
  ['chimie-physique', 'Chimie et physique', 'Sciences et nature', 'blue', 'hard', '2026-10-14'],
  ['cinema-films-cultes', 'Cinéma : les films cultes', 'Cinéma et séries', 'red', 'medium', '2026-09-12'],
  ['comptines', 'Comptines et chansons d\'enfance', 'Musique', 'pink', 'easy', '2026-10-14'],
  ['cuisine-gastronomie', 'Cuisine et gastronomie', 'Loisirs', 'red', 'medium', '2026-09-02'],
  ['culture-generale-1', 'Culture générale : les bases', 'Culture générale', 'pink', 'easy', '2026-10-04'],
  ['dessins-animes-disney', 'Dessins animés et Disney', 'Cinéma et séries', 'orange', 'easy', '2026-09-26'],
  ['fleuves-montagnes', 'Fleuves, lacs et montagnes', 'Géographie', 'green', 'medium', '2026-10-14'],
  ['geographie-france', 'Géographie de la France', 'Géographie', 'green', 'easy', '2026-09-05'],
  ['geographie-monde', 'Géographie du monde', 'Géographie', 'cyan', 'medium', '2026-09-08'],
  ['musique-classique', 'Grands compositeurs', 'Musique', 'gold', 'hard', '2026-10-14'],
  ['histoire-de-france', 'Histoire de France', 'Histoire', 'gold', 'hard', '2026-08-29'],
  ['iles-archipels', 'Îles et archipels', 'Géographie', 'cyan', 'hard', '2026-10-14'],
  ['inventions', 'Inventeurs et inventions', 'Culture générale', 'cyan', 'easy', '2026-10-14'],
  ['jeux-de-societe', 'Jeux de société', 'Loisirs', 'cyan', 'easy', '2026-10-14'],
  ['jeux-video', 'Jeux vidéo', 'Loisirs', 'cyan', 'medium', '2026-10-03'],
  ['jouets', 'Jouets d\'hier et d\'aujourd\'hui', 'Loisirs', 'orange', 'easy', '2026-10-14'],
  ['egypte-ancienne', 'L\'Égypte des pharaons', 'Histoire', 'gold', 'easy', '2026-10-14'],
  ['chanson-francaise', 'La chanson française', 'Musique', 'violet', 'medium', '2026-10-14'],
  ['cuisine-du-monde', 'La cuisine du monde', 'Loisirs', 'orange', 'medium', '2026-10-14'],
  ['mythologie-grecque', 'La mythologie grecque', 'Culture générale', 'cyan', 'medium', '2026-10-14'],
  ['rome-antique', 'La Rome antique', 'Histoire', 'red', 'medium', '2026-10-14'],
  ['seconde-guerre-mondiale', 'La Seconde Guerre mondiale', 'Histoire', 'red', 'hard', '2026-10-14'],
  ['langue-francaise', 'Langue française : expressions et orthographe', 'Culture générale', 'gold', 'hard', '2026-10-02'],
  ['cinema-experts', 'Le cinéma des experts', 'Cinéma et séries', 'gold', 'hard', '2026-10-14'],
  ['cinema-francais', 'Le cinéma français', 'Cinéma et séries', 'blue', 'medium', '2026-10-14'],
  ['corps-humain', 'Le corps humain', 'Sciences et nature', 'red', 'medium', '2026-10-14'],
  ['cyclisme', 'Le cyclisme et le Tour de France', 'Sport', 'gold', 'medium', '2026-10-14'],
  ['football', 'Le football', 'Sport', 'green', 'medium', '2026-10-14'],
  ['rugby', 'Le rugby', 'Sport', 'green', 'medium', '2026-10-14'],
  ['systeme-solaire', 'Le système solaire', 'Sciences et nature', 'violet', 'medium', '2026-10-14'],
  ['tennis', 'Le tennis', 'Sport', 'cyan', 'easy', '2026-10-14'],
  ['vingtieme-siecle', 'Le XXe siècle', 'Histoire', 'blue', 'medium', '2026-10-14'],
  ['animaux-du-monde', 'Les animaux du monde', 'Sciences et nature', 'green', 'easy', '2026-10-14'],
  ['capitales-europe', 'Les capitales d\'Europe', 'Géographie', 'blue', 'easy', '2026-10-14'],
  ['films-animation', 'Les films d\'animation', 'Cinéma et séries', 'orange', 'easy', '2026-10-14'],
  ['sagas-cinema', 'Les grandes sagas du cinéma', 'Cinéma et séries', 'violet', 'medium', '2026-10-14'],
  ['instruments-musique', 'Les instruments de musique', 'Musique', 'pink', 'easy', '2026-10-14'],
  ['jeux-de-cartes', 'Les jeux de cartes', 'Loisirs', 'red', 'medium', '2026-10-14'],
  ['jeux-olympiques', 'Les Jeux olympiques', 'Sport', 'blue', 'hard', '2026-10-14'],
  ['petits-curieux', 'Les petits curieux', 'Culture générale', 'pink', 'easy', '2026-10-14'],
  ['sports-hiver', 'Les sports d\'hiver', 'Sport', 'blue', 'easy', '2026-10-14'],
  ['meteo-climat', 'Météo et climat', 'Sciences et nature', 'cyan', 'easy', '2026-10-14'],
  ['musique-culture', 'Musique : culture et histoire', 'Musique', 'pink', 'medium', '2026-09-22'],
  ['pays-du-monde', 'Pays du monde', 'Géographie', 'gold', 'hard', '2026-10-14'],
  ['arts-peintres', 'Peintres et chefs-d\'œuvre', 'Culture générale', 'violet', 'medium', '2026-10-14'],
  ['culture-pointue', 'Pour les experts : culture pointue', 'Culture générale', 'violet', 'hard', '2026-08-25'],
  ['revolution-empire', 'Révolution et Empire', 'Histoire', 'red', 'hard', '2026-10-14'],
  ['rock-pop', 'Rock et pop internationale', 'Musique', 'pink', 'medium', '2026-10-14'],
  ['sciences-nature', 'Sciences et nature', 'Sciences et nature', 'violet', 'medium', '2026-09-29'],
  ['series-cultes', 'Séries cultes', 'Cinéma et séries', 'blue', 'medium', '2026-09-19'],
  ['enfants-animaux', 'Spécial enfants : les animaux', 'Sciences et nature', 'green', 'easy', '2026-10-01'],
  ['sport-grands-moments', 'Sport : grands moments', 'Sport', 'orange', 'medium', '2026-09-15'],
  ['villes-de-france', 'Villes et régions de France', 'Géographie', 'blue', 'easy', '2026-10-14'],
];

export const ONBOARDING_CATALOG: QuizEntry[] = QUIZZES.map(([id, title, theme, poster, level, addedAt, icon]) => ({
  id,
  title: nbspFr(title),
  theme,
  gameType: 'quiz',
  language: 'fr',
  difficulty: DIFFICULTY[level],
  difficultyLabel: strings.catalog.difficultyLevels[level],
  level,
  questionCount: QUESTION_COUNT,
  estimatedMinutes: MINUTES,
  description: '',
  audience: 'all',
  poster,
  addedAt,
  ...(icon && { icon }),
  ...(theme === FEATURED_THEME && { featuredTheme: true as const }),
}));

// Fiche du quiz mis en avant (étape 3).
export const ONBOARDING_SPOTLIGHT_QUIZ: QuizEntry = {
  ...(ONBOARDING_CATALOG.find((quiz) => quiz.id === SPOTLIGHT_QUIZ_ID) as QuizEntry),
  description: nbspFr(SPOTLIGHT_QUIZ_DESCRIPTION),
};
