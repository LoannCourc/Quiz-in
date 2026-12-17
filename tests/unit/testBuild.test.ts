// Essais sans serveur sur le PC : sans le réglage de test, adresses de production inchangées ; contrôle de ce qui est construit.
import { deflateRawSync } from 'node:zlib'
import { afterEach, describe, expect, test, vi } from 'vitest'

// @ts-expect-error script Node sans types
import { publicVariables, TEST_PROJECT as SCRIPT_PROJECT, TEST_SITES } from '../../scripts/test-project/blurTrial.mjs'
// @ts-expect-error script Node sans types
import { apkProblems, readZip, settingsProblems } from '../../scripts/test-project/buildCheck.mjs'
import { siteUrls, TEST_PROJECT } from '../../shared/testSites'

// Adresses écrites en toutes lettres : le test échoue si une seule lettre change.
const PRODUCTION = { players: 'https://quizin-play.web.app', receiver: 'https://quiz-in-7dbd6.web.app' }
const TEST = { players: 'https://quiz-in-test-joueurs.web.app', receiver: 'https://quiz-in-test.web.app' }

afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetModules()
})

async function appUrls(projectId: string | undefined, testSites: string | undefined) {
  vi.resetModules()
  vi.stubEnv('EXPO_PUBLIC_FIREBASE_PROJECT_ID', projectId)
  vi.stubEnv('EXPO_PUBLIC_TEST_SITES', testSites)
  return import('../../app/src/lib/siteUrls')
}

async function tvConfig(projectId: string | undefined, testSites: string | undefined, isDev = false, playersSiteUrl = '') {
  vi.resetModules()
  vi.stubEnv('DEV', isDev)
  vi.stubEnv('VITE_FIREBASE_PROJECT_ID', projectId)
  vi.stubEnv('VITE_TEST_SITES', testSites)
  vi.stubEnv('VITE_PLAYERS_SITE_URL', playersSiteUrl)
  return import('../../receiver/src/config')
}

describe('adresses de la TV et des joueurs', () => {
  // Sans réglage, réglage vide ou faux, réglage de test posé par erreur sur la production, projet de test sans le réglage.
  const WITHOUT_TEST: [string | undefined, string | undefined][] = [
    [undefined, undefined],
    ['quiz-in-7dbd6', undefined],
    ['quiz-in-7dbd6', ''],
    ['quiz-in-7dbd6', '1'],
    ['quiz-in-test', undefined],
    ['quiz-in-test', '0'],
    ['quiz-in-test-autre', '1'],
  ]

  test.each(WITHOUT_TEST)('projet %s, réglage %s : production, dans l’appli, la TV et le site des joueurs', async (projectId, testSites) => {
    expect(siteUrls(projectId, testSites)).toEqual(PRODUCTION)
    const app = await appUrls(projectId, testSites)
    expect([app.SITE_URLS, app.IS_TEST_APP]).toEqual([PRODUCTION, false])
    const tv = await tvConfig(projectId, testSites)
    expect([tv.JOIN_URL_BASE, tv.PLAYERS_SITE_HOST]).toEqual(['https://quizin-play.web.app/join/', 'quizin-play.web.app'])
  })

  test('réglage de test : les deux sites du projet de test', async () => {
    const app = await appUrls('quiz-in-test', '1')
    expect([app.SITE_URLS, app.IS_TEST_APP]).toEqual([TEST, true])
    expect((await tvConfig('quiz-in-test', '1')).JOIN_URL_BASE).toBe('https://quiz-in-test-joueurs.web.app/join/')
  })

  test('essai servi par le PC : inchangé, en développement seulement', async () => {
    expect((await tvConfig('quiz-in-test', undefined, true, 'http://192.168.1.20:8081')).JOIN_URL_BASE).toBe('http://192.168.1.20:8081/join/')
    expect((await tvConfig('quiz-in-test', undefined, false, 'http://192.168.1.20:8081')).JOIN_URL_BASE).toBe('https://quizin-play.web.app/join/')
  })

  test('scripts et appli : mêmes noms, et les scripts écrivent bien le réglage', () => {
    expect([SCRIPT_PROJECT, `https://${TEST_SITES.players}.web.app`, `https://${TEST_SITES.tv}.web.app`]).toEqual([TEST_PROJECT, TEST.players, TEST.receiver])
    const variables = publicVariables({ projectId: 'quiz-in-test', apiKey: 'k' })
    expect(variables).toMatchObject({ EXPO_PUBLIC_FIREBASE_PROJECT_ID: 'quiz-in-test', EXPO_PUBLIC_TEST_SITES: '1', VITE_FIREBASE_PROJECT_ID: 'quiz-in-test', VITE_TEST_SITES: '1' })
  })
})

// Petite archive zip : sommaire et fichiers, rangés tels quels ou compressés, comme dans un APK.
function zip(files: { name: string; text: string; isDeflated?: boolean }[]): Buffer {
  const parts: Buffer[] = []
  const directory: Buffer[] = []
  let offset = 0
  for (const { name, text, isDeflated = false } of files) {
    const data = isDeflated ? deflateRawSync(Buffer.from(text)) : Buffer.from(text)
    const local = Buffer.alloc(30)
    local.writeUInt32LE(0x04034b50, 0)
    local.writeUInt16LE(name.length, 26)
    local.writeUInt16LE(4, 28)
    const central = Buffer.alloc(46)
    central.writeUInt32LE(0x02014b50, 0)
    central.writeUInt16LE(isDeflated ? 8 : 0, 10)
    central.writeUInt32LE(data.length, 20)
    central.writeUInt16LE(name.length, 28)
    central.writeUInt32LE(offset, 42)
    const part = Buffer.concat([local, Buffer.from(name), Buffer.alloc(4), data])
    parts.push(part)
    directory.push(central, Buffer.from(name))
    offset += part.length
  }
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0)
  end.writeUInt16LE(files.length, 10)
  end.writeUInt32LE(offset, 16)
  return Buffer.concat([...parts, ...directory, end])
}

describe('contrôle avant installation', () => {
  const DEV_ID = 'com.herocorp.quizin.dev'
  const CODE = 'assets/index.android.bundle'
  const TEST_DB = 'https://quiz-in-test-default-rtdb.europe-west1.firebasedatabase.app'
  const PRODUCTION_DB = 'https://quiz-in-7dbd6-default-rtdb.europe-west1.firebasedatabase.app'
  const problemsOf = (text: string, appId = DEV_ID, name = CODE) => apkProblems(readZip(zip([{ name: 'resources.arsc', text: 'x' }, { name, text, isDeflated: true }])), appId)

  test('bon APK accepté, même si l’adresse publique de la TV de production y est écrite', () => {
    expect(problemsOf(`${TEST_DB} https://quiz-in-7dbd6.web.app`)).toEqual([])
  })

  test.each([
    ['base de production', `${TEST_DB} ${PRODUCTION_DB}`, DEV_ID, CODE, 'production'],
    ['base de production seule', PRODUCTION_DB, DEV_ID, CODE, 'production'],
    ['connexion de production', `${TEST_DB} quiz-in-7dbd6.firebaseapp.com`, DEV_ID, CODE, 'production'],
    ['identifiant du store', TEST_DB, 'com.herocorp.quizin', CODE, 'identifiant'],
    ['identifiant illisible', TEST_DB, '', CODE, 'identifiant'],
    ['sans réglage de test', 'rien', DEV_ID, CODE, 'introuvable'],
    ['APK relié au PC, sans le code', TEST_DB, DEV_ID, 'autre.txt', 'besoin du PC'],
  ])('refus : %s', (_case, text, appId, name, reason) => {
    expect(problemsOf(text, appId, name).join()).toContain(reason)
  })

  test('texte de production trouvé aussi sur deux octets par caractère', () => {
    expect(settingsProblems([{ name: 'a', data: Buffer.from(PRODUCTION_DB, 'utf16le') }, { name: 'b', data: Buffer.from(TEST_DB) }])).toHaveLength(1)
  })

  test('archive abîmée : erreur, jamais un APK accepté', () => {
    expect(() => readZip(Buffer.from('rien'))).toThrow('illisible')
  })
})
