// Ajoute une image au jeu dézoomé : licence vérifiée, original téléchargé hors du dépôt, fiche et preuve écrites.
// Usage (dans content/) : npm run images:add -- <adresse de la page source> --id=<id> --theme="<thème>"
//   ou plusieurs d'un coup : npm run images:add -- --list=<fichier.json> (voir docs/schema-contenu.md)
// La question se remplit ensuite dans la page de contrôle (npm run images:review). Rien n'est approuvé ici.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { extname, join } from 'node:path'

import { ZOOM_QUESTION_TEXT } from '../../../shared/zoom'
import { IMAGE_THEMES, largestCrop, maxZoom, tooSmallMessage, type ImageFiche } from './rules'
import { readSource, request } from './sources'
import { ficheFile, imageSize, makePreview, originalsDir, proofsDir, readFiches, saveFiche, writeJson } from './store'

type Entry = { url: string; id: string; theme: string } & Partial<Pick<ImageFiche, 'shortTitle' | 'visibleClue' | 'options' | 'authors' | 'correctIndex' | 'acceptedAnswers' | 'difficulty' | 'reason' | 'focus' | 'crop'>>

async function addImage(entry: Entry): Promise<void> {
  if (!/^[a-z0-9-]{1,32}$/.test(entry.id ?? '')) throw new Error('--id : minuscules, chiffres et tirets, 32 caractères au plus.')
  if (!IMAGE_THEMES.includes(entry.theme)) throw new Error(`--theme : ${IMAGE_THEMES.join(', ')}.`)
  if (existsSync(ficheFile(entry.id))) throw new Error('cette fiche existe déjà.')
  const record = await readSource(entry.url)
  if (!record.license.ok) throw new Error(record.license.reason)
  if (!record.author) throw new Error('Auteur absent de la page : crédit impossible.')
  const twin = readFiches().find((fiche) => fiche.source.pageUrl === record.pageUrl)
  if (twin) throw new Error(`image déjà utilisée par ${twin.id}.`)

  mkdirSync(originalsDir, { recursive: true })
  const content = Buffer.from(await (await request(record.imageUrl)).arrayBuffer())
  const sha256 = createHash('sha256').update(content).digest('hex')
  const file = `${entry.id}-${sha256.slice(0, 12)}${extname(new URL(record.imageUrl).pathname).toLowerCase() || '.jpg'}`
  const path = join(originalsDir, file)
  writeFileSync(path, content)
  const size = imageSize(path)
  const crop = entry.crop ?? largestCrop(size.width, size.height)
  const zoom = maxZoom(crop.width)
  if (zoom === null) {
    rmSync(path)
    throw new Error(tooSmallMessage(crop.width))
  }

  const fiche: ImageFiche = {
    id: entry.id,
    theme: entry.theme,
    text: ZOOM_QUESTION_TEXT,
    options: entry.options ?? ['', '', '', ''],
    ...(entry.authors && { authors: entry.authors }),
    correctIndex: entry.correctIndex ?? 0,
    acceptedAnswers: entry.acceptedAnswers ?? [],
    difficulty: entry.difficulty ?? 2,
    reason: entry.reason ?? '',
    source: {
      kind: record.kind,
      pageUrl: record.pageUrl,
      imageUrl: record.imageUrl,
      title: record.title,
      author: record.author,
      sourceName: record.sourceName,
      license: record.license.license,
      licenseUrl: record.license.licenseUrl,
      file,
      ...size,
      sha256,
    },
    ...(entry.visibleClue && { visibleClue: entry.visibleClue }),
    ...(entry.shortTitle && { shortTitle: entry.shortTitle }),
    crop,
    focus: entry.focus ?? { x: 0.5, y: 0.5 },
    zoom,
    checks: { license: false, people: false, marks: false, answers: false, difficulty: false },
    decision: 'pending',
  }
  // Copie de la page à ce jour, à côté de l'original ; certains sites la refusent aux scripts (la preuve de l'API suffit).
  let pageCopy: string | null = `${entry.id}-page.html`
  try {
    writeFileSync(join(originalsDir, pageCopy), await (await fetch(record.pageUrl, { headers: { 'User-Agent': 'image-import-script/1.0' }, signal: AbortSignal.timeout(30_000) }).then((r) => (r.ok ? r : Promise.reject(new Error())))).text())
  } catch {
    pageCopy = null
  }
  writeJson(join(proofsDir, `${entry.id}.json`), {
    id: entry.id,
    pageUrl: record.pageUrl,
    consultedAt: new Date().toISOString(),
    license: fiche.source.license,
    licenseUrl: fiche.source.licenseUrl,
    ...record.evidence,
    pageCopy,
    sha256,
  })
  makePreview(fiche)
  saveFiche(fiche)
  console.log(`✓ ${entry.id} : ${size.width} × ${size.height} px, ${crop.width} px utiles, départ × ${zoom}, ${fiche.source.license}, ${fiche.source.author}`)
}

const args = process.argv.slice(2)
const option = (name: string) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3)
const list = option('list')
const entries: Entry[] = list ? (JSON.parse(readFileSync(list, 'utf8')) as Entry[]) : [{ url: args.find((arg) => !arg.startsWith('--')) ?? '', id: option('id') ?? '', theme: option('theme') ?? '' }]
// Originaux lourds : une pause entre deux images, sinon Wikimedia refuse les suivantes.
const PAUSE_MS = 20_000
for (const [index, entry] of entries.entries()) {
  if (index > 0) await new Promise((resolve) => setTimeout(resolve, PAUSE_MS))
  try {
    if (!entry.url) throw new Error('Usage : npm run images:add -- <adresse de la page source> --id=<id> --theme="<thème>"')
    await addImage(entry)
  } catch (error) {
    console.error(`✗ ${entry.id || 'image'} refusée : ${(error as Error).message}`)
    process.exitCode = 1
  }
}
