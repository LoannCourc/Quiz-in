// Fabrique les images approuvées : deux fichiers WebP nommés par empreinte, page de crédits, liste pour l'import.
// Usage (dans content/) : npm run images:build   (--approved-only : laisse de côté celles qui attendent un contrôle)
// Sortie, sans rien publier :
//   C:\dev\images-publiees\  → dossier prêt à envoyer chez l'hébergeur (images, crédits, _headers). Une image déjà là n'est
//                              jamais effacée : le catalogue en ligne peut encore s'en servir. --vider : repartir de zéro,
//                              seulement avant la toute première mise en ligne.
//   content/import-lancement/ → catalogue complet, autres jeux compris, à importer plus tard sur /quizzes puis /questions
// npm run images:essai (--essai) : toutes les images non refusées, même pas encore approuvées, dans
// receiver/blur-essai/ (ignoré par Git), pour les essais de la TV seulement. N'approuve rien.
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

import { imageThemeErrors } from '../../../shared/imageThemes'
import { parseQuizCatalog, parseZoomQuestions } from '../../../shared/quizValidation'
import imagesHost from '../../images-host.json'
import imageThemes from '../../image-themes.json'
import { displayedFonts, missingGlyphs } from '../fontCoverage'
import { blurCatalog, headersFile, IMAGES_FOLDER, imagesBaseUrl } from './catalog.mjs'
import { detailArea, duplicateErrors, ficheErrors, fingerprint, isApproved, publishedOptions, type ImageFiche } from './rules'
import { catalogDir, contentDir, imageSize, originalPath, publishedDir, readFiches, renderFiche, writeJson } from './store'

const escapeHtml = (text: string) => text.replace(/[&<>"]/g, (char) => `&#${char.charCodeAt(0)};`)

function creditsPage(fiches: readonly ImageFiche[]): string {
  const rows = fiches.map(({ source }) => {
    const link = (url: string, text: string) => `<a href="${escapeHtml(url)}" rel="noopener">${escapeHtml(text)}</a>`
    return `<li>${link(source.pageUrl, source.title)}, ${escapeHtml(source.author)}, ${link(source.licenseUrl, source.license)}, via ${escapeHtml(source.sourceName)}, image recadrée et redimensionnée</li>`
  })
  return `<!doctype html>\n<html lang="fr">\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width">\n<title>Crédits des images</title>\n<h1>Crédits des images</h1>\n<ul>\n${rows.join('\n')}\n</ul>\n</html>\n`
}

const all = readFiches().filter((fiche) => fiche.decision !== 'rejected')
const waiting = all.filter((fiche) => !isApproved(fiche))
const approvedOnly = process.argv.includes('--approved-only')
const isTrial = process.argv.includes('--essai')
const outDir = isTrial ? resolve(import.meta.dirname, '../../../receiver/blur-essai') : publishedDir
const fiches = isTrial ? all : all.filter(isApproved)
const errors = [...duplicateErrors(all), ...fiches.flatMap((fiche) => ficheErrors(fiche).map((error) => `${fiche.id} : ${error}`))]
if (!approvedOnly && !isTrial) errors.push(...waiting.map((fiche) => `${fiche.id} : image pas encore approuvée (npm run images:review)`))
// Caractères qu'une police des écrans ne dessine pas : propositions partout, crédits en Nunito seulement.
const fonts = displayedFonts()
const creditFonts = fonts.filter(({ label }) => label.includes('Nunito'))
for (const fiche of fiches) {
  const { title, author } = fiche.source
  const missing = [...publishedOptions(fiche).flatMap((text) => missingGlyphs(text, fonts)), ...[fiche.shortTitle ?? title, author].flatMap((text) => missingGlyphs(text, creditFonts))]
  for (const char of new Set(missing.map((glyph) => glyph.char))) errors.push(`${fiche.id} : « ${char} » absent d'une police des écrans`)
}
if (!isTrial) errors.push(...Object.entries(imageThemes).flatMap(([theme, look]) => imageThemeErrors({ theme, ...look })))
for (const fiche of fiches) {
  try {
    const { width, height } = imageSize(originalPath(fiche))
    if (width !== fiche.source.width || height !== fiche.source.height) errors.push(`${fiche.id} : l'original a changé de taille`)
  } catch {
    errors.push(`${fiche.id} : original absent ou illisible (${originalPath(fiche)})`)
  }
}
if (errors.length > 0) {
  console.error(`Rien n'est fabriqué, ${errors.length} problème(s) :\n${errors.map((error) => `  ✗ ${error}`).join('\n')}`)
  process.exit(1)
}

if (isTrial || process.argv.includes('--vider')) rmSync(outDir, { recursive: true, force: true })
mkdirSync(join(outDir, IMAGES_FOLDER), { recursive: true })
const work = mkdtempSync(join(tmpdir(), 'images-'))
const questions = fiches.map((fiche) => {
  const files = renderFiche(fiche, work)
  const publish = (path: string) => {
    const name = `${fingerprint(readFileSync(path))}.webp`
    copyFileSync(path, join(outDir, IMAGES_FOLDER, name))
    return name
  }
  const { id, theme, text, correctIndex, acceptedAnswers, difficulty, source, focus, zoom } = fiche
  const shortTitle = fiche.shortTitleToCheck ? undefined : fiche.shortTitle
  const credit = { title: source.title, ...(shortTitle && { shortTitle }), author: source.author, license: source.license, licenseUrl: source.licenseUrl, sourceName: source.sourceName, sourceUrl: source.pageUrl, modified: true }
  const image = { full: publish(files.full), detail: publish(files.detail), focusX: focus.x, focusY: focus.y, detailArea: detailArea(focus, zoom), zoom, credit }
  return { id, theme, text, options: publishedOptions(fiche), correctIndex, acceptedAnswers, difficulty, image }
})
rmSync(work, { recursive: true, force: true })

// Catalogue à importer : le contenu des autres jeux (npm run build) et un quiz d'images par thème.
function writeLaunchCatalog(): void {
  const base = (name: string) => {
    const path = join(contentDir, 'import', name)
    if (!existsSync(path)) throw new Error(`${path} absent : lance d'abord npm run build dans content/.`)
    return JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>
  }
  const blur = blurCatalog(questions, imagesBaseUrl(imagesHost), imageThemes)
  // Relu comme par l'appli : rien ne doit être ignoré.
  const ignored = parseQuizCatalog(blur.quizzes).ignoredCount + Object.values(blur.questions).reduce((sum: number, list) => sum + parseZoomQuestions(list).ignoredCount, 0)
  if (ignored > 0) throw new Error(`${ignored} élément(s) du catalogue refusé(s) par l'appli.`)
  writeJson(join(catalogDir, 'quizzes.json'), { ...base('quizzes.json'), ...blur.quizzes })
  writeJson(join(catalogDir, 'questions.json'), { ...base('questions.json'), ...blur.questions })
  console.log(`Catalogue dans ${catalogDir} : quizzes.json pour /quizzes, questions.json pour /questions. Jamais à la racine ni sur /config.`)
}

if (isTrial) writeJson(join(outDir, 'questions.json'), questions)
else {
  writeLaunchCatalog()
  writeFileSync(join(outDir, '_headers'), headersFile())
  const used = new Set(questions.flatMap(({ image }) => [image.full, image.detail]))
  const old = readdirSync(join(outDir, IMAGES_FOLDER)).filter((name) => !used.has(name)).length
  console.log(`Après l'envoi, à contrôler : curl.exe -I ${imagesBaseUrl(imagesHost)}/${questions[0].image.full}`)
  if (old > 0) console.log(`${old} ancien(s) fichier(s) gardé(s) : le catalogue en ligne peut encore s'en servir.`)
}
writeFileSync(join(outDir, 'credits.html'), creditsPage(fiches))
console.log(`${fiches.length} image(s) fabriquée(s) dans ${outDir}${waiting.length > 0 && !isTrial ? `, ${waiting.length} en attente de contrôle laissée(s) de côté` : ''}.`)
