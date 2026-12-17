// Prépare l'essai en famille de Blur dans le projet Firebase de TEST, quiz-in-test, et refuse tout autre projet.
// Procédure complète, commande par commande : docs/essai-famille-blur.md. Usage (depuis la racine) :
//   node scripts/test-project/blur.mjs quiz-in-test             → construit tout sur le PC, n'envoie rien
//   node scripts/test-project/blur.mjs quiz-in-test --execute   → construit, puis envoie les règles, la TV avec ses images,
//                                                                 le site des joueurs, les questions et les interrupteurs (Blur, blind test)
//   node scripts/test-project/blur.mjs quiz-in-test --reglages  → secours : appli et TV servies par ce PC
//   node scripts/test-project/blur.mjs --fin                    → fin du secours (efface les deux fichiers de réglages)
// Avant : npm run build et npm run images:essai dans content/.
import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { networkInterfaces } from 'node:os'
import { join } from 'node:path'

import { blurCatalog, envFiles, fillCommands, localAddresses, PLAYERS_PORT, TEST_PROJECT, TEST_SITES, testDeployConfig } from './blurTrial.mjs'
import { settingsProblems } from './buildCheck.mjs'
import { firebase, inRoot, readTestConfig, requireTestProject, stop, testBuildEnv } from './testProject.mjs'

const OUT = 'scripts/test-project/out'
const ENV_PATHS = { app: 'app/.env.development.local', tv: 'receiver/.env.test' }
const TV_URL = `https://${TEST_SITES.tv}.web.app`
const args = process.argv.slice(2)
const has = (flag) => args.includes(flag)

function readJson(path, command) {
  if (!existsSync(inRoot(path))) stop(`${path} absent. Lance d'abord : npm --prefix content run ${command}`)
  return JSON.parse(readFileSync(inRoot(path), 'utf8'))
}

// Catalogue normal et images d'essai, avec l'adresse des images sur le projet de test.
function prepareContent() {
  const quizzes = readJson('content/import/quizzes.json', 'build')
  const questions = readJson('content/import/questions.json', 'build')
  const images = readJson('receiver/blur-essai/questions.json', 'images:essai')
  const looks = JSON.parse(readFileSync(inRoot('content/image-themes.json'), 'utf8'))
  const blur = blurCatalog(images, `${TV_URL}/images`, looks)
  rmSync(inRoot(OUT), { recursive: true, force: true })
  mkdirSync(inRoot(OUT), { recursive: true })
  const write = (name, value) => writeFileSync(inRoot(`${OUT}/${name}`), JSON.stringify(value, null, 2))
  write('firebase.json', testDeployConfig(JSON.parse(readFileSync(inRoot('firebase.json'), 'utf8'))))
  cpSync(inRoot('database.rules.json'), inRoot(`${OUT}/database.rules.json`))
  write('quizzes.json', { ...quizzes, ...blur.quizzes })
  write('questions.json', { ...questions, ...blur.questions })
  console.log(`✓ ${images.length} images d'essai et ${Object.keys(quizzes).length} autres quiz prêts`)
  return images[0].image.full
}

// TV et site des joueurs, construits pour le projet de test dans des dossiers à part : receiver/dist et app/dist ne
// changent pas. Les images d'essai sont ajoutées à la TV à chaque fois : un envoi remplace tout le site.
function buildSites() {
  const env = testBuildEnv(readTestConfig())
  const node = (folder, script, ...options) => execFileSync(process.execPath, [script, ...options], { cwd: inRoot(folder), env, stdio: 'inherit' })
  const tv = inRoot(`${OUT}/tv`)
  const players = inRoot(`${OUT}/joueurs`)
  node('receiver', 'node_modules/vite/bin/vite.js', 'build', '--outDir', tv, '--emptyOutDir')
  node('app', 'node_modules/expo/bin/cli', 'export', '--platform', 'web', '--output-dir', players, '--clear')
  node('app', 'scripts/checkWebFonts.mjs', players)
  cpSync(inRoot('receiver/blur-essai/images'), join(tv, 'images'), { recursive: true })
  for (const [name, folder] of [['TV', tv], ['site des joueurs', players]]) {
    const problems = settingsProblems(readFolder(folder))
    if (problems.length > 0) stop(`${name} refusé, rien n'a été envoyé : ${problems.join(' ; ')}`)
  }
  console.log('✓ TV et site des joueurs construits et contrôlés : projet de test seulement')
}

const readFolder = (folder) =>
  readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => ({ name: entry.name, data: readFileSync(join(entry.parentPath, entry.name)) }))

// Une image doit répondre avant d'écrire son adresse dans la base.
async function waitForImage(name) {
  const url = `${TV_URL}/images/${name}`
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const response = await fetch(url).catch(() => null)
    if (response?.ok && response.headers.get('content-type') === 'image/webp') return
    await new Promise((resolve) => setTimeout(resolve, 3000))
  }
  stop(`les images ne répondent pas (${url}). La base n'a pas été remplie.`)
}

async function send() {
  const firstImage = prepareContent()
  buildSites()
  const commands = [['deploy', '--only', 'database,hosting', '--config', `${OUT}/firebase.json`], ...fillCommands(OUT)]
  if (!has('--execute')) {
    console.log(`Avec --execute, ces commandes partiraient vers « ${TEST_PROJECT} » :`)
    for (const command of commands) console.log(`  firebase ${command.join(' ')} --project ${TEST_PROJECT}`)
    console.log('Rien n’a été envoyé.')
    return
  }
  const [deploySites, ...fillDatabase] = commands
  firebase(deploySites)
  await waitForImage(firstImage)
  for (const command of fillDatabase) firebase(command)
  console.log('✓ Projet de test rempli, Blur et blind test ouverts dans ce projet seulement.')
  console.log(`  TV : ${TV_URL}/?code=CODE`)
  console.log(`  Joueurs : https://${TEST_SITES.players}.web.app/join`)
}

function connect() {
  const [found, ...others] = localAddresses(networkInterfaces())
  const ip = args.find((arg) => arg.startsWith('--ip='))?.slice('--ip='.length) ?? found
  if (!ip) stop('adresse du PC introuvable : vérifie que le PC est sur le Wi-Fi.')
  const files = envFiles(readTestConfig(), TEST_PROJECT, ip)
  if (files.error) stop(files.error)
  for (const [key, path] of Object.entries(ENV_PATHS)) writeFileSync(inRoot(path), files[key])
  console.log(`✓ L'appli et la TV de ce PC utilisent le projet de test « ${TEST_PROJECT} ».`)
  console.log(`  Adresse des joueurs : http://${ip}:${PLAYERS_PORT}/join`)
  if (others.length > 0) console.log(`  Si elle ne s'ouvre pas sur un téléphone, relance avec --ip=${others.join(' ou --ip=')}`)
}

function disconnect() {
  for (const path of Object.values(ENV_PATHS)) rmSync(inRoot(path), { force: true })
  console.log('✓ Réglages d’essai effacés.')
}

if (has('--fin')) disconnect()
else {
  requireTestProject(args.find((arg) => !arg.startsWith('--')))
  if (has('--reglages')) connect()
  else await send()
}
