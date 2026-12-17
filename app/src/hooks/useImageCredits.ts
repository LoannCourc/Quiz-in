import { parseQuizCatalog } from '@shared/quizValidation';
import type { ImageCredit } from '@shared/types';
import { get, ref } from 'firebase/database';
import { useEffect, useState } from 'react';

import type { ImageCreditsState } from '@/components/host/ImageCreditsView';
import { db, ensureSignedIn } from '@/lib/firebase';
import { loadQuizQuestions } from '@/lib/hostGame';

async function readImageCredits(): Promise<ImageCredit[]> {
  await ensureSignedIn();
  const catalog = parseQuizCatalog((await get(ref(db, 'quizzes'))).val()).valid;
  const quizzes = catalog.filter((quiz) => quiz.gameType === 'zoom');
  const questions = (await Promise.all(quizzes.map((quiz) => loadQuizQuestions(quiz.id, 'zoom')))).flat();
  const credits = questions.flatMap((question) => ('image' in question && question.image ? [question.image.credit] : []));
  return credits.sort((a, b) => a.title.localeCompare(b.title, 'fr'));
}

// Crédits de toutes les images de Blur, lus une fois à l'ouverture de l'écran.
export function useImageCredits(): ImageCreditsState {
  const [state, setState] = useState<ImageCreditsState>({ kind: 'loading' });
  useEffect(() => {
    let isActive = true;
    readImageCredits()
      .then((credits) => isActive && setState({ kind: 'ready', credits }))
      .catch(() => isActive && setState({ kind: 'error' }));
    return () => {
      isActive = false;
    };
  }, []);
  return state;
}
