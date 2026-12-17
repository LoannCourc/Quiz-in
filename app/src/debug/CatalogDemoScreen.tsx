import { DEFAULT_SESSION_SETTINGS } from '@shared/constants';
import { DRAW_QUIZ_ID, DRAW_QUIZ_SUMMARY } from '@shared/drawGame';
import { settingsForGameType } from '@shared/quizCatalog';
import { withPool } from '@shared/questionPool';
import { themeGameChoice, themeStats } from '@shared/themeCatalog';
import { IMAGE_THEME_COLORS, IMAGE_THEME_ICONS, type ImageThemeIcon } from '@shared/imageThemes';
import { GENRE_ICONS, ICON_THEMES, themeIconOf, type GenreIconName, type QuizIconName } from '@shared/themeIcons';
import { DEFAULT_SOUND_SETTINGS } from '@shared/sound';
import type { SessionSettings, SoundSettings } from '@shared/types';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { BadgesHomeButton } from '@/components/badges/BadgesHomeButton';
import { SupportHomeButton } from '@/components/badges/SupportHomeButton';
import { BlindTestCatalog } from '@/components/host/catalog/blindtest/BlindTestCatalog';
import { BluffCatalog } from '@/components/host/catalog/bluff/BluffCatalog';
import { CatalogView } from '@/components/host/catalog/CatalogView';
import { AllThemesView } from '@/components/host/catalog/themes/AllThemesView';
import { ThemeGameScreen } from '@/components/host/catalog/themes/ThemeGameScreen';
import { DrawCategoryPicker } from '@/components/host/catalog/DrawCategoryPicker';
import { GameIcon } from '@/components/host/home/GameIcon';
import { HomeFooterLinks } from '@/components/host/home/HomeFooterLinks';
import { HomeView } from '@/components/host/home/HomeView';
import { QuizDetails } from '@/components/host/catalog/QuizDetails';
import { BigButton } from '@/components/ui/BigButton';
import { Screen } from '@/components/ui/Screen';
import { ThemeIcon } from '@/components/ui/ThemeIcon';
import { AppColors, AppFonts } from '@/constants/appTheme';
import { strings, type GameType } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import { useHomeFit } from '@/hooks/useHomeFit';

import { ImageCreditsView } from '@/components/host/ImageCreditsView';
import { ZoomPicker } from '@/components/host/catalog/zoom/ZoomPicker';
import { ImageThemeIcon as ImageThemeIconView } from '@/components/ui/ImageThemeIcon';
import { zoomGame } from '@/lib/zoomGame';
import { DEMO_CATALOG, DEMO_THEME_CATALOG } from './demoCatalog';
import { DEMO_IMAGE_CREDITS, DEMO_ZOOM_CATALOG, demoNineThemes } from './zoomScenarios';
import { demoThemeSource } from './demoThemeSource';

function openDemoPool(themes: string[], questionCount: number) {
  router.push({ pathname: '/debug/catalog', params: { pool: themes.join('|'), count: String(questionCount) } });
}

// Dessine-moi : fiche locale, comme dans le vrai catalogue.
const DEMO_ENTRIES = [...DEMO_CATALOG, ...DEMO_THEME_CATALOG, { id: DRAW_QUIZ_ID, ...DRAW_QUIZ_SUMMARY }];

// Démo de l'accueil, du catalogue et des fiches avec des quiz fictifs (développement uniquement).
// /debug/catalog : accueil (tuiles des jeux) ; &game=quiz|blindTest|bluff|draw : catalogue de ce jeu ;
// &blindtest=0 : tuile Blind test « Bientôt » ; &draw=0 : tuile Dessine-moi « Bientôt ». /debug/catalog?quiz=<id> ouvre une fiche (&settings=1 : feuille des réglages ouverte ; &categories=animal,sport : Dessine-moi) ;
// « Choisir ce quiz » revient au catalogue sans créer de partie. /debug/catalog?icons=1 (ou icons=genres) : icônes de
// thème de 18 à 64 px, sur la couleur de leur pastille, puis icônes des genres de blind test.
export default function CatalogDemoScreen() {
  const { quiz: quizId, settings: openSettings, icons, game, blindtest, draw, zoom, categories, played: playedParam, allThemes, pool, themes, count, edit, credits, animaux } = useLocalSearchParams<{
    // ?pool=Histoire|Sport&count=20 : fiche d'une partie tirée dans ces thèmes (questions fictives) ; &edit=1 : « Ta partie ».
    edit?: string;
    // &credits=1 : crédits des images de Blur.
    credits?: string;
    pool?: string;
    // &game=zoom&themes=Histoire|Sport&count=10 : fiche d'une partie de Blur (themes vide : « Mélange ») ;
    // &animaux=paw (ou une autre icône, même inconnue) : neuf thèmes, dont « Animaux ». ?icons=blur : palette de Blur.
    animaux?: string;
    themes?: string;
    count?: string;
    // &allThemes=1 (avec game=quiz) : grille « Tout voir » des thèmes.
    allThemes?: string;
    quiz?: string;
    settings?: string;
    icons?: string;
    game?: GameType;
    blindtest?: string;
    draw?: string;
    // &zoom=0 : Blur « Bientôt » ; &zoom=wait : interrupteur pas encore lu. &resume=1 : « Reprendre la partie ».
    zoom?: string;
    categories?: string;
    // &played=id1,id2 : quiz « déjà faits » (lot E).
    played?: string;
  }>();
  const played = new Set(playedParam ? playedParam.split(',') : []);
  const themeSource = useMemo(() => demoThemeSource(DEMO_ENTRIES), []);
  const [settings, setSettings] = useState<SessionSettings>(DEFAULT_SESSION_SETTINGS);
  const [sound, setSound] = useState<SoundSettings>(DEFAULT_SOUND_SETTINGS);
  const choice = pool ? themeGameChoice(DEMO_ENTRIES, pool.split('|'), Number(count)) : null;
  if (choice) {
    return <ThemeGameScreen entries={DEMO_ENTRIES} themes={choice.themes} count={choice.count} source={themeSource} start={() => router.back()} isCreating={false} initialEditing={edit === '1'} />;
  }
  const quiz = DEMO_ENTRIES.find((entry) => entry.id === quizId);

  if (credits === '1') return <ImageCreditsView state={{ kind: 'ready', credits: DEMO_IMAGE_CREDITS }} />;
  if (icons === '1' || icons === 'genres') return <ThemeIconGallery onlyGenres={icons === 'genres'} />;
  if (icons === 'blur') return <ImageThemeGallery />;
  if (icons === 'question') return <QuestionMarkGallery />;
  if (quiz) {
    return (
      <QuizDetails
        quiz={quiz}
        settings={settingsForGameType(categories ? { ...settings, drawCategories: categories.split(',') } : settings, quiz.gameType)}
        onSettingsChange={setSettings}
        sound={sound}
        onSoundChange={setSound}
        onChoose={() => router.back()}
        initialSettingsOpen={openSettings === '1'}
        isPlayed={played.has(quiz.id)}
      />
    );
  }
  // Dessine-moi (maquette D1) : choix des catégories, comme la vraie route.
  if (game === 'draw') {
    return (
      <DrawCategoryPicker
        onBack={() => router.setParams({ game: undefined })}
        onContinue={(ids) =>
          router.push({ pathname: '/debug/catalog', params: ids.length > 0 ? { quiz: DRAW_QUIZ_ID, categories: ids.join(',') } : { quiz: DRAW_QUIZ_ID } })
        }
      />
    );
  }
  const zoomEntries = animaux ? demoNineThemes(animaux) : DEMO_ZOOM_CATALOG;
  const zoomDemo = game === 'zoom' && count ? zoomGame(zoomEntries, themes ?? '', count) : null;
  if (zoomDemo) {
    return (
      <QuizDetails
        quiz={zoomDemo.summary}
        imageThemes={zoomDemo.chosenThemes}
        settings={withPool(settingsForGameType(settings, 'zoom'), zoomDemo.pool, zoomDemo.questionCount)}
        onSettingsChange={setSettings}
        sound={sound}
        onSoundChange={setSound}
        onChoose={() => router.back()}
        initialSettingsOpen={openSettings === '1'}
      />
    );
  }
  if (game === 'zoom') {
    return <ZoomPicker entries={zoomEntries} onBack={() => router.setParams({ game: undefined })} onContinue={() => undefined} />;
  }
  if (game === 'bluff') {
    return <BluffCatalog entries={DEMO_ENTRIES} played={played} onBack={() => router.setParams({ game: undefined })} onContinue={() => undefined} />;
  }
  if (game === 'blindTest') {
    return (
      <BlindTestCatalog
        entries={DEMO_ENTRIES}
        played={played}
        onOpenQuiz={(id) => router.push({ pathname: '/debug/catalog', params: { quiz: id } })}
        onBack={() => router.setParams({ game: undefined })}
      />
    );
  }
  if (game === 'quiz' && allThemes === '1') {
    return <AllThemesView themes={themeStats(DEMO_ENTRIES, played)} onBack={() => router.setParams({ allThemes: undefined })} onPlay={openDemoPool} />;
  }
  // CatalogView porte son propre écran.
  if (game) {
    return (
      <CatalogView
        entries={DEMO_ENTRIES}
        gameType={game}
        onOpenQuiz={(id) => router.push({ pathname: '/debug/catalog', params: { quiz: id } })}
        onBack={() => router.setParams({ game: undefined })}
        played={played}
        themes={
          game === 'quiz'
            ? {
                onPlay: openDemoPool,
                onSeeAll: () => router.setParams({ allThemes: '1' }),
              }
            : undefined
        }
      />
    );
  }
  return (
    <DemoHome blindtest={blindtest} draw={draw} zoom={zoom} onOpenGame={(type) => router.setParams({ game: type })} />
  );
}

// Accueil : mêmes mesures et mêmes liens que le vrai. ?zoom=0 : Blur « Bientôt » ; ?zoom=wait : pas encore lu ;
// ?resume=1 : « Reprendre la partie ».
function DemoHome({ blindtest, draw, zoom, onOpenGame }: { blindtest?: string; draw?: string; zoom?: string; onOpenGame: (game: GameType) => void }) {
  const fit = useHomeFit();
  const { resume } = useLocalSearchParams<{ resume?: string }>();
  return (
    <Screen scrollable={false}>
      <HomeView
        fit={fit}
        banner={resume === '1' ? <BigButton label={strings.catalog.resumeGame('FM57')} size="compact" singleLine onPress={() => undefined} /> : undefined}
        isZoomEnabled={zoom === 'wait' ? null : zoom !== '0'}
        isBlindTestEnabled={blindtest !== '0'}
        isDrawEnabled={draw !== '0'}
        onOpenGame={onOpenGame}
        onJoinWithCode={() => router.push('/join')}
        headerAction={
          <View style={styles.homeHeader}>
            <SupportHomeButton onPress={() => undefined} />
            <BadgesHomeButton />
          </View>
        }
      />
      <HomeFooterLinks />
    </Screen>
  );
}

const GALLERY_SIZES = [18, 28, 44, 64];

// Genres de blind test : couleur de la pastille Musique (les puces restent sur les thèmes).
const GALLERY_ROWS: { label: string; name: QuizIconName; color: string }[] = [
  ...ICON_THEMES.map((theme) => ({ label: theme, name: themeIconOf(theme), color: AppColors.themeChips[themeIconOf(theme)] })),
  ...GENRE_ICONS.map((name) => ({ label: name, name, color: AppColors.themeChips.note })),
];

// ?icons=question : le « ? » aux tailles de l'app, sur fond sombre et sur fond clair (affiches, puces), et tel
// qu'il est sur la tuile Quiz de l'accueil (disque encre, « ? » rose).
const QUESTION_SIZES = [18, 24, 32, 48, 64];
const QUESTION_BACKGROUNDS: { label: string; color: string }[] = [
  { label: 'Puce / affiche rose', color: AppColors.themeChips.question },
  { label: 'Fond clair (or)', color: AppColors.accent },
  { label: 'Fond sombre', color: AppColors.inkSurface },
];

function QuestionMarkGallery() {
  return (
    <Screen>
      {QUESTION_BACKGROUNDS.map(({ label, color }) => (
        <View key={label} style={styles.galleryRow}>
          {QUESTION_SIZES.map((size) => (
            <View key={size} style={[styles.galleryTile, { backgroundColor: color, padding: size / 4 }]}>
              <ThemeIcon name="question" size={size} />
            </View>
          ))}
          <Text style={styles.galleryLabel}>{label}</Text>
        </View>
      ))}
      <View style={styles.galleryRow}>
        {QUESTION_SIZES.map((size) => (
          <View key={size} style={[styles.galleryTile, { backgroundColor: AppColors.inkSurface, padding: size / 4, borderRadius: size }]}>
            <GameIcon game="quiz" size={size} color={AppColors.gameTiles.quiz} />
          </View>
        ))}
        <Text style={styles.galleryLabel}>Tuile Quiz</Text>
      </View>
    </Screen>
  );
}

// Palette des thèmes de Blur : chaque couleur avec son nom en encre (pastille), puis chaque icône à la taille des tuiles.
function ImageThemeGallery() {
  return (
    <Screen>
      <View style={styles.palette}>
        {IMAGE_THEME_COLORS.map((color) => (
          <Text key={color} style={[styles.paletteColor, { backgroundColor: AppColors.imageThemeColors[color] }]}>
            {color}
          </Text>
        ))}
      </View>
      <View style={styles.palette}>
        {(Object.keys(IMAGE_THEME_ICONS) as ImageThemeIcon[]).map((icon, index) => {
          const color = IMAGE_THEME_COLORS[index % IMAGE_THEME_COLORS.length];
          return (
            <View key={icon} style={styles.paletteIcon}>
              <View style={[styles.galleryTile, { backgroundColor: AppColors.imageThemeColors[color], padding: 9 }]}>
                <ImageThemeIconView theme="" look={{ icon, color }} size={30} />
              </View>
              <Text style={styles.paletteName}>{icon}</Text>
            </View>
          );
        })}
      </View>
    </Screen>
  );
}

function ThemeIconGallery({ onlyGenres }: { onlyGenres: boolean }) {
  return (
    <Screen>
      {GALLERY_ROWS.filter((row) => !onlyGenres || GENRE_ICONS.includes(row.name as GenreIconName)).map(({ label, name, color }) => (
        <View key={label} style={styles.galleryRow}>
          {GALLERY_SIZES.map((size) => (
            <View key={size} style={[styles.galleryTile, { backgroundColor: color, padding: size / 4 }]}>
              <ThemeIcon name={name} size={size} />
            </View>
          ))}
          <Text style={styles.galleryLabel}>{label}</Text>
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  homeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  galleryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  galleryTile: {
    borderRadius: 12,
  },
  palette: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  paletteColor: {
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.three,
    borderRadius: 12,
    color: AppColors.ink,
    fontFamily: AppFonts.black,
    fontSize: 14,
  },
  paletteIcon: {
    width: 72,
    alignItems: 'center',
    gap: 2,
  },
  paletteName: {
    color: AppColors.text,
    fontFamily: AppFonts.bold,
    fontSize: 12,
  },
  galleryLabel: {
    flex: 1,
    color: AppColors.text,
    fontFamily: AppFonts.black,
    fontSize: 12,
  },
});
