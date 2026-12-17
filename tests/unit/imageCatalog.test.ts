// Blur, lancement : adresse des images écrite à un seul endroit, en-têtes de l'hébergeur, catalogue lisible par l'appli.
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, test } from 'vitest'

// @ts-expect-error script Node sans types
import { blurCatalog, headersFile, IMAGES_FOLDER, imagesBaseUrl } from '../../content/scripts/images/catalog.mjs'
import imagesHost from '../../content/images-host.json'
import { parseQuizCatalog, parseZoomQuestions } from '../../shared/quizValidation'
import { isZoomQuestion } from '../../shared/zoomGame'
import { ZOOM_QUESTIONS } from './zoomFixtures'

const root = resolve(__dirname, '../..')
const name = (digit: number, suffix: string) => `${String(digit).repeat(15)}${suffix}.webp`
const IMAGES = ZOOM_QUESTIONS.filter(isZoomQuestion).slice(0, 4).map((question, index) => ({
  ...question,
  id: `ge-${index}`,
  theme: 'Géographie',
  difficulty: [1, 2, 3, 3][index],
  image: { ...question.image, full: name(index, 'a'), detail: name(index, 'b') },
}))

interface Header {
  key: string
  value: string
}

// Une source de politique (CSP) autorise-t-elle cette adresse ? Formes utiles ici : *, https:, hôte, *.hôte.
function allows(source: string, url: URL): boolean {
  if (source === '*' || source === url.protocol) return true
  const host = source.replace(/^https:\/\//, '').replace(/\/$/, '')
  return host.startsWith('*.') ? url.host.endsWith(host.slice(1)) : host === url.host
}

// Ce qui empêcherait la TV d'afficher cette image : politique de sécurité (en-têtes ou page) et isolation entre sites.
function imageBlockers(image: string, headers: Header[], html: string): string[] {
  const metas = [...html.matchAll(/<meta[^>]+http-equiv=["']content-security-policy["'][^>]*>/gi)].map(([tag]) => /content="([^"]*)"/i.exec(tag)?.[1] ?? '')
  const named = (name: string) => headers.filter(({ key }) => key.toLowerCase() === name).map(({ value }) => value)
  const policies = [...named('content-security-policy'), ...metas].filter((policy) => {
    const directives = new Map(policy.split(';').map((part) => part.trim().split(/\s+/)).map(([key, ...sources]) => [key.toLowerCase(), sources]))
    const sources = directives.get('img-src') ?? directives.get('default-src')
    return sources !== undefined && !sources.some((source) => allows(source, new URL(image)))
  })
  return [...policies, ...named('cross-origin-embedder-policy').filter((value) => value !== 'unsafe-none')]
}

describe('catalogue de lancement', () => {
  test('un quiz par thème, accepté par l’appli, avec l’adresse réglée', () => {
    const base = imagesBaseUrl(imagesHost)
    const { quizzes, questions } = blurCatalog(IMAGES, base, { Géographie: { icon: 'globe', color: 'green' } })
    expect(Object.keys(quizzes)).toEqual(['blur-geographie'])
    expect(quizzes['blur-geographie']).toMatchObject({ questionCount: 4, difficulty: 2.25, difficultyLabel: 'Moyen', levelCounts: { easy: 1, medium: 1, hard: 2 } })
    expect(parseQuizCatalog(quizzes)).toMatchObject({ ignoredCount: 0 })
    const parsed = parseZoomQuestions(questions['blur-geographie'])
    expect([parsed.ignoredCount, parsed.valid.length]).toEqual([0, 4])
    expect(parsed.valid[0].image?.full).toBe(`${base}/${name(0, 'a')}`)
  })

  test('adresse refusée si elle est mal écrite', () => {
    expect(imagesBaseUrl({ baseUrl: 'https://images.quizin-app.com' })).toBe('https://images.quizin-app.com/images')
    for (const baseUrl of [undefined, '', 'http://a.fr', 'https://a.fr/', 'https://a.fr/images', 'https://a.fr?x=1']) expect(() => imagesBaseUrl({ baseUrl })).toThrow('images-host.json')
  })

  test('en-têtes : cache d’un an sur les images seulement', () => {
    expect(headersFile()).toBe('/images/*\n  Cache-Control: public, max-age=31536000, immutable\n  Access-Control-Allow-Origin: *\n')
    // Même dossier que dans les adresses, sinon la règle ne s'appliquerait à aucune image.
    expect(new URL(imagesBaseUrl(imagesHost)).pathname).toBe(`/${IMAGES_FOLDER}`)
  })

  // Changer d'hébergeur : une seule valeur à modifier, content/images-host.json.
  test('adresse de l’hébergeur absente du reste du code', () => {
    const files = ['app/src', 'receiver/src', 'shared', 'content/scripts', 'scripts', 'docs'].flatMap((folder) =>
      readdirSync(resolve(root, folder), { recursive: true, encoding: 'utf8' }).map((file) => resolve(root, folder, file)),
    ).filter((file) => /\.(ts|tsx|mjs|js|css|md)$/.test(file) && !/node_modules|[\\/]out[\\/]/.test(file))
    const host = new URL(imagesHost.baseUrl).host
    expect([...files, resolve(root, 'CLAUDE.md'), resolve(root, 'firebase.json'), resolve(root, 'database.rules.json')].filter((file) => readFileSync(file, 'utf8').includes(host))).toEqual([])
  })

  // Une ancienne adresse Cloudflare oubliée quelque part enverrait la TV vers un projet disparu.
  test('aucune autre adresse workers.dev dans le dépôt', () => {
    const files = execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8' }).split('\0').filter((file) => /\.(ts|tsx|mjs|js|json|css|md|html|yml|toml)$/.test(file) && existsSync(resolve(root, file)))
    const found = files.flatMap((file) => [...readFileSync(resolve(root, file), 'utf8').matchAll(/(?:[\w-]+\.)+workers\.dev/g)].map(([host]) => `${file} : ${host}`))
    expect(found).toEqual([`content/images-host.json : ${new URL(imagesHost.baseUrl).host}`])
  })

  // Images de la TV : si une politique de sécurité est ajoutée un jour, elle doit autoriser l'hébergeur.
  test('la TV accepte les images de l’hébergeur', () => {
    const image = `${imagesBaseUrl(imagesHost)}/${name(0, 'a')}`
    const tv = (JSON.parse(readFileSync(resolve(root, 'firebase.json'), 'utf8')).hosting as { target: string; headers?: { headers: Header[] }[] }[]).find(({ target }) => target === 'tv')
    if (!tv) throw new Error('cible « tv » absente de firebase.json')
    const headers = (tv.headers ?? []).flatMap((rule) => rule.headers)
    expect(imageBlockers(image, headers, readFileSync(resolve(root, 'receiver/index.html'), 'utf8'))).toEqual([])
  })

  test('ce contrôle repère bien un blocage', () => {
    const image = 'https://images.test/images/a.webp'
    const csp = (value: string) => [{ key: 'content-security-policy', value }]
    for (const value of ["img-src 'self'", "default-src 'self'", "img-src 'none'", 'img-src https://autre.test', 'img-src *.images.test']) expect(imageBlockers(image, csp(value), ''), value).toHaveLength(1)
    for (const value of ["script-src 'self'", "default-src 'self'; img-src 'self' https://images.test", 'img-src https:', 'img-src *', 'img-src *.test']) expect(imageBlockers(image, csp(value), ''), value).toEqual([])
    expect(imageBlockers(image, [{ key: 'Cross-Origin-Embedder-Policy', value: 'require-corp' }], '')).toHaveLength(1)
    expect(imageBlockers(image, [], `<meta http-equiv="Content-Security-Policy" content="img-src 'self'">`)).toHaveLength(1)
  })
})
