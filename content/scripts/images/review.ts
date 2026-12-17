// Page locale de contrôle des images du jeu dézoomé. Visible de ce PC seulement (127.0.0.1), rien n'est envoyé.
// Usage (dans content/) : npm run images:review, puis ouvrir http://localhost:5190
import { existsSync, readFileSync, statSync } from 'node:fs'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { stripTypeScriptTypes } from 'node:module'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { ZOOM_FRAME_RATIO, ZOOM_QUESTION_TEXT } from '../../../shared/zoom'
import { ZOOM_AUTHOR_MAX_LENGTH, ZOOM_OPTION_MAX_LENGTH, ZOOM_TITLE_MAX_LENGTH } from '../../../shared/zoomGame'
import { approvalKey, CHECKS, clampCrop, detailArea, duplicateErrors, ficheErrors, ficheWarnings, IMAGE_THEMES, isApproved, largestCrop, maxZoom, MIN_WIDTH, type ImageFiche } from './rules'
import { makePreview, originalPath, originalsDir, previewPath, proofsDir, readFiche, readFiches, renderFiche, saveFiche } from './store'

const PORT = Number(process.env.IMAGES_REVIEW_PORT) || 5190
const pageDir = fileURLToPath(new URL('./page/', import.meta.url))
const rendersDir = join(originalsDir, 'apercus', 'rendus')

// La fiche et tout ce que la page doit afficher.
function viewOf(fiche: ImageFiche) {
  const proofFile = join(proofsDir, `${fiche.id}.json`)
  return {
    fiche,
    isApproved: isApproved(fiche),
    errors: [...ficheErrors(fiche), ...duplicateErrors(readFiches()).filter((error) => error.includes(fiche.id)), ...(existsSync(originalPath(fiche)) ? [] : [`Original absent : ${originalPath(fiche)}`])],
    warnings: ficheWarnings(fiche),
    optionMax: fiche.authors ? ZOOM_TITLE_MAX_LENGTH : ZOOM_OPTION_MAX_LENGTH,
    authorMax: ZOOM_AUTHOR_MAX_LENGTH,
    maxZoom: maxZoom(fiche.crop.width),
    largestCrop: largestCrop(fiche.source.width, fiche.source.height),
    minWidth: MIN_WIDTH,
    ratio: ZOOM_FRAME_RATIO,
    detailArea: detailArea(fiche.focus, fiche.zoom),
    proof: existsSync(proofFile) ? (JSON.parse(readFileSync(proofFile, 'utf8')) as unknown) : null,
  }
}

const text = (value: unknown, fallback: string) => (typeof value === 'string' ? value.trim().slice(0, 300) : fallback)
const number = (value: unknown, fallback: number) => (typeof value === 'number' && Number.isFinite(value) ? value : fallback)
const record = (value: unknown) => (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>

// Changement demandé par la page : seuls ces champs peuvent changer, jamais la source ni la licence.
function applyChange(fiche: ImageFiche, body: Record<string, unknown>): ImageFiche {
  const { source } = fiche
  const crop = record(body.crop)
  const focus = record(body.focus)
  const checks = record(body.checks)
  const next: ImageFiche = {
    ...fiche,
    text: ZOOM_QUESTION_TEXT,
    options: Array.isArray(body.options) && body.options.length === 4 ? body.options.map((option) => text(option, '')) : fiche.options,
    correctIndex: number(body.correctIndex, fiche.correctIndex),
    acceptedAnswers: Array.isArray(body.acceptedAnswers) ? body.acceptedAnswers.map((answer) => text(answer, '')).filter(Boolean) : fiche.acceptedAnswers,
    difficulty: number(body.difficulty, fiche.difficulty),
    note: text(body.note, fiche.note ?? ''),
    crop: clampCrop({ x: number(crop.x, fiche.crop.x), y: number(crop.y, fiche.crop.y), width: number(crop.width, fiche.crop.width) }, source.width, source.height),
    focus: { x: round(number(focus.x, fiche.focus.x)), y: round(number(focus.y, fiche.focus.y)) },
    checks: Object.fromEntries(CHECKS.map((name) => [name, typeof checks[name] === 'boolean' ? checks[name] : fiche.checks[name]])) as ImageFiche['checks'],
  }
  // Quatre champs vides : pas d'auteur. Un ou deux seulement : gardés, mais refusés par ficheErrors.
  if (Array.isArray(body.authors) && body.authors.length === 4) {
    const authors = body.authors.map((author) => text(author, ''))
    if (authors.some(Boolean)) next.authors = authors
    else delete next.authors
  }
  const visibleClue = text(body.visibleClue, fiche.visibleClue ?? '')
  if (visibleClue) next.visibleClue = visibleClue
  else delete next.visibleClue
  const shortTitle = text(body.shortTitle, fiche.shortTitle ?? '')
  if (shortTitle) next.shortTitle = shortTitle
  else delete next.shortTitle
  // Décoché par Loann, ou titre court retapé ou effacé : il est vérifié.
  if (body.shortTitleToCheck === false || next.shortTitle !== fiche.shortTitle) delete next.shortTitleToCheck
  const before = maxZoom(fiche.crop.width)
  const after = maxZoom(next.crop.width)
  // Départ au maximum tant que Loann ne l'a pas baissé ; jamais au-dessus du maximum de l'image.
  const wanted = number(body.zoom, fiche.zoom)
  next.zoom = after === null ? wanted : Math.min(after, body.zoom === undefined && fiche.zoom === before ? after : wanted)
  // Image ou question changée : à contrôler de nouveau (la licence, elle, n'a pas bougé).
  if (approvalKey(next) !== approvalKey(fiche)) next.checks = { ...next.checks, people: false, marks: false, answers: false, difficulty: false }
  if (next.decision === 'approved' && !isApproved(next)) {
    next.decision = 'pending'
    delete next.approvedKey
  }
  return next
}

const round = (value: number) => Math.round(Math.min(1, Math.max(0, value)) * 1e4) / 1e4

function decide(fiche: ImageFiche, decision: unknown): ImageFiche {
  const next = { ...fiche }
  delete next.approvedKey
  if (decision === 'approved') {
    if (CHECKS.some((name) => !fiche.checks[name])) throw new Error('Coche les cinq cases avant d’approuver.')
    const errors = viewOf(fiche).errors
    if (errors.length > 0) throw new Error(`Image à corriger : ${errors[0]}`)
    return { ...next, decision, approvedKey: approvalKey(fiche) }
  }
  if (decision !== 'pending' && decision !== 'rejected') throw new Error('Décision inconnue.')
  return { ...next, decision }
}

function send(response: ServerResponse, status: number, type: string, body: string | Buffer): void {
  response.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' })
  response.end(body)
}

async function readBody(request: IncomingMessage): Promise<Record<string, unknown>> {
  let body = ''
  for await (const chunk of request) {
    body += String(chunk)
    if (body.length > 20_000) throw new Error('Demande trop longue.')
  }
  return record(JSON.parse(body || '{}'))
}

async function handle(request: IncomingMessage, response: ServerResponse): Promise<void> {
  const url = new URL(request.url ?? '/', `http://localhost:${PORT}`)
  const [, area, id, action] = url.pathname.split('/')
  if (request.method === 'GET') {
    const pages: Record<string, [string, () => string]> = {
      '/': ['text/html; charset=utf-8', () => readFileSync(join(pageDir, 'index.html'), 'utf8')],
      '/page.css': ['text/css; charset=utf-8', () => readFileSync(join(pageDir, 'page.css'), 'utf8')],
      '/page.js': ['text/javascript; charset=utf-8', () => readFileSync(join(pageDir, 'page.js'), 'utf8')],
      '/order.js': ['text/javascript; charset=utf-8', () => readFileSync(join(pageDir, 'order.js'), 'utf8')],
      '/themes.json': ['application/json', () => JSON.stringify(IMAGE_THEMES)],
      // Le vrai calcul du recul de la TV.
      '/zoom.js': ['text/javascript; charset=utf-8', () => stripTypeScriptTypes(readFileSync(new URL('../../../shared/zoom.ts', import.meta.url), 'utf8'))],
    }
    const page = pages[url.pathname]
    if (page) return send(response, 200, page[0], page[1]())
    if (url.pathname === '/api/images') return send(response, 200, 'application/json', JSON.stringify(readFiches().map(viewOf)))
  }
  const fiche = readFiche(id ?? '')
  if (!fiche) return send(response, 404, 'text/plain; charset=utf-8', 'Introuvable')
  if (request.method === 'GET' && area === 'apercu') {
    if (!existsSync(previewPath(fiche.id)) || statSync(previewPath(fiche.id)).size === 0) makePreview(fiche)
    return send(response, 200, 'image/jpeg', readFileSync(previewPath(fiche.id)))
  }
  if (request.method === 'GET' && area === 'rendu' && (action === 'entiere' || action === 'detail')) {
    return send(response, 200, 'image/webp', readFileSync(join(rendersDir, `${fiche.id}-${action}.webp`)))
  }
  if (request.method === 'POST' && area === 'api') {
    const body = await readBody(request)
    if (action === 'changer') saveFiche(applyChange(fiche, body))
    else if (action === 'decider') saveFiche(decide(fiche, body.decision))
    else if (action === 'rendre') renderFiche(fiche, rendersDir)
    else return send(response, 404, 'text/plain; charset=utf-8', 'Introuvable')
    return send(response, 200, 'application/json', JSON.stringify(viewOf(readFiche(fiche.id) as ImageFiche)))
  }
  send(response, 404, 'text/plain; charset=utf-8', 'Introuvable')
}

// Seule cette page peut parler au serveur : un autre site ouvert dans le navigateur est refusé.
function isLocalRequest(request: IncomingMessage): boolean {
  const hosts = [`localhost:${PORT}`, `127.0.0.1:${PORT}`]
  const { host, origin } = request.headers
  if (!host || !hosts.includes(host)) return false
  return request.method === 'GET' || (origin !== undefined && hosts.includes(origin.replace(/^http:\/\//, '')))
}

createServer((request, response) => {
  if (!isLocalRequest(request)) return send(response, 403, 'text/plain; charset=utf-8', 'Refusé')
  handle(request, response).catch((error: Error) => send(response, 400, 'text/plain; charset=utf-8', error.message))
})
  .on('error', (error: NodeJS.ErrnoException) => {
    console.error(error.code === 'EADDRINUSE' ? `La page est déjà ouverte (port ${PORT}) : http://localhost:${PORT}` : error.message)
    process.exit(1)
  })
  .listen(PORT, '127.0.0.1', () => console.log(`Contrôle des images : http://localhost:${PORT}  (Ctrl + C pour arrêter)`))
