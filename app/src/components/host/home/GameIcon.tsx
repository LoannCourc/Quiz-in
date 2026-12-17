import type { ReactNode } from 'react';
import { View } from 'react-native';

import { GENRE_DRAWINGS } from '@/components/ui/genreIcons';
import { IllustratedIcon } from '@/components/ui/IllustratedIcon';
import { box, dot, GRID, line, ring, type Pen } from '@/components/ui/iconShapes';
import { QuestionMarkIcon } from '@/components/ui/QuestionMarkIcon';
import { note } from '@/components/ui/ThemeIcon';
import type { GameType } from '@/constants/strings';

// Icônes des jeux de l'accueil (maquette H1), dessinées avec des View comme ThemeIcon, dans la couleur de
// la tuile, sur le disque encre : « ? » dessiné (Quiz), note (Blind test), bulle de dialogue (Bluff), crayon
// (Dessine-moi). Grille de 24 unités.

// Bulle de dialogue avec ses trois points.
function bubble(pen: Pen): ReactNode[] {
  return [
    box(pen, 'body', 2, 3.5, 20, 14, 6),
    line(pen, 'tailA', 7, 17, 5.5, 21.5),
    line(pen, 'tailB', 5.5, 21.5, 11.5, 17.2),
    dot(pen, 'dot1', 7.5, 10.5, 2.8),
    dot(pen, 'dot2', 12, 10.5, 2.8),
    dot(pen, 'dot3', 16.5, 10.5, 2.8),
  ];
}

// Loupe, une fleur dans le verre (Blur) : secours de l'illustration fournie (zoom.png).
function magnifier(pen: Pen): ReactNode[] {
  return [
    ring(pen, 'glass', 10, 10, 17, 17),
    line(pen, 'handle', 16.5, 16.5, 21.5, 21.5),
    ...[0, 1, 2, 3, 4].map((petal) => {
      const angle = (petal * 2 * Math.PI) / 5 - Math.PI / 2;
      return dot(pen, `petal${petal}`, 10 + 3.2 * Math.cos(angle), 10 + 3.2 * Math.sin(angle), 3.4);
    }),
  ];
}

const DRAWINGS: Record<Exclude<GameType, 'quiz'>, (pen: Pen) => ReactNode[]> = {
  blindTest: note,
  bluff: bubble,
  draw: GENRE_DRAWINGS.pencil,
  zoom: magnifier,
};

// Illustration du jeu (assets/icons/jeux/<GameType>.png, couleurs fixes) ; color ne sert qu'au dessin de
// secours, si l'illustration manque.
export function GameIcon({ game, size, color }: { game: GameType; size: number; color: string }) {
  return <IllustratedIcon set="jeux" id={game} size={size} fallback={<GameDrawing game={game} size={size} color={color} />} />;
}

function GameDrawing({ game, size, color }: { game: GameType; size: number; color: string }) {
  if (game === 'quiz') return <QuestionMarkIcon size={size} color={color} />;
  return <View style={{ width: size, height: size }}>{DRAWINGS[game]({ k: size / GRID, color })}</View>;
}
