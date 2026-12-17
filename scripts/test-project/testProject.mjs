// Commun aux scripts d'essai de Blur (blur.mjs, apk.mjs, seed.mjs) : un seul projet accepté, quiz-in-test.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { checkedConfig, isTestProject, publicVariables, TEST_PROJECT } from './blurTrial.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
export const inRoot = (path) => join(root, path)

export function stop(message) {
  console.error(`✗ ${message}`)
  process.exit(1)
}

// Contrôle explicite, avant toute action : la production, une faute de frappe ou un oubli arrêtent le script.
export function requireTestProject(project) {
  if (!isTestProject(project)) stop(`refusé : ces scripts n'acceptent que « ${TEST_PROJECT} » (reçu : « ${project ?? 'rien'} »).`)
}

// La CLI Firebase est un script .cmd sous Windows : elle demande un shell. Arguments fixes, projet imposé ici.
export function firebase(commandArgs, options = {}) {
  return execFileSync('firebase', [...commandArgs, '--project', TEST_PROJECT], { cwd: root, shell: process.platform === 'win32', stdio: 'inherit', ...options })
}

// Configuration publique du projet de test, demandée à Firebase : aucun fichier .env n'est lu.
export function readTestConfig() {
  const answer = firebase(['apps:sdkconfig', 'WEB', '--json'], { stdio: ['ignore', 'pipe', 'inherit'], encoding: 'utf8' })
  const { config, error } = checkedConfig(JSON.parse(answer.slice(answer.indexOf('{'))).result?.sdkConfig ?? {}, TEST_PROJECT)
  if (error) stop(error)
  return config
}

// Variables d'une construction d'essai, le temps de la commande. TEMP à part : le cache d'Expo garde les réglages déjà
// injectés et il est commun à tous les dossiers du PC ; sans cela, un export de production pourrait reprendre ceux du test.
export function testBuildEnv(config, extra = {}) {
  const temp = join(tmpdir(), 'quizin-essai')
  if (!existsSync(temp)) mkdirSync(temp, { recursive: true })
  const { APP_VARIANT: _variant, CAST_RECEIVER_APP_ID: _cast, VITE_BLUR_ESSAI: _blur, VITE_FIREBASE_EMULATOR: _emulator, ...inherited } = process.env
  return { ...inherited, ...publicVariables(config), EXPO_NO_DOTENV: '1', NODE_ENV: 'production', TEMP: temp, TMP: temp, TMPDIR: temp, ...extra }
}
