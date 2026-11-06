import type { Ref } from 'react';
import type { View } from 'react-native';

// Élément réel mesuré à l'écran par le tutoriel d'accueil pour le mettre en avant (props à poser sur sa vue).
export interface MeasureTarget {
  ref: Ref<View>;
  onLayout: () => void;
}
