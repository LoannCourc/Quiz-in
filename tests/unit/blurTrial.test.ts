// Essai en famille de Blur : jamais la production, catalogue lisible par l'appli, réglages du bon projet.
import { spawnSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, test } from 'vitest'

// @ts-expect-error script Node sans types
import { blurCatalog, envFiles, fillCommands, isTestProject, localAddresses, testDeployConfig } from '../../scripts/test-project/blurTrial.mjs'
import { parseQuizCatalog, parseZoomQuestions } from '../../shared/quizValidation'
import { drawZoomGame, isZoomQuestion } from '../../shared/zoomGame'
import { ZOOM_QUESTIONS } from './zoomFixtures'

const THEMES = ['Géographie', 'Science et nature']
const name = (digit: number, suffix: string) => `${String(digit).repeat(15)}${suffix}.webp`
const IMAGES = ZOOM_QUESTIONS.filter(isZoomQuestion).slice(0, 9).map((question, index) => ({
  ...question,
  id: `image-${index}`,
  theme: THEMES[index % 2],
  image: { ...question.image, full: name(index, 'a'), detail: name(index, 'b') },
}))
const CONFIG = {
  apiKey: 'k', authDomain: 'a', databaseURL: 'https://quiz-in-test-default-rtdb.europe-west1.firebasedatabase.app',
  projectId: 'quiz-in-test', storageBucket: 's', messagingSenderId: 'm', appId: 'i',
}

// Tout est lu par l'appli, sans rien d'ignoré, et une partie peut être tirée.
function expectPlayable(images: readonly unknown[], count: number) {
  const { quizzes, questions } = blurCatalog(images, 'https://quiz-in-test.web.app/images')
  const catalog = parseQuizCatalog(quizzes)
  expect(catalog.ignoredCount).toBe(0)
  const candidates = catalog.valid.flatMap((quiz) => {
    const parsed = parseZoomQuestions(questions[quiz.id])
    expect(parsed.ignoredCount).toBe(0)
    expect(parsed.valid).toHaveLength(quiz.questionCount)
    return parsed.valid.map((question) => ({ ref: `${quiz.id}/${question.id}`, theme: quiz.theme, level: 'easy' as const }))
  })
  expect(drawZoomGame(candidates, [...new Set(catalog.valid.map((quiz) => quiz.theme))], count, {})?.questionCount).toBe(count)
}

describe('essai en famille de Blur', () => {
  test('un seul projet accepté : quiz-in-test, exactement', () => {
    for (const project of ['quiz-in-7dbd6', 'default', 'quizin-play', 'quiz-in-test-4f2a1', 'Quiz-in-test', 'quiz-in-test ', 'quiz-in-test; rm', '', undefined]) expect(isTestProject(project)).toBe(false)
    expect(isTestProject('quiz-in-test')).toBe(true)
  })

  // Les scripts s'arrêtent à ce contrôle, avant toute lecture et toute commande Firebase.
  test.each(['blur.mjs', 'apk.mjs', 'seed.mjs'])('%s refuse de tourner sur un autre projet, même avec --execute', (script) => {
    for (const args of [['quiz-in-7dbd6', '--execute'], ['--execute'], ['quiz-in-test-joueurs', '--execute']]) {
      const run = spawnSync(process.execPath, [resolve(__dirname, '../../scripts/test-project', script), ...args], { encoding: 'utf8', env: { PATH: '' } })
      expect(run.status).toBe(1)
      expect(run.stderr).toContain('refusé')
      expect(run.stdout).toBe('')
    }
  })

  test('configuration d’envoi : seulement les sites et la base de test, sans reconstruction automatique', () => {
    const root = JSON.parse(readFileSync(resolve(__dirname, '../../firebase.json'), 'utf8'))
    const config = testDeployConfig(root)
    expect(Object.keys(config)).toEqual(['database', 'hosting'])
    expect(config.database).toEqual([{ instance: 'quiz-in-test-default-rtdb', rules: 'database.rules.json' }])
    expect(config.hosting.map(({ site, public: folder }: { site: string; public: string }) => [site, folder])).toEqual([['quiz-in-test', 'tv'], ['quiz-in-test-joueurs', 'joueurs']])
    for (const entry of config.hosting) {
      expect(entry).not.toHaveProperty('target')
      expect(entry).not.toHaveProperty('predeploy')
    }
    expect(config.hosting[1].rewrites).toEqual(root.hosting[1].rewrites)
    expect(JSON.stringify(config)).not.toMatch(/quiz-in-7dbd6|quizin-play/)
  })

  test('remplissage : Blur et blind test ouverts, seulement dans la base de test', () => {
    const commands: string[][] = fillCommands('out')
    expect(commands.map(([action, path]) => [action, path])).toEqual(['/quizzes', '/questions', '/config/zoomEnabled', '/config/blindTestV2Enabled'].map((path) => ['database:set', path]))
    for (const command of commands) expect(command.slice(-3)).toEqual(['--instance', 'quiz-in-test-default-rtdb', '--force'])
    for (const command of commands.slice(2)) expect(command.slice(2, 4)).toEqual(['--data', 'true'])
  })

  // En production, l'interrupteur du blind test vaut true et doit le rester : seuls les scripts d'essai, limités à
  // quiz-in-test, ont le droit de le nommer.
  test('interrupteur du blind test : aucun autre script ni réglage d’envoi ne le modifie', () => {
    const root = resolve(__dirname, '../..')
    const folders = ['scripts', 'content/scripts', 'app/scripts', 'receiver/scripts', 'admin/scripts', 'site/scripts', '.github']
    const files = folders.filter((folder) => existsSync(resolve(root, folder))).flatMap((folder) =>
      readdirSync(resolve(root, folder), { recursive: true, encoding: 'utf8' }).map((name) => `${folder}/${name.replaceAll('\\', '/')}`),
    )
    const named = [...files, 'firebase.json', 'content/package.json', 'app/package.json', 'receiver/package.json', 'app/eas.json']
      .filter((path) => /\.(mjs|js|ts|yml|json)$/.test(path) && !/node_modules|test-project\/out\//.test(path))
      .filter((path) => /blindTestV2Enabled|BLIND_TEST_ENABLED_PATH/.test(readFileSync(resolve(root, path), 'utf8')))
    expect(named.sort()).toEqual(['scripts/test-project/blurTrial.mjs', 'scripts/test-project/seed.mjs'])
  })

  test('catalogue accepté par l’appli', () => expectPlayable(IMAGES, 9))

  // Fichier fabriqué par npm run images:essai, absent du dépôt.
  const built = resolve(__dirname, '../../receiver/blur-essai/questions.json')
  test.skipIf(!existsSync(built))('vraies images d’essai : une partie de 10', () => expectPlayable(JSON.parse(readFileSync(built, 'utf8')), 10))

  test('réglages : le bon projet, complet, sinon un refus', () => {
    const files = envFiles(CONFIG, 'quiz-in-test', '192.168.1.20')
    expect(files.app).toContain('EXPO_PUBLIC_FIREBASE_PROJECT_ID=quiz-in-test\n')
    expect(files.tv).toContain('VITE_PLAYERS_SITE_URL=http://192.168.1.20:8081\n')
    expect(envFiles({ ...CONFIG, databaseURL: undefined }, 'quiz-in-test', '1').error).toContain('base de données')
    expect(envFiles({ ...CONFIG, projectId: 'quiz-in-7dbd6' }, 'quiz-in-test', '1').error).toBeTruthy()
  })

  test('adresse du PC : le Wi-Fi d’abord, jamais une carte virtuelle', () => {
    const entry = (address: string, internal = false) => [{ family: 'IPv4', address, internal }]
    expect(
      localAddresses({ 'vEthernet (WSL)': entry('172.20.0.1'), Ethernet: entry('192.168.1.5'), 'Wi-Fi': entry('192.168.1.20'), 'Loopback Pseudo-Interface 1': entry('127.0.0.1', true) }),
    ).toEqual(['192.168.1.20', '192.168.1.5'])
  })
})
