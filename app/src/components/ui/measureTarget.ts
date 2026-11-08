import type { Ref } from 'react';
import type { View } from 'react-native';

// Élément réel mesuré à l'écran par le tutoriel d'accueil pour le mettre en avant (props à poser sur sa vue).
export interface MeasureTarget {
  ref: Ref<View>;
  onLayout: () => void;
  // Jamais aplatie par Android : sinon la vue n'existe pas à l'écran et sa mesure est fausse.
  collapsable: false;
}
