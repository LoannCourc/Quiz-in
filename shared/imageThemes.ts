// Apparence d'un thème de Blur (spec 23) : icône et couleur écrites dans sa fiche du catalogue (themeIcon, themeColor),
// choisies parmi celles que l'application contient déjà. Ajouter un thème ne demande donc aucune mise à jour.
// Jamais renommer ni retirer un identifiant : le catalogue publié s'en sert.

// Illustration de chaque icône : dossier et fichier de app/assets/icons. Dossier « blur » : dessinées pour ce jeu.
export const IMAGE_THEME_ICONS = {
  // Animaux
  paw: ['blur', 'paw'],
  cat: ['gribouille', 'animal'],
  dog: ['blur', 'dog'],
  bird: ['blur', 'bird'],
  fish: ['blur', 'fish'],
  butterfly: ['blur', 'butterfly'],
  // Nature
  tree: ['gribouille', 'nature'],
  flower: ['blur', 'flower'],
  mountain: ['blur', 'mountain'],
  wave: ['blur', 'wave'],
  sun: ['blind-test', 'sun'],
  // Sciences et espace
  flask: ['themes', 'sciences-et-nature'],
  rocket: ['blur', 'rocket'],
  planet: ['blur', 'planet'],
  // Lieux et voyage
  globe: ['themes', 'geographie'],
  pin: ['gribouille', 'lieu'],
  plane: ['blur', 'plane'],
  car: ['gribouille', 'transport'],
  eiffelTower: ['genres', 'chanson'],
  castle: ['blur', 'castle'],
  house: ['gribouille', 'maison'],
  // Histoire, art et savoir
  columns: ['themes', 'histoire'],
  crown: ['blur', 'crown'],
  palette: ['blur', 'palette'],
  painting: ['blur', 'painting'],
  book: ['blur', 'book'],
  bulb: ['themes', 'culture-generale'],
  pencil: ['blind-test', 'pencil'],
  // Écrans et musique
  clapper: ['themes', 'cinema-et-series'],
  tv: ['blind-test', 'tv'],
  camera: ['blur', 'camera'],
  note: ['themes', 'musique'],
  guitar: ['blind-test', 'guitar'],
  microphone: ['blind-test', 'microphone'],
  // Nourriture
  apple: ['gribouille', 'nourriture'],
  burger: ['blur', 'burger'],
  cake: ['blur', 'cake'],
  // Sport et loisirs
  football: ['themes', 'sport'],
  basketball: ['gribouille', 'sport'],
  trophy: ['blur', 'trophy'],
  gamepad: ['themes', 'loisirs'],
  // Vie quotidienne
  key: ['gribouille', 'objet'],
  briefcase: ['gribouille', 'metier'],
  tshirt: ['gribouille', 'vetement'],
  hand: ['gribouille', 'corps'],
  star: ['blind-test', 'star'],
} as const satisfies Record<string, readonly [set: 'themes' | 'blind-test' | 'genres' | 'gribouille' | 'blur', id: string]>

// Couleurs (valeurs dans app/src/constants/appTheme.ts) : lisibles sur le fond sombre, et texte bleu nuit lisible dessus.
export const IMAGE_THEME_COLORS = ['pink', 'rose', 'red', 'orange', 'gold', 'lime', 'green', 'turquoise', 'cyan', 'blue', 'lavender', 'violet'] as const

export type ImageThemeIcon = keyof typeof IMAGE_THEME_ICONS
export type ImageThemeColor = (typeof IMAGE_THEME_COLORS)[number]

export function isImageThemeIcon(value: unknown): value is ImageThemeIcon {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(IMAGE_THEME_ICONS, value)
}

export function isImageThemeColor(value: unknown): value is ImageThemeColor {
  return IMAGE_THEME_COLORS.includes(value as ImageThemeColor)
}

// Ce que l'écran affiche. icon null : icône du thème d'après son nom, comme dans les autres jeux (thème inconnu :
// « ? » sur fond rose). color null : couleur du thème d'après son nom (thème inconnu : rose).
export interface ImageThemeLook {
  icon: ImageThemeIcon | null
  color: ImageThemeColor | null
}

const NO_LOOK: ImageThemeLook = { icon: null, color: null }

// Apparence d'un thème : celle de la première de ses fiches dont l'icône est connue de cette application. Sans icône
// connue, la couleur est ignorée aussi : le « ? » garde son rose.
export function imageThemeLook(entries: readonly { theme: string; themeIcon?: ImageThemeIcon; themeColor?: ImageThemeColor }[], theme: string): ImageThemeLook {
  const entry = entries.find((candidate) => candidate.theme === theme && candidate.themeIcon !== undefined)
  return entry ? { icon: entry.themeIcon ?? null, color: entry.themeColor ?? null } : NO_LOOK
}

// Contrôle du contenu : un thème doit avoir une apparence que l'application saura afficher.
export function imageThemeErrors({ theme, icon, color }: { theme: string; icon?: unknown; color?: unknown }): string[] {
  const errors: string[] = []
  if (theme.trim() === '' || theme.length > 40 || /[|"]/.test(theme)) errors.push(`Nom de thème refusé : « ${theme} » (40 caractères au plus).`)
  if (!isImageThemeIcon(icon)) errors.push(`${theme} : icône « ${String(icon)} » inconnue (shared/imageThemes.ts).`)
  if (!isImageThemeColor(color)) errors.push(`${theme} : couleur « ${String(color)} » inconnue (shared/imageThemes.ts).`)
  return errors
}
