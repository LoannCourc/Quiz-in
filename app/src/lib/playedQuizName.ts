import { titleMentionsLevel, type PlayedQuizName } from '@shared/quizCatalog';

import { strings } from '@/constants/strings';

// « Électro des années 80 · Moyen » ; le titre seul s'il dit déjà le niveau (« Années 2010 : tous niveaux »).
// null : rien à afficher (Bluff, Dessine-moi, partie par thèmes).
export function formatPlayedQuizName(name: PlayedQuizName | null): string | null {
  if (!name) return null;
  const level = strings.catalog.difficultyLevels[name.level];
  return titleMentionsLevel(name.title, level) ? name.title : strings.catalog.playedQuiz(name.title, level);
}
