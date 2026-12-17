import type { TvImage } from '@shared/types'

import type { ZoomImages } from './playback'

// Blur : téléchargement et décodage des images d'une partie, avant d'en avoir besoin. Deux images au plus à la fois
// (celle en cours et la suivante, choisies par l'hôte) ; une image sortie de la liste rend sa mémoire.

// ready : décodée, affichable sans à-coup. failed : illisible pour l'instant, les essais continuent.
export type ZoomImageStatus = 'loading' | 'ready' | 'failed'

export interface ZoomImageState {
  status: ZoomImageStatus
  image: TvImage
  files: ZoomImages | null
}

export type ZoomImageStates = Readonly<Record<number, ZoomImageState>>

// Premier nouvel essai rapide (coupure passagère), puis l'image est dite illisible et les essais s'espacent.
const FIRST_RETRY_MS = 1_000
const NEXT_RETRY_MS = 4_000
// Réseau figé, sans erreur : même message qu'une image illisible, le téléchargement continue.
const STALLED_MS = 10_000
// Laisse à l'écran qui montrait l'image le temps de disparaître avant de la vider.
const RELEASE_DELAY_MS = 500

interface Entry {
  state: ZoomImageState
  timers: number[]
  isActive: boolean
}

async function loadFile(url: string): Promise<HTMLImageElement> {
  const image = new Image()
  image.decoding = 'async'
  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve()
    image.onerror = () => reject(new Error(`Image illisible : ${url}`))
    image.src = url
  })
  await image.decode()
  return image
}

// Mémoire rendue tout de suite, sans attendre le ramasse-miettes.
function releaseFiles(files: ZoomImages | null): void {
  files?.main.removeAttribute('src')
  files?.detail?.removeAttribute('src')
}

export class ZoomImageLoader {
  private entries = new Map<string, Entry>()
  private images: Readonly<Record<number, TvImage>> = {}
  private readonly onChange: (states: ZoomImageStates) => void

  constructor(onChange: (states: ZoomImageStates) => void) {
    this.onChange = onChange
  }

  // Images voulues, par numéro : les nouvelles partent en chargement, les absentes sont vidées.
  sync(images: Readonly<Record<number, TvImage>>): void {
    this.images = images
    const wanted = new Set(Object.values(images).map(({ full }) => full))
    for (const [url, entry] of [...this.entries]) {
      if (!wanted.has(url)) this.drop(url, entry)
    }
    for (const image of Object.values(images)) {
      if (this.entries.has(image.full)) continue
      const entry: Entry = { state: { status: 'loading', image, files: null }, timers: [], isActive: true }
      this.entries.set(image.full, entry)
      entry.timers.push(window.setTimeout(() => this.markFailed(entry), STALLED_MS))
      void this.load(entry, 1)
    }
    this.notify()
  }

  stop(): void {
    for (const [url, entry] of [...this.entries]) this.drop(url, entry)
  }

  private drop(url: string, entry: Entry): void {
    entry.isActive = false
    entry.timers.forEach((timer) => window.clearTimeout(timer))
    this.entries.delete(url)
    window.setTimeout(() => releaseFiles(entry.state.files), RELEASE_DELAY_MS)
  }

  private async load(entry: Entry, attempt: number): Promise<void> {
    const { image } = entry.state
    try {
      // Gros plan illisible seul : l'image entière suffit pour jouer, un peu moins nette au départ.
      const [main, detail] = await Promise.all([loadFile(image.full), loadFile(image.detail).catch(() => null)])
      const files = { main, detail }
      if (!entry.isActive) return releaseFiles(files)
      entry.timers.forEach((timer) => window.clearTimeout(timer))
      entry.state = { status: 'ready', image, files }
      this.notify()
    } catch {
      if (!entry.isActive) return
      if (attempt > 1) this.markFailed(entry)
      entry.timers.push(window.setTimeout(() => void this.load(entry, attempt + 1), attempt === 1 ? FIRST_RETRY_MS : NEXT_RETRY_MS))
    }
  }

  private markFailed(entry: Entry): void {
    if (!entry.isActive || entry.state.status !== 'loading') return
    entry.state = { ...entry.state, status: 'failed' }
    this.notify()
  }

  private notify(): void {
    const states = Object.entries(this.images).flatMap(([index, { full }]): [string, ZoomImageState][] => {
      const entry = this.entries.get(full)
      return entry ? [[index, entry.state]] : []
    })
    this.onChange(Object.fromEntries(states))
  }
}
