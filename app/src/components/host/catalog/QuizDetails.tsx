import { QUESTIONS_PER_GAME } from '@shared/constants';
import { drawCategoriesOf } from '@shared/drawWords';
import { gameQuestionCount, poolOf } from '@shared/questionPool';
import { estimateGameMinutes, quizLevel, titleMentionsLevel } from '@shared/quizCatalog';
import type { QuizSummary, SessionSettings, SoundSettings } from '@shared/types';
import { themeTags } from '@shared/zoomChoice';
import { isImageGame } from '@shared/zoomGame';
import { useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { BackButton } from '@/components/ui/BackButton';
import { BigButton } from '@/components/ui/BigButton';
import { BluffRulesLink, BluffRulesSheet } from '@/components/ui/BluffRules';
import { ImageThemeIcon, imageThemeColor } from '@/components/ui/ImageThemeIcon';
import type { MeasureTarget } from '@/components/ui/measureTarget';
import { Screen } from '@/components/ui/Screen';
import { textStyles } from '@/components/ui/textStyles';
import { AppColors, AppFonts, AppSizes, DISPLAY_LINE_HEIGHT, TEXT_FIT_SAFETY } from '@/constants/appTheme';
import { strings } from '@/constants/strings';
import { Spacing } from '@/constants/theme';
import type { ChosenImageTheme } from '@/lib/zoomGame';

import { GameSettingsCard } from './GameSettingsCard';
import { GameSettingsSheet } from './GameSettingsSheet';
import { QuizPoster } from './QuizPoster';

// Hauteur de la grande affiche : environ un quart de l'écran, pour que la fiche tienne sans défiler.
const POSTER_SCREEN_SHARE = 0.26;
const POSTER_MIN_HEIGHT = 140;
const POSTER_MAX_HEIGHT = 300;

interface QuizDetailsProps {
  quiz: QuizSummary;
  settings: SessionSettings;
  // Blur : thèmes choisis, en pastilles à partir de trois ; vide ou absent : « Mélange ».
  imageThemes?: readonly ChosenImageTheme[];
  onSettingsChange: (settings: SessionSettings) => void;
  // Son de la TV, réglé dans la même feuille (mémorisé sur le téléphone).
  sound: SoundSettings;
  onSoundChange: (sound: SoundSettings) => void;
  onChoose: () => void;
  isCreating?: boolean;
  error?: string | null;
  // Ligne grise « Réf. : … » sous l'erreur de création.
  errorReference?: string | null;
  // Raison pour laquelle le quiz ne peut pas être choisi (blind test désactivé) : bouton bloqué.
  unavailableReason?: string;
  // Quiz déjà joué sur ce téléphone (lot E) : étiquette « Déjà fait ».
  isPlayed?: boolean;
  // Démo (/debug/catalog) : feuille des réglages déjà ouverte.
  initialSettingsOpen?: boolean;
  // Tutoriel d'accueil : boutons mesurés pour les mettre en avant.
  targets?: { choose: MeasureTarget; settings: MeasureTarget };
}

function posterWidthFor(screenHeight: number): number {
  const height = Math.min(POSTER_MAX_HEIGHT, Math.max(POSTER_MIN_HEIGHT, screenHeight * POSTER_SCREEN_SHARE));
  return Math.round(height / AppSizes.posterRatio);
}

// Fiche d'un quiz (maquettes S2 et R2) : grande affiche, informations, puis « Choisir ce quiz » et la
// carte des réglages, fixés en bas de l'écran pour être atteints sans défiler. La carte ouvre la feuille.
export function QuizDetails(props: QuizDetailsProps) {
  const { quiz, settings, onSettingsChange, sound, onSoundChange, onChoose, isCreating = false, error, errorReference, unavailableReason } = props;
  const { initialSettingsOpen = false, isPlayed = false, imageThemes = [], targets } = props;
  const { height } = useWindowDimensions();
  const [isSettingsOpen, setIsSettingsOpen] = useState(initialSettingsOpen);
  const [isRulesOpen, setIsRulesOpen] = useState(false);
  const levelLabel = strings.catalog.difficultyLevels[quizLevel(quiz)];
  const isImages = isImageGame(settings);
  // Un seul thème : son icône sur l'affiche.
  const singleImageTheme = imageThemes.length === 1 ? imageThemes[0] : undefined;
  const questionCount = poolOf(settings) ? gameQuestionCount(settings) : Math.min(quiz.questionCount, QUESTIONS_PER_GAME);

  const footer = (
    <View style={styles.footer}>
      {error && <Text style={textStyles.error}>{error}</Text>}
      {error && errorReference && <Text style={textStyles.muted}>{errorReference}</Text>}
      {unavailableReason && <Text style={textStyles.error}>{unavailableReason}</Text>}
      <View {...targets?.choose}>
        <BigButton
          label={isCreating ? strings.quizSetup.creating : quiz.gameType === 'draw' || isImages ? strings.quizSetup.createGameButton : strings.quizSetup.createButton}
          onPress={onChoose}
          disabled={isCreating || unavailableReason !== undefined}
        />
      </View>
      <View {...targets?.settings}>
        <GameSettingsCard settings={settings} onPress={() => setIsSettingsOpen(true)} />
      </View>
    </View>
  );

  return (
    <Screen footer={footer}>
      <View style={styles.content}>
        <View style={styles.posterBox}>
          <View style={styles.back}>
            <BackButton />
          </View>
          <QuizPoster
            title={quiz.title}
            poster={quiz.poster}
            theme={quiz.theme}
            icon={quiz.icon}
            renderIcon={singleImageTheme && ((size) => <ImageThemeIcon {...singleImageTheme} size={size} />)}
            width={posterWidthFor(height)}
          />
        </View>
        <Text style={styles.title} numberOfLines={3}>
          {quiz.title}
        </Text>
        <Text style={styles.meta}>
          {isImages
            ? strings.quizSetup.zoomMeta(questionCount, estimateGameMinutes(questionCount, settings))
            : strings.quizSetup.meta(questionCount, estimateGameMinutes(questionCount, settings), quiz.gameType === 'draw')}
        </Text>
        <View style={styles.tags}>
          {/* Pas répété quand le titre le dit déjà (« Années 2010 : tous niveaux »). */}
          {!isImages && !titleMentionsLevel(quiz.title, levelLabel) && <Tag label={levelLabel} color={AppColors.tags.difficulty} />}
          <Tag label={strings.quizSetup.audiences[quiz.audience]} color={AppColors.tags.audience} />
          <Tag label={strings.catalog.gameTypes[quiz.gameType]} color={AppColors.tags.gameType} />
          {quiz.explicitLyrics && <Tag label={strings.catalog.explicitLyrics} color={AppColors.tags.explicit} />}
          {isPlayed && <Tag label={strings.catalog.played} color={AppColors.correct} />}
        </View>
        {quiz.gameType === 'draw' && (
          <Text style={styles.meta}>{strings.quizSetup.drawCategories(drawCategoriesOf(settings.drawCategories))}</Text>
        )}
        <ThemeTags themes={imageThemes} />
        {quiz.description !== '' && (
          <Text style={styles.description} numberOfLines={4}>
            {quiz.description}
          </Text>
        )}
        {/* Blind test : mention de la source des extraits (aussi à chaque révélation sur la TV). */}
        {quiz.gameType === 'blindTest' && <Text style={styles.credit}>{strings.quizSetup.audioCredit}</Text>}
        {quiz.gameType === 'bluff' && <BluffRulesLink onPress={() => setIsRulesOpen(true)} />}
      </View>
      {quiz.gameType === 'bluff' && <BluffRulesSheet isOpen={isRulesOpen} onClose={() => setIsRulesOpen(false)} />}

      <GameSettingsSheet
        visible={isSettingsOpen}
        settings={settings}
        onChange={onSettingsChange}
        sound={sound}
        onSoundChange={onSoundChange}
        onClose={() => setIsSettingsOpen(false)}
      />
    </Screen>
  );
}

function Tag({ label, color }: { label: string; color: string }) {
  return <Text style={[styles.tag, { backgroundColor: color }]}>{label}</Text>;
}

// Blur, à partir de trois thèmes : une pastille par thème, de la couleur de ce thème dans les catalogues.
function ThemeTags({ themes }: { themes: readonly ChosenImageTheme[] }) {
  const texts = strings.catalog.zoomChoice;
  const { shown, hiddenCount } = themeTags(themes);
  if (shown.length === 0) return null;
  return (
    <View style={styles.tags} accessible accessibilityLabel={texts.themesLine(themes.map(({ theme }) => theme))}>
      {shown.map(({ theme, look }) => (
        <ThemeTag key={theme} label={theme} color={imageThemeColor(theme, look)} />
      ))}
      {hiddenCount > 0 && <ThemeTag label={texts.moreThemes(hiddenCount)} color={AppColors.text} />}
    </View>
  );
}

// Même pastille que Tag, le fond à part du texte : la marge de sécurité d'Android remplacerait sinon celle de droite.
function ThemeTag({ label, color }: { label: string; color: string }) {
  return (
    <View style={[styles.themeTag, { backgroundColor: color }]}>
      <Text style={styles.themeTagLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: Spacing.three,
  },
  posterBox: {
    alignItems: 'center',
  },
  back: {
    position: 'absolute',
    top: 0,
    left: 0,
    zIndex: 1,
  },
  // Marge en plus : les accents de Bowlby One montent haut au-dessus des capitales.
  title: {
    marginTop: Spacing.two,
    color: AppColors.accent,
    fontFamily: AppFonts.display,
    fontSize: AppSizes.textLarge,
    lineHeight: Math.round(AppSizes.textLarge * DISPLAY_LINE_HEIGHT),
    textTransform: 'uppercase',
  },
  meta: {
    marginTop: -Spacing.two,
    color: AppColors.textMuted,
    fontFamily: AppFonts.extraBold,
    fontSize: 15,
  },
  tags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  tag: {
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.half,
    borderRadius: AppSizes.radiusPill,
    overflow: 'hidden',
    color: AppColors.onTag,
    fontFamily: AppFonts.black,
    fontSize: 14,
  },
  themeTag: {
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.half,
    borderRadius: AppSizes.radiusPill,
  },
  themeTagLabel: {
    color: AppColors.onTag,
    fontFamily: AppFonts.black,
    fontSize: 14,
    ...TEXT_FIT_SAFETY,
  },
  description: {
    color: AppColors.text,
    fontFamily: AppFonts.extraBold,
    fontSize: 16,
    lineHeight: 22,
  },
  footer: {
    gap: Spacing.three,
  },
  credit: {
    color: AppColors.textMuted,
    fontFamily: AppFonts.bold,
    fontSize: 13,
  },
});
