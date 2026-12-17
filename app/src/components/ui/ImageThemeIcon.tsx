import { IMAGE_THEME_ICONS, type ImageThemeLook } from '@shared/imageThemes';
import { themeIconOf } from '@shared/themeIcons';

import { AppColors } from '@/constants/appTheme';

import { IllustratedIcon } from './IllustratedIcon';
import { ThemeIcon } from './ThemeIcon';

// Icône d'un thème de Blur : celle de sa fiche du catalogue ; sinon celle du thème d'après son nom, comme dans les
// autres jeux (thème inconnu : « ? »).
export function ImageThemeIcon({ theme, look, size }: { theme: string; look: ImageThemeLook; size: number }) {
  const byName = <ThemeIcon name={themeIconOf(theme)} theme={theme} size={size} />;
  if (!look.icon) return byName;
  const [set, id] = IMAGE_THEME_ICONS[look.icon];
  return <IllustratedIcon set={set} id={id} size={size} fallback={byName} />;
}

// Couleur du fond de l'icône et de la pastille, avec la même règle (thème inconnu : rose).
export function imageThemeColor(theme: string, look: ImageThemeLook): string {
  return look.color ? AppColors.imageThemeColors[look.color] : AppColors.themeChips[themeIconOf(theme)];
}
