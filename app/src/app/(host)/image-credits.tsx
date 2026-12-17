import { Redirect } from 'expo-router';

import { ImageCreditsView } from '@/components/host/ImageCreditsView';
import { useImageCredits } from '@/hooks/useImageCredits';
import { isPublishedWeb } from '@/lib/platform';

// Crédits des images de Blur, ouverts depuis « À propos et crédits ».
export default function ImageCreditsRoute() {
  return isPublishedWeb ? <Redirect href="/join" /> : <ImageCreditsScreen />;
}

function ImageCreditsScreen() {
  return <ImageCreditsView state={useImageCredits()} />;
}
