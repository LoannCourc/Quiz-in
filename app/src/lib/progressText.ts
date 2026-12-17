import type { PublicSession } from '@shared/types';
import { imageProgress, isImageGame } from '@shared/zoomGame';

import { strings } from '@/constants/strings';

// Où en est la partie : « Question 3 / 10 », « Manche 3 / 8 » (Dessine-moi) ou « Blur 3/10 », comme sur la TV ; les
// images annulées ne comptent ni dans le numéro ni dans le total.
export function progressText(session: PublicSession): string {
  if (isImageGame(session.settings)) {
    const { number, total } = imageProgress(session);
    return strings.game.imageProgress(number, total);
  }
  return strings.game.questionProgress(session.currentIndex, session.questionCount, session.settings.answerMode === 'draw');
}
