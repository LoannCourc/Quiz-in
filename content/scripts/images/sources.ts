// Images du jeu dézoomé : lecture d'une page source (Wikimedia Commons, Met, Rijksmuseum) par son API publique, sans clé
// ni compte. Chaque lecture rend l'original, le crédit et la preuve de licence.
import { commonsLicense, licenseFromUrl, type LicenseResult } from './rules'

export interface SourceRecord {
  kind: 'commons' | 'met' | 'rijksmuseum'
  pageUrl: string
  imageUrl: string
  title: string
  author: string
  sourceName: string
  license: LicenseResult
  // Preuve : ce que la source déclare, mot pour mot.
  evidence: { apiUrl: string; licenseText: string; declared: Record<string, unknown> }
}

// Nom générique : aucune donnée personnelle envoyée aux sites.
const HEADERS = { 'User-Agent': 'image-import-script/1.0' }
const RETRY_DELAYS_MS = [5_000, 15_000, 30_000]

// Attente demandée par le serveur (en-tête Retry-After) : respectée jusqu'à 15 min.
const MAX_REQUESTED_WAIT_MS = 15 * 60_000

// Serveur occupé (429, 503…) : nouvel essai, de plus en plus espacé, jamais avant l'heure qu'il demande.
export async function request(url: string, accept = '*/*'): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    const response = await fetch(url, { headers: { ...HEADERS, Accept: accept }, signal: AbortSignal.timeout(180_000) })
    if (response.ok) return response
    const isBusy = response.status === 429 || response.status >= 500
    if (!isBusy || attempt >= RETRY_DELAYS_MS.length) throw new Error(`${new URL(url).host} répond ${response.status} (${url})`)
    const requested = (Number(response.headers.get('retry-after')) || 0) * 1000
    if (requested > MAX_REQUESTED_WAIT_MS) throw new Error(`${new URL(url).host} demande d'attendre ${Math.ceil(requested / 60_000)} min : relance la commande plus tard.`)
    const delay = Math.max(requested, RETRY_DELAYS_MS[attempt])
    console.log(`  ${new URL(url).host} est occupé, nouvel essai dans ${delay / 1000} s…`)
    await new Promise((resolve) => setTimeout(resolve, delay))
  }
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'", '#039': "'" }

export function plainText(html: string): string {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(#?\w+);/g, (match, name: string) => ENTITIES[name] ?? match)
    .replace(/\s+/g, ' ')
    .trim()
}

// --- Wikimedia Commons ---

interface CommonsPage {
  missing?: string
  title: string
  lastrevid: number
  templates?: { title: string }[]
  imageinfo?: { url: string; descriptionurl: string; extmetadata: Record<string, { value: unknown }> }[]
}

// Titre d'une œuvre sur Commons : parfois suivi de toutes ses traductions (« title QS:… label QS:Len,"The Scream" … »).
export function withoutLabels(title: string): string {
  const start = title.search(/\s*\b(title|label) QS:/)
  if (start < 0) return title
  return /label QS:Len,"([^"]+)"/.exec(title)?.[1].trim() ?? title.slice(0, start)
}

async function readCommons(pageUrl: URL): Promise<SourceRecord> {
  const name = decodeURIComponent(pageUrl.pathname.replace(/^\/wiki\//, '')).replace(/_/g, ' ')
  if (!/^(File|Fichier):/i.test(name)) throw new Error('Adresse attendue : la page d’un fichier, https://commons.wikimedia.org/wiki/File:…')
  const api = new URL('https://commons.wikimedia.org/w/api.php')
  const query = { action: 'query', format: 'json', titles: name.replace(/^Fichier:/i, 'File:'), prop: 'imageinfo|templates|info', tlnamespace: '10', tllimit: '500', iiprop: 'url|extmetadata', iiextmetadatalanguage: 'en' }
  api.search = new URLSearchParams(query).toString()
  const body = (await (await request(api.href)).json()) as { query?: { pages: Record<string, CommonsPage> } }
  const page = Object.values(body.query?.pages ?? {})[0]
  const info = page?.imageinfo?.[0]
  if (!page || !info) throw new Error(`Fichier introuvable sur Commons : ${name}`)
  const field = (key: string) => plainText(String(info.extmetadata[key]?.value ?? ''))
  const title = withoutLabels(field('ObjectName')) || page.title.replace(/^File:/, '').replace(/\.\w+$/, '')
  const templates = (page.templates ?? []).map((template) => template.title.replace(/^Template:/, ''))
  const imageUrl = new URL(info.url)
  imageUrl.search = ''
  return {
    kind: 'commons',
    pageUrl: info.descriptionurl,
    imageUrl: imageUrl.href,
    title,
    author: field('Attribution') || field('Artist'),
    sourceName: 'Wikimedia Commons',
    license: commonsLicense({
      license: field('License'),
      licenseUrl: field('LicenseUrl'),
      restrictions: field('Restrictions'),
      origin: [page.title, title, field('Credit'), field('Artist'), field('Categories')].join(' '),
      templates,
    }),
    evidence: {
      apiUrl: api.href,
      licenseText: field('UsageTerms') || field('LicenseShortName'),
      declared: {
        revision: page.lastrevid,
        ...Object.fromEntries(['License', 'LicenseShortName', 'LicenseUrl', 'UsageTerms', 'AttributionRequired', 'Restrictions', 'Artist', 'Credit', 'DateTimeOriginal'].map((key) => [key, field(key)])),
        licenseTemplates: templates.filter((template) => /^(cc|pd|self)/i.test(template)),
      },
    },
  }
}

// --- Metropolitan Museum of Art ---

async function readMet(pageUrl: URL): Promise<SourceRecord> {
  const id = /\/(?:search|objects)\/(\d+)/.exec(pageUrl.pathname)?.[1]
  if (!id) throw new Error('Adresse attendue : https://www.metmuseum.org/art/collection/search/<numéro>')
  const apiUrl = `https://collectionapi.metmuseum.org/public/collection/v1/objects/${id}`
  const item = (await (await request(apiUrl)).json()) as Record<string, string | boolean>
  const isOpen = item.isPublicDomain === true && typeof item.primaryImage === 'string' && item.primaryImage !== ''
  return {
    kind: 'met',
    pageUrl: `https://www.metmuseum.org/art/collection/search/${id}`,
    imageUrl: String(item.primaryImage || 'https://www.metmuseum.org/'),
    title: String(item.title),
    author: String(item.artistDisplayName || 'Auteur inconnu'),
    sourceName: 'The Metropolitan Museum of Art',
    license: isOpen ? licenseFromUrl('https://creativecommons.org/publicdomain/zero/1.0/') : { ok: false, reason: 'Le Met ne publie pas cette œuvre en Open Access (domaine public : non).' },
    evidence: {
      apiUrl,
      licenseText:
        'isPublicDomain = true : « indicates an artwork in the Public Domain ». Documentation de l’API du Met (https://metmuseum.github.io/) : « gives access to all of The Met’s Open Access data and to corresponding high resolution images (JPEG format) that are in the public domain ». Open Access du Met : Creative Commons Zero (CC0), signalé par une icône sur la page de l’œuvre (https://github.com/metmuseum/openaccess).',
      declared: Object.fromEntries(['objectID', 'isPublicDomain', 'primaryImage', 'title', 'artistDisplayName', 'artistEndDate', 'objectDate', 'creditLine', 'rightsAndReproduction'].map((key) => [key, item[key]])),
    },
  }
}

// --- Rijksmuseum (données ouvertes, format Linked Art) ---

// Linked Art : objets imbriqués et très variables ; seuls les champs lus ici sont décrits.
interface LinkedArt {
  id?: string
  type?: string
  content?: string
  classified_as?: LinkedArt[]
  language?: LinkedArt[]
  identified_by?: LinkedArt[]
  referred_to_by?: LinkedArt[]
  produced_by?: LinkedArt
  part?: LinkedArt[]
  shows?: LinkedArt[]
  digitally_shown_by?: LinkedArt[]
  access_point?: LinkedArt[]
  subject_to?: LinkedArt[]
}

const ENGLISH = 'http://vocab.getty.edu/aat/300388277'
const isEnglish = (item: LinkedArt) => item.language?.some((language) => language.id === ENGLISH) ?? false

async function readRijksmuseum(pageUrl: URL): Promise<SourceRecord> {
  const number = /\b([A-Z]{2,3}-[A-Z0-9][A-Z0-9-]*\d[A-Z0-9-]*?)(?:--|\/|$)/.exec(decodeURIComponent(pageUrl.pathname))?.[1]
  if (!number) throw new Error('Adresse attendue : https://www.rijksmuseum.nl/en/collection/<numéro d’objet> (par exemple SK-C-5, écrit sur la page de l’œuvre)')
  const load = async (url: string | undefined) => {
    if (!url) throw new Error(`Rijksmuseum : données incomplètes pour ${number}`)
    return (await (await request(url, 'application/ld+json')).json()) as LinkedArt
  }
  const search = (await (await request(`https://data.rijksmuseum.nl/search/collection?objectNumber=${number}`)).json()) as { orderedItems?: LinkedArt[] }
  const apiUrl = search.orderedItems?.[0]?.id
  if (!apiUrl) throw new Error(`Œuvre introuvable au Rijksmuseum : ${number}`)
  const item = await load(apiUrl)
  const visual = await load(item.shows?.[0]?.id)
  const digital = await load(visual.digitally_shown_by?.[0]?.id)
  const imageUrl = digital.access_point?.[0]?.id
  if (!imageUrl) throw new Error(`Aucune image publique au Rijksmuseum pour ${number}`)
  const rights = (visual.subject_to ?? []).flatMap((right) => right.classified_as ?? [])
  const names = (item.identified_by ?? []).filter((name) => name.type === 'Name' && name.content)
  const makers = (item.produced_by?.part ?? []).flatMap((part) => (part.referred_to_by ?? []).filter((note) => isEnglish(note) && note.content && !note.content.includes(':')).slice(0, 1))
  return {
    kind: 'rijksmuseum',
    pageUrl: `https://www.rijksmuseum.nl/en/collection/${number}`,
    imageUrl,
    title: (names.find(isEnglish) ?? names[0])?.content ?? number,
    author: [...new Set(makers.map((maker) => maker.content))].join(', ') || 'Auteur inconnu',
    sourceName: 'Rijksmuseum',
    license: rights.length === 1 ? licenseFromUrl(rights[0].id ?? '') : { ok: false, reason: `Rijksmuseum : droits absents ou multiples pour ${number}.` },
    evidence: {
      apiUrl,
      licenseText: `Droits déclarés par le Rijksmuseum : ${rights.map((right) => right.id).join(', ')}. Politique (https://data.rijksmuseum.nl/policy/) : « much of the information and data on the Rijksmuseum's collection website and through our open data services can be freely used, including for commercial purposes, without needing to request permission. In some cases, however, usage restrictions apply, which are clearly indicated on our collection website ».`,
      declared: { objectNumber: number, visualItem: visual.id, subject_to: visual.subject_to, image: imageUrl },
    },
  }
}

// Page source → fiche de la source. Toute autre adresse est refusée.
export async function readSource(address: string): Promise<SourceRecord> {
  const url = new URL(address)
  if (url.hostname === 'commons.wikimedia.org') return readCommons(url)
  if (url.hostname === 'www.metmuseum.org') return readMet(url)
  if (url.hostname === 'www.rijksmuseum.nl') return readRijksmuseum(url)
  throw new Error(`Source non autorisée : ${url.hostname}. Acceptées : Wikimedia Commons, Met, Rijksmuseum.`)
}
