import { imageThemeLook, type ImageThemeLook } from '@shared/imageThemes';
import { poolQuizzes, type QuestionPool } from '@shared/questionPool';
import type { QuizEntry } from '@shared/quizValidation';
import type { QuizSummary } from '@shared/types';
import { checkedZoomSelection, zoomThemes } from '@shared/zoomChoice';

import { strings } from '@/constants/strings';

// Partie tirée au salon dans un ensemble de quiz (Bluff, Blur).
export interface DrawnGame {
  pool: QuestionPool;
  questionCount: number;
  quizzes: QuizEntry[];
  summary: QuizSummary;
}

// Blur : thème choisi par l'hôte, avec son apparence dans le catalogue.
export interface ChosenImageTheme {
  theme: string;
  look: ImageThemeLook;
}

// Thèmes choisis, affichés en pastilles sur la fiche ; vide : « Mélange ».
export interface ZoomGame extends DrawnGame {
  chosenThemes: ChosenImageTheme[];
}

// Blur : thèmes choisis (vide : « Mélange », tous) et nombre d'images ; null si ce choix n'est plus possible.
export function zoomGame(entries: QuizEntry[], themesParam: string, countParam: string | undefined): ZoomGame | null {
  const selection = checkedZoomSelection(zoomThemes(entries), themesParam === '' ? [] : themesParam.split('|'), Number(countParam));
  if (!selection || selection.count === null) return null;
  const { themes, isMix, count } = selection;
  const pool: QuestionPool = { kind: 'themes', themes };
  const quizzes = poolQuizzes(entries, pool, 'zoom');
  const texts = strings.catalog.zoomChoice;
  const summary: QuizSummary = {
    title: isMix ? texts.mix : themes.length > 2 ? texts.themeCount(themes.length) : themes.join(' + '),
    theme: themes.length === 1 ? themes[0] : '',
    gameType: 'zoom',
    language: 'fr',
    difficulty: quizzes.reduce((sum, quiz) => sum + quiz.difficulty, 0) / quizzes.length,
    difficultyLabel: '',
    questionCount: count,
    estimatedMinutes: 0,
    description: texts.description,
    audience: 'all',
    poster: 'violet',
    addedAt: '',
  };
  return { pool, questionCount: count, quizzes, summary, chosenThemes: isMix ? [] : themes.map((theme) => ({ theme, look: imageThemeLook(quizzes, theme) })) };
}
