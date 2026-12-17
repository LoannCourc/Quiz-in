// APK autonome de « Quiz'in Dev », branché sur le projet de TEST quiz-in-test : l'appli marche sans le PC.
// Procédure : docs/essai-famille-blur.md. Usage (depuis la racine) :
//   node scripts/test-project/apk.mjs quiz-in-test             → vérifie que tout est prêt, ne fabrique rien
//   node scripts/test-project/apk.mjs quiz-in-test --execute   → fabrique, contrôle, puis range dans C:\dev\apk-essai
//   node scripts/test-project/apk.mjs quiz-in-test --controle  → contrôle seulement l'APK déjà rangé
// Un APK refusé par le contrôle n'est jamais rangé. Aucun AAB, aucun envoi.
import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'

import { apkProblems, DEV_APP_ID, readZip } from './buildCheck.mjs'
import { inRoot, readTestConfig, requireTestProject, stop, testBuildEnv } from './testProject.mjs'

const ANDROID = inRoot('app/android')
const BUILT = join(ANDROID, 'app/build/outputs/apk/release/app-release.apk')
const LINKED_BUILT = join(ANDROID, 'app/build/outputs/apk/debug/app-debug.apk')
const STORE = inRoot('../apk-essai')
const STANDALONE = join(STORE, 'Quizin-Dev-autonome.apk')
const LINKED = join(STORE, 'Quizin-Dev-relie-au-PC.apk')
const args = process.argv.slice(2)

function aapt2() {
  const sdk = process.env.ANDROID_HOME ?? join(process.env.LOCALAPPDATA ?? '', 'Android/Sdk')
  const folder = join(sdk, 'build-tools')
  const versions = existsSync(folder) ? readdirSync(folder).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })) : []
  const tool = versions.map((version) => join(folder, version, process.platform === 'win32' ? 'aapt2.exe' : 'aapt2')).findLast(existsSync)
  return tool ?? stop('outils Android introuvables (aapt2).')
}

function check(path) {
  if (!existsSync(path)) stop(`APK absent : ${path}`)
  const appId = execFileSync(aapt2(), ['dump', 'packagename', path], { encoding: 'utf8' }).trim()
  const problems = apkProblems(readZip(readFileSync(path)), appId)
  if (problems.length > 0) stop(`APK REFUSÉ, ne l'installe pas :\n  ${problems.join('\n  ')}`)
  console.log(`✓ APK contrôlé : ${DEV_APP_ID}, code intégré, base de test, aucun réglage de production`)
}

// Le dossier Android de la dernière fabrication doit déjà être celui de « Quiz'in Dev ».
function checkReady() {
  const gradle = join(ANDROID, 'app/build.gradle')
  if (!existsSync(gradle) || !readFileSync(gradle, 'utf8').includes(`applicationId '${DEV_APP_ID}'`)) {
    stop('app/android n’est pas celui de « Quiz’in Dev » : refais les étapes 2, 5 et 6 de la partie G du guide.')
  }
  aapt2()
}

// L'APK relié au PC est mis de côté une fois, pour pouvoir y revenir.
function keepLinkedApk() {
  mkdirSync(STORE, { recursive: true })
  if (!existsSync(LINKED) && existsSync(LINKED_BUILT)) copyFileSync(LINKED_BUILT, LINKED)
  console.log(existsSync(LINKED) ? `✓ APK relié au PC gardé : ${LINKED}` : '! APK relié au PC introuvable : pour y revenir, il faudra le refabriquer.')
}

function build() {
  const env = testBuildEnv(readTestConfig(), { APP_VARIANT: 'development', GRADLE_OPTS: '-Dorg.gradle.parallel=false -Dorg.gradle.workers.max=2' })
  // Jamais un ancien APK pris pour le nouveau.
  for (const path of [STANDALONE, BUILT]) rmSync(path, { force: true })
  // --rerun : les réglages ne comptent pas pour Gradle, qui garderait sinon le code d'une fabrication précédente.
  const tasks = [':app:createBundleReleaseJsAndAssets', '--rerun', ':app:assembleRelease', '-PreactNativeArchitectures=arm64-v8a', '--no-daemon']
  const isWindows = process.platform === 'win32'
  execFileSync(isWindows ? '.\\gradlew.bat' : './gradlew', tasks, { cwd: ANDROID, env, shell: isWindows, stdio: 'inherit' })
  check(BUILT)
  copyFileSync(BUILT, STANDALONE)
  console.log(`✓ APK prêt à transférer : ${STANDALONE}`)
}

requireTestProject(args.find((arg) => !arg.startsWith('--')))
if (args.includes('--controle')) check(STANDALONE)
else {
  checkReady()
  if (args.includes('--execute')) {
    keepLinkedApk()
    build()
  } else console.log('✓ Tout est prêt. Rien n’a été fabriqué : ajoute --execute pour fabriquer l’APK.')
}
