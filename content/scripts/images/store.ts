// Images du jeu dézoomé : fiches et preuves (dans le dépôt), originaux et aperçus (hors du dépôt), FFmpeg.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { cropHeight, detailArea, OUTPUT_HEIGHT, OUTPUT_WIDTH, type ImageFiche } from './rules'

export const contentDir = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const repoDir = dirname(contentDir)
// Variables d'environnement : seulement pour essayer les commandes ailleurs, sans toucher aux vraies fiches.
export const fichesDir = resolve(process.env.IMAGES_FICHES_DIR ?? join(contentDir, 'image-check'))
export const proofsDir = join(fichesDir, 'preuves')
// Dossier prêt à envoyer chez l'hébergeur, et catalogue complet à importer.
export const publishedDir = resolve(process.env.IMAGES_PUBLISHED_DIR ?? 'C:/dev/images-publiees')
export const catalogDir = resolve(process.env.IMAGES_CATALOG_DIR ?? join(contentDir, 'import-lancement'))
export const originalsDir = resolve(process.env.IMAGES_ORIGINALS_DIR ?? 'C:/dev/images-originales')
export const previewsDir = join(originalsDir, 'apercus')

// Le dépôt est public : jamais d'original dedans.
const fromRepo = relative(repoDir, originalsDir)
if (!fromRepo.startsWith('..') && !/^[A-Za-z]:/.test(fromRepo)) throw new Error(`Originaux dans le dépôt, refusé : ${originalsDir}`)

export const ficheFile = (id: string) => join(fichesDir, `${id}.json`)

export function readFiche(id: string): ImageFiche | null {
  if (!/^[a-z0-9-]{1,32}$/.test(id) || !existsSync(ficheFile(id))) return null
  return JSON.parse(readFileSync(ficheFile(id), 'utf8')) as ImageFiche
}

export function readFiches(): ImageFiche[] {
  if (!existsSync(fichesDir)) return []
  const files = readdirSync(fichesDir).filter((name) => name.endsWith('.json')).sort()
  return files.map((name) => JSON.parse(readFileSync(join(fichesDir, name), 'utf8')) as ImageFiche)
}

export function writeJson(path: string, value: unknown): void {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`)
}

export const saveFiche = (fiche: ImageFiche) => writeJson(ficheFile(fiche.id), fiche)

// --- FFmpeg ---

function run(command: string, args: string[]): string {
  try {
    return execFileSync(command, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
  } catch (error) {
    const { code, stderr } = error as { code?: string; stderr?: string }
    if (code === 'ENOENT') throw new Error(`${command} introuvable : FFmpeg doit être installé (winget install Gyan.FFmpeg), puis rouvrir le terminal.`)
    throw new Error(`${command} : ${String(stderr ?? error).trim().split('\n').slice(-2).join(' ')}`)
  }
}

// Taille réelle, rotation de l'appareil photo comprise (FFmpeg redresse l'image de lui-même).
export function imageSize(path: string): { width: number; height: number } {
  const data = JSON.parse(run('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_frames', '-read_intervals', '%+#1', '-of', 'json', path])) as {
    frames?: { width: number; height: number; side_data_list?: { rotation?: number }[] }[]
  }
  const frame = data.frames?.[0]
  if (!frame?.width || !frame.height) throw new Error(`Image illisible : ${path}`)
  const rotation = frame.side_data_list?.find((item) => item.rotation !== undefined)?.rotation ?? 0
  return Math.abs(rotation) % 180 === 90 ? { width: frame.height, height: frame.width } : { width: frame.width, height: frame.height }
}

export const originalPath = (fiche: ImageFiche) => join(originalsDir, fiche.source.file)
export const previewPath = (id: string) => join(previewsDir, `${id}.jpg`)

export function makePreview(fiche: ImageFiche): string {
  mkdirSync(previewsDir, { recursive: true })
  const path = previewPath(fiche.id)
  run('ffmpeg', ['-v', 'error', '-y', '-i', originalPath(fiche), '-vf', "scale='min(1600,iw)':-2", '-map_metadata', '-1', '-q:v', '3', '-frames:v', '1', path])
  return path
}

// Les deux fichiers de la TV : image entière recadrée, et gros plan du départ. Jamais agrandis, sans métadonnées.
export function renderFiche(fiche: ImageFiche, dir: string): { full: string; detail: string } {
  mkdirSync(dir, { recursive: true })
  const { crop, focus, zoom } = fiche
  const height = cropHeight(crop.width)
  const area = detailArea(focus, zoom)
  const output = (name: string, filter: string) => {
    const path = join(dir, `${fiche.id}-${name}.webp`)
    const resize = `scale=${OUTPUT_WIDTH}:${OUTPUT_HEIGHT}:flags=lanczos,setsar=1`
    run('ffmpeg', ['-v', 'error', '-y', '-i', originalPath(fiche), '-vf', `${filter},${resize}`, '-map_metadata', '-1', '-c:v', 'libwebp', '-quality', '84', '-compression_level', '6', '-pix_fmt', 'yuv420p', '-frames:v', '1', path])
    return path
  }
  const rect = (x: number, y: number, w: number, h: number) => `crop=${Math.round(w)}:${Math.round(h)}:${Math.round(x)}:${Math.round(y)}:exact=1`
  return {
    full: output('entiere', rect(crop.x, crop.y, crop.width, height)),
    detail: output('detail', rect(crop.x + area.x * crop.width, crop.y + area.y * height, area.width * crop.width, area.height * height)),
  }
}
