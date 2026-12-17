// Catalogue de Blur : un quiz d'images par thème, tel que l'appli l'attend. Commun au lancement (images:build) et aux
// essais (scripts/test-project). Logique pure, testée dans tests/unit/imageCatalog.test.ts et blurTrial.test.ts.
const LEVELS = ['easy', 'medium', 'hard']
const LEVEL_LABELS = ['Facile', 'Moyen', 'Difficile']

const slug = (text) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

// images : sortie d'images:build ; imagesUrl : adresse publique du dossier des images ; looks : icône et couleur de chaque thème
// (content/image-themes.json) ; prefix : début des identifiants.
export function blurCatalog(images, imagesUrl, looks = {}, prefix = 'blur-') {
  const quizzes = {}
  const questions = {}
  for (const { theme, image, ...question } of images) {
    const id = `${prefix}${slug(theme)}`
    questions[id] ??= []
    questions[id].push({ ...question, image: { ...image, full: `${imagesUrl}/${image.full}`, detail: `${imagesUrl}/${image.detail}` } })
    quizzes[id] ??= {
      title: `Blur : ${theme}`,
      theme,
      gameType: 'zoom',
      language: 'fr',
      difficulty: 0,
      difficultyLabel: '',
      questionCount: 0,
      estimatedMinutes: 5,
      levelCounts: { easy: 0, medium: 0, hard: 0 },
      ...(looks[theme] && { themeIcon: looks[theme].icon, themeColor: looks[theme].color }),
    }
    quizzes[id].questionCount += 1
    quizzes[id].levelCounts[LEVELS[question.difficulty - 1]] += 1
  }
  for (const [id, quiz] of Object.entries(quizzes)) {
    const average = questions[id].reduce((sum, { difficulty }) => sum + difficulty, 0) / questions[id].length
    quiz.difficulty = Math.round(average * 100) / 100
    quiz.difficultyLabel = LEVEL_LABELS[Math.round(average) - 1]
  }
  return { quizzes, questions }
}

// Sous-dossier des images dans le dossier publié, donc dans leurs adresses.
export const IMAGES_FOLDER = 'images'

// Adresse de l'hébergeur (content/images-host.json), le seul endroit où elle est écrite.
export function imagesBaseUrl(host) {
  const url = host?.baseUrl
  if (typeof url !== 'string' || !/^https:\/\/[a-z0-9.-]+$/.test(url)) throw new Error('content/images-host.json : « baseUrl » doit être une adresse https, sans dossier ni barre à la fin.')
  return `${url}/${IMAGES_FOLDER}`
}

// Fichier _headers de Cloudflare (Workers avec fichiers statiques), à la racine du dossier publié. Les images seulement : leur nom change avec leur contenu, jamais celui des crédits.
export function headersFile() {
  return `/${IMAGES_FOLDER}/*\n  Cache-Control: public, max-age=31536000, immutable\n  Access-Control-Allow-Origin: *\n`
}
