import type { ImageThemeColor } from '@shared/imageThemes';
import type { ThemeIconName } from '@shared/themeIcons';
import type { DrawCategory } from '@shared/drawWords';
import type { BlindTestGenre, PosterPalette, TeamId } from '@shared/types';

import type { GameType } from './strings';
import { Platform } from 'react-native';

// Direction artistique « Plateau TV » : seul endroit où l'app définit couleurs, polices et formes.
// Mêmes valeurs que le récepteur TV (receiver/src/theme.css). Les écrans n'utilisent que ces tokens.

const Palette = {
  ink: '#1b0a45',
  white: '#ffffff',
  pink: '#ff3d8b',
  pinkLight: '#ff6fa8',
  // Rose adouci (octobre 2026) : moins agressif que pink ; texte encre dessus (7,8:1).
  pinkSoft: '#f58aae',
  // Tuile de Blur (accueil).
  zoomLavender: '#b79bff',
  // Violet des panneaux pleins du salon (ligne « Réglages », maquette N2).
  violetPanel: '#2a1460',
  cyan: '#3fe9ff',
  gold: '#ffd23d',
  green: '#7dff9a',
  lavender: '#c9b8ff',
  // Maquette S1 : libellés discrets (« Question 3 / 10 », « TA RÉPONSE », compteur) et piste de la barre.
  lavenderMuted: '#a99ee0',
  violetTrack: '#5a45a8',
  bgTop: '#7a35d9',
  bgMiddle: '#3a1280',
  bgBottom: '#170646',
  glowOrange: '#f0884a',
  goldLight: '#fff2a6',
  goldDeep: '#f2b31c',
  glowMagenta: '#c42d8a',
  track: 'rgba(201, 184, 255, 0.35)',
} as const;

// Badges (maquettes G1 à G3) : teintes du pack de dessins et des tuiles de catégorie.
const BadgeHues = {
  yellow: '#ffd23f',
  cyan: '#35d8f2',
  pink: '#f48aae',
  lilac: '#a98bff',
  orange: '#ff9f5a',
} as const;

// Affiches du catalogue : début et fin du dégradé de chaque palette (fichiers de contenu, champ poster).
const PosterColors: Record<PosterPalette, readonly [string, string]> = {
  pink: ['#ff4f9a', '#a8268f'],
  blue: ['#3f8cff', '#2b3fc4'],
  green: ['#2fd08a', '#137a63'],
  orange: ['#ffb02e', '#ff5a3d'],
  red: ['#f0484f', '#8f1f4a'],
  cyan: ['#22c8e8', '#1f5fd1'],
  violet: ['#a56bff', '#5b2bd1'],
  gold: ['#ffc53d', '#f0761c'],
};

export const AppPosterGradients = Object.fromEntries(
  Object.entries(PosterColors).map(([palette, [from, to]]) => [palette, `linear-gradient(160deg, ${from} 0%, ${to} 100%)`]),
) as Record<PosterPalette, string>;

// Thèmes du catalogue Quiz (maquettes QN1) : début et fin du dégradé de la carte héro, de la feuille d'un thème
// et de la fiche de la partie, d'après la couleur de la pastille du thème.
const ThemeHeroColors: Record<ThemeIconName, readonly [string, string]> = {
  columns: PosterColors.orange,
  ball: PosterColors.pink,
  clapper: PosterColors.blue,
  note: PosterColors.cyan,
  globe: PosterColors.green,
  gamepad: ['#ff8fc0', '#c2408f'],
  flask: PosterColors.violet,
  question: PosterColors.red,
};

// Dégradé d'un ou plusieurs thèmes : un thème en diagonale ; plusieurs, côte à côte en bandes obliques.
export function themeHeroGradient(icons: readonly ThemeIconName[]): string {
  if (icons.length <= 1) {
    const [from, to] = ThemeHeroColors[icons[0] ?? 'question'];
    return `linear-gradient(160deg, ${from} 0%, ${to} 100%)`;
  }
  const share = 100 / icons.length;
  const stops = icons.flatMap((icon, index) => {
    const [from, to] = ThemeHeroColors[icon];
    return [`${from} ${Math.round(index * share)}%`, `${to} ${Math.round((index + 1) * share)}%`];
  });
  return `linear-gradient(110deg, ${stops.join(', ')})`;
}

export const AppColors = {
  // Couleur unie sous le dégradé (avant son affichage, et partout où un dégradé n'a pas de sens).
  background: Palette.bgBottom,
  surface: 'rgba(255, 255, 255, 0.12)',
  // Salon (maquette N2) : panneau plein de la ligne « Réglages ».
  lobbyPanel: Palette.violetPanel,
  // Catalogue Quiz (maquettes QN1) : tuile d'un thème, bas assombri et piste 10 / 20 / 30 de la carte héro,
  // filigrane de l'icône du thème.
  themeTile: Palette.violetPanel,
  themeHeroScrim: 'rgba(23, 6, 70, 0.6)',
  themeHeroTrack: 'rgba(23, 6, 70, 0.55)',
  themeHeroBadge: Palette.gold,
  themeHeroTitleShadow: Palette.ink,
  // Cartes 10 / 20 / 30 (feuille d'un thème, « Ta partie ») et puces « + Thème » en pointillés.
  countCard: Palette.violetPanel,
  countCardBorder: Palette.violetTrack,
  countCardBadge: Palette.pink,
  mixChipBorder: Palette.lavenderMuted,
  // Poignée des feuilles du bas.
  sheetHandle: Palette.track,
  card: Palette.white,
  text: Palette.white,
  textMuted: Palette.lavender,
  ink: Palette.ink,
  accent: Palette.gold,
  onAccent: Palette.ink,
  // Interrupteur « Cacher ceux déjà faits » (maquette QT1) : or et rond encre actif, gris-violet et rond blanc sinon.
  toggleOffTrack: Palette.violetTrack,
  toggleOffKnob: Palette.white,
  // Barre « Nombre de questions » du catalogue Quiz (maquette Q1).
  countBar: Palette.violetPanel,
  // Rose décoratif (anneaux, cadres, pastilles) : rose adouci. Le rose vif (wrong) est réservé aux alertes.
  highlight: Palette.pinkSoft,
  // Texte sur le rose (pastilles) : encre, contraste 5,4:1 (le blanc n'atteint que 3,3:1).
  onHighlight: Palette.ink,
  correct: Palette.green,
  onCorrect: Palette.ink,
  wrong: Palette.pink,
  selection: Palette.white,
  // Réponses A, B, C, D : la lettre accompagne toujours la couleur.
  choices: [Palette.pinkLight, Palette.cyan, Palette.gold, Palette.green],
  onChoice: Palette.ink,
  // Podium : 1er or, 2e cyan, 3e rose (maquette).
  podium: [Palette.gold, Palette.cyan, Palette.pinkLight],
  // Anneau du compte à rebours : temps restant en rose, temps écoulé en lavande translucide.
  ring: Palette.pinkSoft,
  ringTrack: Palette.track,
  // Barre de temps mobile : même rose que l'anneau, sur blanc translucide.
  // Barre de temps des questions (maquette S1) : piste violette, remplissage rose vif (choix de la maquette).
  timebarTrack: Palette.violetTrack,
  timebarFill: Palette.pink,
  // En-tête des questions, libellés et compteur des champs (maquette S1).
  questionMeta: Palette.lavenderMuted,
  // Champ de saisie sans le focus (maquette S1, champ « ARTISTE »).
  fieldIdleBorder: Palette.violetTrack,
  // Pastille « encre » : lettre des réponses, centre de l'anneau, bandeau « Ta place ».
  inkSurface: Palette.ink,
  // Badge flamme d'une série (spec 18) : goutte rose, goutte or dedans, nombre à l'encre (comme la TV).
  streakOuter: Palette.pinkSoft,
  streakInner: Palette.gold,
  onStreak: Palette.ink,
  // Voile derrière un panneau (contrôles de l'hôte).
  backdrop: 'rgba(23, 6, 70, 0.7)',
  confetti: [Palette.cyan, Palette.gold, Palette.green, Palette.white, Palette.pinkLight],
  // Écran « Bonne réponse » : confettis, rayons de lumière, étoiles et halo de la pièce.
  celebrationPieces: [Palette.gold, Palette.cyan, Palette.pinkLight, Palette.green, Palette.white],
  celebrationRay: 'rgba(255, 255, 255, 0.09)',
  celebrationStar: '#fff4c2',
  celebrationHalo: Palette.gold,
  // Tutoriel d'accueil : assombrissement autour du trou, bulle d'explication.
  onboardingScrim: 'rgba(12, 4, 40, 0.84)',
  onboardingBubble: Palette.violetPanel,
  onboardingBubbleBorder: Palette.cyan,
  onboardingSheetBackdrop: 'rgba(12, 4, 40, 0.55)',
  // Panneau « Connexion requise ».
  connectionBackdrop: 'rgba(23, 6, 70, 0.6)',
  connectionCircle: Palette.pinkLight,
  connectionInk: Palette.ink,
  connectionText: '#46307e',
  connectionLink: '#5a1fa8',
  connectionFailed: '#c21d63',
  // Classement du téléphone (version C) : carte « Ta place », lignes du top 5. Barres : mêmes couleurs que la TV
  // (receiver/src/theme.css, --rank-bar-0 à 5 ; RANK_BAR_COLOR_COUNT).
  rankBars: ['#ccd4ff', '#ffb98c', '#7dff9a', '#ff6fa8', '#3fe9ff', '#e3c7ff'],
  rankCardBase: Palette.cyan,
  rankCardShine: 'rgba(255, 255, 255, 0.45)',
  rankCardTrack: 'rgba(27, 10, 69, 0.2)',
  rankPillBackground: 'rgba(255, 255, 255, 0.72)',
  rankPillUp: '#0b7a35',
  rankPillDown: '#c21d63',
  rankUp: Palette.green,
  rankDown: '#ff8fb8',
  rankRow: 'rgba(255, 255, 255, 0.10)',
  rankRowMine: 'rgba(255, 255, 255, 0.22)',
  rankTrack: 'rgba(255, 255, 255, 0.16)',
  // Catalogue : puces de thème (contour, puce choisie en blanc), badge « bientôt », pastilles de la fiche.
  chipBorder: 'rgba(201, 184, 255, 0.45)',
  chipSelected: Palette.white,
  onChipSelected: Palette.ink,
  soonBadge: Palette.cyan,
  onSoonBadge: Palette.ink,
  tags: { difficulty: Palette.gold, audience: Palette.green, gameType: Palette.cyan, explicit: Palette.pinkSoft },
  onTag: Palette.ink,
  // Salon de l'hôte : panneaux sombres (carte du code, liste des joueurs), liens et bloc « sans TV ».
  panel: 'rgba(23, 6, 70, 0.55)',
  // Tuile de réglage inactive (l'active est en accent, texte encre).
  tileIdle: 'rgba(255, 255, 255, 0.08)',
  link: Palette.cyan,
  // Zoom du dessinateur : partie visible sur la mini-carte (maquette E3).
  zoomViewport: Palette.pink,
  // Pastille des boutons de zoom posée sur le dessin (maquettes E1, E2).
  zoomPill: 'rgba(27, 10, 69, 0.85)',
  // Fond du QR code et de ses marges : contraste maximal avec les modules encre.
  qrBackground: Palette.white,
  qrModule: Palette.ink,
  // Groupe : couleur de chaque équipe (toujours accompagnée de son symbole), symbole en encre.
  teams: { pink: Palette.pinkSoft, cyan: Palette.cyan, gold: Palette.gold, green: Palette.green } satisfies Record<TeamId, string>,
  onTeam: Palette.ink,
  // Icônes de thème (maquette I2) : traits blancs, ombre bleu nuit ; pastille de couleur fixe par thème
  // dans les puces de filtre (Culture générale, ou thème inconnu, sur « ? »).
  // Accueil (maquette H1) : couleur de chaque tuile de jeu, texte encre dessus, bord blanc.
  gameTiles: { quiz: Palette.pinkSoft, blindTest: Palette.cyan, bluff: Palette.green, draw: Palette.gold, zoom: Palette.zoomLavender } satisfies Record<GameType, string>,
  // Gribouille, cases des catégories : dégradé vertical [haut, bas] entre deux couleurs voisines (esprit des
  // affiches du Quiz), libellé blanc avec une ombre dure (drawLabelShadow) ; illustrations en couleurs fixes.
  // Cases claires (Maison, Nature, Loisir, Corps) : bas foncé, même teinte, pour un contraste du blanc d'au moins
  // 3:1 à la hauteur du libellé.
  drawGradients: {
    Animal: ['#ff8fb3', '#d9468a'],
    Nourriture: ['#ffa63d', '#ff4f4a'],
    Objet: ['#4fa8ff', '#2b55e0'],
    Maison: ['#ffcb3d', '#d85e00'],
    Nature: ['#86f7a0', '#188d69'],
    Lieu: ['#b982ff', '#6a36e0'],
    Transport: ['#3fe9ff', '#1f84e6'],
    Métier: ['#45e6a0', '#12957a'],
    Sport: ['#ff62ab', '#d11f6c'],
    Loisir: ['#ffd83d', '#c76400'],
    Vêtement: ['#ff86c1', '#dc439a'],
    Corps: ['#58ecff', '#1683ce'],
  } satisfies Record<DrawCategory, readonly [string, string]>,
  // « Mélange » : dégradé violet profond [haut, bas], bordure blanche.
  drawMixGradient: ['#a97bff', '#5b2bd1'] as const,
  drawLabelShadow: 'rgba(15, 5, 60, 0.35)',
  onGameTile: Palette.ink,
  // Logo L5 : face or, relief rose vif (choix du logo, pas une alerte), ombre encre sous le relief.
  logoFace: Palette.gold,
  logoRelief: Palette.pink,
  logoShadow: Palette.ink,
  // Page de démarrage : trois points rose vif, cyan, or sous le logo.
  launchDots: [Palette.pink, Palette.cyan, Palette.gold],
  gameTileBorder: Palette.white,
  themeIcon: Palette.white,
  themeIconShadow: Palette.ink,
  themeChips: {
    question: Palette.pink,
    clapper: '#3a9cff',
    globe: '#22b573',
    columns: '#ff9a3d',
    gamepad: Palette.pinkLight,
    note: Palette.cyan,
    flask: '#9b5cff',
    ball: Palette.pink,
  } satisfies Record<ThemeIconName, string>,
  // Thèmes de Blur : couleurs que le catalogue peut choisir (shared/imageThemes.ts). Au moins 3:1 sur la tuile sombre,
  // et 4,5:1 pour le texte encre des pastilles.
  imageThemeColors: {
    pink: Palette.pink,
    rose: Palette.pinkLight,
    red: '#ff5a5a',
    orange: '#ff9a3d',
    gold: Palette.gold,
    lime: '#b6e84a',
    green: '#22b573',
    turquoise: '#2fd9c0',
    cyan: Palette.cyan,
    blue: '#3a9cff',
    lavender: Palette.zoomLavender,
    violet: '#9b5cff',
  } satisfies Record<ImageThemeColor, string>,
  // Blind test (maquette BT5) : accent de chaque tuile (quart de disque et libellé), dans l'ordre des tuiles.
  blindTestTiles: [Palette.pinkLight, PosterColors.orange[0], Palette.pink, PosterColors.blue[0], PosterColors.green[0], PosterColors.violet[0], Palette.cyan, Palette.gold],
  // Carré de l'icône d'une ligne de la liste, selon le genre.
  blindTestGenres: {
    pop: Palette.pinkLight,
    rock: PosterColors.blue[0],
    rap: PosterColors.violet[0],
    chanson: Palette.gold,
    discoFunk: PosterColors.orange[0],
    electro: Palette.cyan,
  } satisfies Record<BlindTestGenre, string>,
  // Points de difficulté : or, le 4e niveau (« Impossible ») en rose ; points vides en contour.
  levelDot: Palette.gold,
  levelDotImpossible: Palette.pink,
  levelDotEmpty: Palette.lavenderMuted,
  // Ligne d'un blind test (maquette A) : carte, et déjà jouée (teinte et bordure vertes, pastille « ✓ JOUÉ »).
  blindTestRow: 'rgba(255, 255, 255, 0.07)',
  blindTestPlayedRow: 'rgba(124, 255, 155, 0.07)',
  blindTestPlayedBorder: 'rgba(124, 255, 155, 0.45)',
  playedBadge: '#7cff9b',
  onPlayedBadge: '#0d2a14',
  // Fiche d'une partie tirée dans des thèmes (maquette QN1-F) : bloc « Au programme », barres par niveau,
  // fondu du visuel vers le fond, bouton « Modifier mon choix ».
  programmePanel: 'rgba(255, 255, 255, 0.07)',
  programmeLevels: { easy: Palette.green, medium: Palette.gold, hard: Palette.pink },
  themeVisualFade: Palette.bgMiddle,
  outlineButton: Palette.violetTrack,
  // « Ta partie » : encadré rose quand il manque des questions.
  shortageBorder: Palette.pink,
  shortageBackground: 'rgba(255, 61, 139, 0.14)',
  blindTestTile: Palette.violetPanel,
  // Badges : accent de chaque catégorie (tuile de l'icône, barre de progression), dans l'ordre des cartes ;
  // catégorie sans badge débloqué à BADGE_LOCKED_OPACITY. Paliers (libellés sous les trophées) : couleurs des
  // dessins du pack, médaille cyan, coupe rose, trophée or.
  badgeAccents: [BadgeHues.yellow, BadgeHues.cyan, BadgeHues.pink, BadgeHues.lilac, BadgeHues.orange, BadgeHues.cyan, BadgeHues.pink, BadgeHues.lilac, BadgeHues.yellow, BadgeHues.pink, BadgeHues.cyan],
  badgeTiers: [BadgeHues.cyan, BadgeHues.pink, BadgeHues.yellow],
  badgeCard: 'rgba(255, 255, 255, 0.08)',
  badgeTrack: 'rgba(255, 255, 255, 0.12)',
  badgeLocked: Palette.lavenderMuted,
  badgeCounter: Palette.pinkSoft,
  badgeNotice: BadgeHues.yellow,
  badgeCelebrationBorder: BadgeHues.yellow,
  badgeCelebrationPanel: Palette.violetPanel,
  badgeHomeButton: BadgeHues.yellow,
  onBadge: Palette.ink,
  // Accueil : cœur « Soutenir l'app » (rose de la tuile Quiz) et sa fenêtre (Partager rose, Noter or ; icônes
  // sur un rond encre).
  support: Palette.pinkSoft,
  supportBorder: Palette.white,
  supportPanel: Palette.violetPanel,
  supportClose: Palette.violetTrack,
  supportShare: Palette.pinkSoft,
  supportRate: BadgeHues.yellow,
  supportIconDisc: Palette.ink,
  onSupport: Palette.ink,
  // Bloc « Suis-nous » de la même fenêtre : séparateur lavande, pastilles en dégradé vertical [haut, bas].
  supportFollowText: '#cdbdff',
  supportFollowLine: 'rgba(205, 189, 255, 0.3)',
  supportTikTok: ['#3fe9ff', '#1f84e6'] as const,
  supportInstagram: ['#ffa63d', '#ff4f8a'] as const,
} as const;

export const BADGE_LOCKED_OPACITY = 0.45;

// Fonds : dégradés radiaux en syntaxe CSS (Android et web).
export const AppBackgrounds = {
  main: `radial-gradient(ellipse 120% 90% at 50% 0%, ${Palette.bgTop} 0%, ${Palette.bgMiddle} 45%, ${Palette.bgBottom} 100%)`,
  // Révélation d'une bonne réponse : halo orangé et rose derrière la pièce (maquette).
  celebration: `radial-gradient(ellipse 90% 70% at 50% 35%, ${Palette.glowOrange} 0%, ${Palette.glowMagenta} 45%, ${Palette.bgMiddle} 100%)`,
} as const;

// Pièce de la révélation : reflet clair au centre, or plus soutenu sur les bords (maquette).
// Carte « Ta place » du classement du téléphone.
export const RankCardGradient = 'linear-gradient(135deg, #3fe9ff 0%, #2bb8ff 100%)';

export const AppCoinGradient = `radial-gradient(circle at 50% 40%, ${Palette.goldLight} 0%, ${Palette.gold} 55%, ${Palette.goldDeep} 100%)`;

export type AppBackgroundName = keyof typeof AppBackgrounds;

// Une famille par graisse : sur Android, fontWeight ne choisit pas la graisse d'une police
// chargée à part. Android : noms donnés aux polices intégrées par le plugin expo-font (app.json) ; iOS :
// nom PostScript lu dans chaque fichier (Bowlby One : « BowlbyOne-Regular », les Nunito ont déjà le leur) ;
// web : noms des @font-face de public/index.html.
export const AppFontNames = {
  display: Platform.OS === 'ios' ? 'BowlbyOne-Regular' : 'BowlbyOne',
  bold: 'Nunito-Bold',
  extraBold: 'Nunito-ExtraBold',
  black: 'Nunito-Black',
} as const;

// Famille utilisée par les écrans. Web : pile CSS ; en attendant la police (ou si elle manque), une
// police système aux métriques ajustées sur la vraie (« -fallback », public/index.html) pour que le
// texte ne change ni de largeur ni de hauteur, puis sans-serif. Android : le nom seul, obligatoire.
function withWebFallback(name: string): string {
  return Platform.OS === 'web' ? `${name}, ${name}-fallback, sans-serif` : name;
}

export const AppFonts = {
  display: withWebFallback(AppFontNames.display),
  bold: withWebFallback(AppFontNames.bold),
  extraBold: withWebFallback(AppFontNames.extraBold),
  black: withWebFallback(AppFontNames.black),
};

// Bowlby One a des accents hauts : la police déclare 1,11 em au-dessus de la ligne de base et 0,46 em
// en dessous (1,57 em en tout), le « É » monte à 1,10 em. Avec une hauteur de ligne plus petite, le
// manque est retiré à parts égales en haut et en bas (web, et Android depuis React Native 0.86) : le
// haut des accents dépasse de la ligne et Android le rogne. 1,58 contient tous les accents.
export const DISPLAY_LINE_HEIGHT = 1.58;

// Tailles pensées pour un téléphone tenu à une main.
// Android 15+ avec React Native 0.86 : un texte dimensionné à son contenu (pastille, bande, badge,
// bouton) est mesuré par la somme des avances de ses glyphes, mais dessiné selon leurs contours
// visibles, parfois une fraction de pixel plus larges (useBoundsForWidth, Android 15). Son dernier mot
// passe alors sur une ligne que la boîte masque (« TA » au lieu de « TA PLACE »). Correctif React Native
// pas encore publié (PR #57117) : marge de fin d'un point, sur Android seulement, sur ces textes.
export const TEXT_FIT_SAFETY = Platform.OS === 'android' ? { paddingRight: 1 } : {};

export const AppSizes = {
  contentMaxWidth: 480,
  buttonHeight: 64,
  avatarCell: 52,
  radius: 26,
  radiusCard: 30,
  radiusPill: 44,
  selectionWidth: 4,
  textBody: 18,
  textLarge: 24,
  textTitle: 32,
  textHero: 40,
  // Compte à rebours et chiffres mis en avant (3-2-1, points gagnés).
  textHuge: 64,
  // Écrans de partie (maquette mobile).
  choiceHeight: 82,
  choiceLetter: 54,
  cardBorder: 5,
  ringSize: 112,
  ringWidth: 12,
  timebarHeight: 10,
  submitHeight: 58,
  fieldHeight: 60,
  timebarDigits: 40,
  // Barre des contrôles de l'hôte (pied d'écran).
  hostBarHeight: 52,
  // Pendant que l'hôte dessine : barre plus basse, le dessin garde la place.
  hostBarCompactHeight: 40,
  // Icône Cast native de l'hôte (zone tactile).
  castIconSize: 48,
  // Écran de question mobile : hauteur des pilules selon la place disponible (plancher, plafond).
  choiceHeightLarge: 116,
  choiceHeightMin: 72,
  coinSize: 224,
  coinBorder: 8,
  podiumWidth: 100,
  // Catalogue : affiches portrait (hauteur = largeur × ratio), gros chiffres du Top 10.
  posterRatio: 1.5,
  posterRadius: 14,
  posterMinWidth: 96,
  posterMaxWidth: 132,
  featuredNumber: 108,
  chipHeight: 40,
  tabUnderline: 3,
  // Salon sans TV (maquette N2) : le code en très grand (« MMMM » tient à 320 px).
  lobbyHeroCode: 64,
  // Salon : icône ronde « Son » de l'en-tête.
  roundIconButton: 44,
  // Salon : grille des joueurs (cercle de l'avatar, largeur d'une case).
  lobbyGridAvatar: 52,
  // 76 : un pseudo de 12 caractères tient sur une ligne (PlayerName) ; 4 cases par ligne dès 360 px.
  lobbyGridCell: 76,
  // Salon : QR code (scanné de près, de téléphone à téléphone).
  qrSize: 152,
  qrQuietZone: 4,
} as const;

// Ombre dure décalée, sans flou.
export const AppShadows = {
  hard: '0px 7px 0px rgba(0, 0, 0, 0.35)',
  // Ombre dure encre (tuiles de l'accueil).
  hardInk: `0px 7px 0px ${Palette.ink}`,
  // Bouton d'envoi des réponses écrites (maquette S1).
  submit: `0px 5px 0px ${Palette.ink}`,
  submitPressed: `0px 2px 0px ${Palette.ink}`,
  pressed: '0px 3px 0px rgba(0, 0, 0, 0.35)',
  // Bulle du tutoriel d'accueil.
  onboardingBubble: `0px 8px 0px ${Palette.bgBottom}`,
  // TV de l'illustration du tutoriel.
  onboardingTv: '0px 8px 0px rgba(0, 0, 0, 0.35)',
  textColor: 'rgba(0, 0, 0, 0.35)',
} as const;
