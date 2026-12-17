// Logique pure de l'essai en famille de Blur (blur.mjs et apk.mjs), testée dans tests/unit/blurTrial.test.ts.
import { blurCatalog as launchCatalog } from '../../content/scripts/images/catalog.mjs'

export const PRODUCTION_PROJECT = 'quiz-in-7dbd6'
// Seul projet accepté, et ses deux sites : mêmes noms dans shared/testSites.ts.
export const TEST_PROJECT = 'quiz-in-test'
export const TEST_SITES = { tv: TEST_PROJECT, players: `${TEST_PROJECT}-joueurs` }
export const TEST_DATABASE = `${TEST_PROJECT}-default-rtdb`
export const PLAYERS_PORT = 8081

export function isTestProject(project) {
  return project === TEST_PROJECT
}

// Configuration d'envoi du projet de test, tirée de firebase.json : mêmes en-têtes et mêmes pages que la production, mais
// seulement les sites et la base de test, sans reconstruction automatique (elle prendrait les réglages de production).
export function testDeployConfig({ hosting }) {
  const site = (target, name, folder) => {
    const { target: _target, predeploy: _predeploy, ...rest } = hosting.find((entry) => entry.target === target)
    return { ...rest, site: name, public: folder }
  }
  return {
    database: [{ instance: TEST_DATABASE, rules: 'database.rules.json' }],
    hosting: [site('tv', TEST_SITES.tv, 'tv'), site('players', TEST_SITES.players, 'joueurs')],
  }
}

// Même catalogue qu'au lancement, avec des identifiants d'essai.
export function blurCatalog(images, imagesUrl, looks = {}) {
  return launchCatalog(images, imagesUrl, looks, 'blur-essai-')
}

// Remplissage de la base de TEST, un nœud à la fois : contenu, puis Blur et le blind test ouverts. La base est nommée
// dans chaque commande : aucune ne peut viser la production.
export function fillCommands(out) {
  const write = (path, ...value) => ['database:set', path, ...value, '--instance', TEST_DATABASE, '--force']
  return [
    write('/quizzes', `${out}/quizzes.json`),
    write('/questions', `${out}/questions.json`),
    write('/config/zoomEnabled', '--data', 'true'),
    write('/config/blindTestV2Enabled', '--data', 'true'),
  ]
}

// Adresses du PC sur le réseau de la maison, la plus probable d'abord (jamais une carte virtuelle).
export function localAddresses(interfaces) {
  return Object.entries(interfaces)
    .filter(([name]) => !/virtual|vethernet|vmware|wsl|docker|loopback|vpn|tailscale/i.test(name))
    .flatMap(([name, entries]) =>
      (entries ?? [])
        .filter((entry) => entry.family === 'IPv4' && !entry.internal && !entry.address.startsWith('169.254.'))
        .map((entry) => ({ address: entry.address, rank: /wi-?fi|wlan/i.test(name) ? 0 : 1 })),
    )
    .sort((a, b) => a.rank - b.rank)
    .map(({ address }) => address)
}

const CONFIG_NAMES = {
  apiKey: 'API_KEY',
  authDomain: 'AUTH_DOMAIN',
  databaseURL: 'DATABASE_URL',
  projectId: 'PROJECT_ID',
  storageBucket: 'STORAGE_BUCKET',
  messagingSenderId: 'MESSAGING_SENDER_ID',
  appId: 'APP_ID',
}

// Configuration Firebase reçue : la bonne, complète, ou la raison du refus.
export function checkedConfig(config, project) {
  if (!config.databaseURL) return { error: 'la base de données du projet de test n’existe pas encore (étape « Realtime Database » de la console).' }
  const missing = Object.keys(CONFIG_NAMES).filter((key) => !config[key])
  if (missing.length > 0) return { error: `configuration incomplète : ${missing.join(', ')}` }
  if (config.projectId !== project || !config.databaseURL.includes(project)) return { error: `la configuration reçue n'est pas celle de « ${project} ».` }
  return { config }
}

// Réglages d'une construction d'essai : appli et site des joueurs (EXPO_PUBLIC_), TV (VITE_).
export function publicVariables(config) {
  const entries = ['EXPO_PUBLIC_', 'VITE_'].flatMap((prefix) => [
    ...Object.entries(CONFIG_NAMES).map(([key, name]) => [`${prefix}FIREBASE_${name}`, config[key]]),
    [`${prefix}TEST_SITES`, '1'],
  ])
  return Object.fromEntries(entries)
}

// Essai servi par le PC : contenu des deux fichiers de réglages, ou la raison du refus.
export function envFiles(received, project, ip) {
  const { config, error } = checkedConfig(received, project)
  if (error) return { error }
  const lines = (prefix) => Object.entries(CONFIG_NAMES).map(([key, name]) => `${prefix}FIREBASE_${name}=${config[key]}`)
  return {
    app: `${lines('EXPO_PUBLIC_').join('\n')}\n`,
    tv: `${[...lines('VITE_'), `VITE_PLAYERS_SITE_URL=http://${ip}:${PLAYERS_PORT}`].join('\n')}\n`,
  }
}
