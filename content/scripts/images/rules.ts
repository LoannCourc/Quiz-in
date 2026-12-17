// Images du jeu dézoomé (spec 23, plan docs/plan-dezoom.md, partie 8) : règles d'import, sans réseau ni fichier.
// Taille et recadrage, licences, contrôle d'une fiche. Utilisé par les commandes images:* et testé.
import { createHash } from 'node:crypto'

import { isAnswerCorrect } from '../../../shared/answerMatching'
import { ZOOM_DEFAULT_FACTOR, ZOOM_FRAME_RATIO, ZOOM_MIN_FACTOR, ZOOM_QUESTION_TEXT } from '../../../shared/zoom'
import { ZOOM_AUTHOR_MAX_LENGTH, ZOOM_OPTION_MAX_LENGTH, ZOOM_TITLE_MAX_LENGTH, zoomOption } from '../../../shared/zoomGame'
import { TRACK_OPTION_SEPARATOR } from '../../../shared/trackOption'
import imageThemes from '../../image-themes.json'

// Les deux fichiers d'une image (entière et gros plan) ont la même taille.
export const OUTPUT_WIDTH = 1600
export const OUTPUT_HEIGHT = Math.round(OUTPUT_WIDTH / ZOOM_FRAME_RATIO)
// Largeur après recadrage : refus en dessous de la première, départ complet à partir de la seconde (plan, 3.3).
export const MIN_WIDTH = 3580
export const FULL_ZOOM_WIDTH = 3920
// Au-delà, la TV réduit le texte des propositions (plan, 3.5) : simple avertissement.
export const OPTION_WARNING_LENGTH = 32
// Titre officiel au-delà : un titre court est conseillé pour la TV.
export const SHORT_TITLE_MAX_LENGTH = 60
export const VISIBLE_CLUE_MAX_LENGTH = 160

// Thèmes du jeu et leur apparence (content/image-themes.json) : c'est là qu'on ajoute un thème.
export const IMAGE_THEMES: readonly string[] = Object.keys(imageThemes)

// --- Fiche d'une image (content/image-check/<id>.json) ---

// Recadrage en pixels de l'original ; la hauteur découle du format de la TV.
export interface Crop {
  x: number
  y: number
  width: number
}

export const CHECKS = ['license', 'people', 'marks', 'answers', 'difficulty'] as const
export type CheckName = (typeof CHECKS)[number]

export interface ImageSource {
  kind: 'commons' | 'met' | 'rijksmuseum'
  pageUrl: string
  imageUrl: string
  title: string
  author: string
  /** Auteur écrit sur la page, quand « author » a été corrigé à la main (exemple : la page cite le facteur de l’instrument, pas le photographe). */
  pageAuthor?: string
  sourceName: string
  license: string
  licenseUrl: string
  // Original, gardé hors du dépôt.
  file: string
  width: number
  height: number
  sha256: string
}

export interface ImageFiche {
  id: string
  theme: string
  // Toujours ZOOM_QUESTION_TEXT : la TV pose la même question pour toutes les images.
  text: string
  options: string[]
  // Œuvres d'art seulement : vrai auteur de chaque proposition, nom d'usage, dans le même ordre. Les quatre ou aucun.
  authors?: string[]
  correctIndex: number
  acceptedAnswers: string[]
  difficulty: number
  // Pourquoi cette image (pour la relecture, jamais publié).
  reason: string
  source: ImageSource
  // Moyenne et difficile : ce que l'image montre et qui départage la bonne réponse des trois autres. Pour la page de
  // contrôle seulement, jamais publié. Hors de l'approbation.
  visibleClue?: string
  // Titre affiché par la TV à la place de source.title, quand celui-ci est trop long. Hors de l'approbation.
  shortTitle?: string
  // Titre court proposé, pas encore vérifié par Loann : jamais publié en attendant (la TV garde le titre complet).
  shortTitleToCheck?: true
  crop: Crop
  focus: { x: number; y: number }
  zoom: number
  checks: Record<CheckName, boolean>
  // approvedKey : état exact de la fiche approuvée ; tout changement ensuite annule l'approbation.
  decision: 'pending' | 'approved' | 'rejected'
  approvedKey?: string
  note?: string
}

// --- Taille et recadrage ---

export function cropHeight(width: number): number {
  return Math.round(width / ZOOM_FRAME_RATIO)
}

// Plus grand recadrage possible au format de la TV, centré.
export function largestCrop(imageWidth: number, imageHeight: number): Crop {
  let width = Math.min(imageWidth, Math.floor(imageHeight * ZOOM_FRAME_RATIO))
  while (cropHeight(width) > imageHeight) width--
  return { x: Math.floor((imageWidth - width) / 2), y: Math.floor((imageHeight - cropHeight(width)) / 2), width }
}

// Recadrage ramené dans l'image, en pixels entiers.
export function clampCrop(crop: Crop, imageWidth: number, imageHeight: number): Crop {
  const width = Math.min(Math.max(1, Math.round(crop.width)), largestCrop(imageWidth, imageHeight).width)
  return {
    width,
    x: Math.min(Math.max(0, Math.round(crop.x)), imageWidth - width),
    y: Math.min(Math.max(0, Math.round(crop.y)), imageHeight - cropHeight(width)),
  }
}

// Grossissement de départ le plus fort sans perdre en netteté : × 6, réduit jusqu'à × 5 ; null : image trop petite.
export function maxZoom(width: number): number | null {
  if (width < MIN_WIDTH) return null
  if (width >= FULL_ZOOM_WIDTH) return ZOOM_DEFAULT_FACTOR
  return Math.max(ZOOM_MIN_FACTOR, Math.floor((width / OUTPUT_WIDTH) ** 2 * 10) / 10)
}

function pixels(value: number): string {
  return String(value).replace(/\B(?=(\d{3})+$)/g, ' ')
}

export function tooSmallMessage(width: number): string {
  const size = (value: number) => `${pixels(value)} × ${pixels(cropHeight(value))} px`
  return `Image trop petite : ${size(width)} après recadrage. Il faut au moins ${size(MIN_WIDTH)} (départ × ${ZOOM_MIN_FACTOR}), idéalement ${size(FULL_ZOOM_WIDTH)} (départ × ${ZOOM_DEFAULT_FACTOR}).`
}

// Zone du gros plan, en parts de l'image recadrée : elle couvre le recul jusqu'à la racine du départ (plan, 3.3).
export function detailArea(focus: { x: number; y: number }, zoom: number): { x: number; y: number; width: number; height: number } {
  const size = 1 / Math.sqrt(zoom)
  const start = (value: number) => Math.min(1 - size, Math.max(0, value - size / 2))
  const round = (value: number) => Math.round(value * 1e5) / 1e5
  return { x: round(start(focus.x)), y: round(start(focus.y)), width: round(size), height: round(size) }
}

// --- Licences ---

export type LicenseResult = { ok: true; license: string; licenseUrl: string } | { ok: false; reason: string }

const LICENSE_HELP = 'Acceptées : domaine public, CC0, CC BY.'

// Licence d'après l'adresse officielle de Creative Commons : seule la famille exacte est acceptée.
export function licenseFromUrl(url: string): LicenseResult {
  const path = /^https?:\/\/creativecommons\.org\/(?:licenses\/([a-z-]+)\/(\d\.\d)|publicdomain\/(zero|mark)\/1\.0)(\/[a-z/.-]*)?$/i.exec(url.trim())
  if (!path) return { ok: false, reason: `Licence non reconnue : « ${url || 'aucune'} ». ${LICENSE_HELP}` }
  const [, family, version, dedication] = path
  if (dedication) {
    const isZero = dedication.toLowerCase() === 'zero'
    return { ok: true, license: isZero ? 'CC0-1.0' : 'PDM-1.0', licenseUrl: `https://creativecommons.org/publicdomain/${isZero ? 'zero' : 'mark'}/1.0/` }
  }
  if (family.toLowerCase() !== 'by') return { ok: false, reason: `Licence CC ${family.toUpperCase()} ${version} refusée (partage à l'identique, usage non commercial ou modification interdite). ${LICENSE_HELP}` }
  return { ok: true, license: `CC-BY-${version}`, licenseUrl: url.trim().replace(/^http:/, 'https:') }
}

// Sources écartées par Loann : un fichier de Commons peut en venir.
const REFUSED_ORIGINS = /unsplash|pexels|pixabay|art institute of chicago|\bnasa\b|smithsonian|\bsi\.edu\b/i
// Domaine public valable en France : auteur mort depuis 70 ans ou plus, ou renoncement de l'auteur. « Domaine public aux
// États-Unis » seul ne suffit pas.
const PUBLIC_DOMAIN_PROOF = /^PD-(old-(70|75|80|90|100)\b|art-(70|80|90|100)\b|old-auto|self$|user|author$)/i

export interface CommonsFacts {
  // Champs « extmetadata » de l'API de Commons.
  license: string
  licenseUrl: string
  restrictions: string
  // Textes où peut apparaître une source écartée (titre, crédit, auteur, catégories).
  origin: string
  // Modèles de la page, sans « Template: ».
  templates: string[]
}

export function commonsLicense(facts: CommonsFacts): LicenseResult {
  const origin = REFUSED_ORIGINS.exec([facts.origin, ...facts.templates].join(' '))
  if (origin) return { ok: false, reason: `Source écartée : l'image vient de « ${origin[0]} ».` }
  if (facts.restrictions) return { ok: false, reason: `Restriction signalée sur la page : ${facts.restrictions}.` }
  const all = [facts.license, ...facts.templates].join(' ')
  if (/\b(cc-)?by-(sa|nc|nd)/i.test(facts.license)) return { ok: false, reason: `Licence ${facts.license} refusée. ${LICENSE_HELP}` }
  if (facts.licenseUrl) return licenseFromUrl(facts.licenseUrl)
  if (/^pd|public domain/i.test(facts.license)) {
    const proof = facts.templates.find((template) => PUBLIC_DOMAIN_PROOF.test(template))
    if (proof) return { ok: true, license: 'PDM-1.0', licenseUrl: 'https://creativecommons.org/publicdomain/mark/1.0/' }
    return { ok: false, reason: "Domaine public non prouvé pour la France : la page ne dit pas que l'auteur est mort depuis 70 ans." }
  }
  return { ok: false, reason: `Licence non reconnue : « ${all.slice(0, 80)} ». ${LICENSE_HELP}` }
}

// --- Contrôle d'une fiche ---

// Tout ce que Loann approuve : image, cadrage, départ, question. La note, l'indice visible, le titre court et les cases n'en font pas partie.
export function approvalKey(fiche: ImageFiche): string {
  const { theme, text, options, correctIndex, acceptedAnswers, difficulty, source, crop, focus, zoom } = fiche
  const content = JSON.stringify([theme, text, options, correctIndex, acceptedAnswers, difficulty, source.sha256, source.license, source.author, source.title, source.pageUrl, crop.x, crop.y, crop.width, focus.x, focus.y, zoom, ...(fiche.authors ?? [])])
  return createHash('sha256').update(content).digest('hex').slice(0, 16)
}

// Propositions telles que le jeu les reçoit, avec leur auteur s'il y en a.
export function publishedOptions({ options, authors }: Pick<ImageFiche, 'options' | 'authors'>): string[] {
  return options.map((option, index) => zoomOption(option, authors?.[index]))
}

function authorErrors({ options, authors }: ImageFiche): string[] {
  if (authors === undefined) return []
  const errors: string[] = []
  if (authors.length !== options.length || authors.some((author) => !author.trim())) errors.push('Auteurs : remplis les quatre ou aucun, sinon la bonne réponse se repère.')
  for (const author of authors) {
    if (author.length > ZOOM_AUTHOR_MAX_LENGTH) errors.push(`Auteur trop long : « ${author} » (${author.length} caractères, ${ZOOM_AUTHOR_MAX_LENGTH} au plus). Mets le nom d'usage.`)
  }
  return errors
}

export function isApproved(fiche: ImageFiche): boolean {
  return fiche.decision === 'approved' && fiche.approvedKey === approvalKey(fiche) && CHECKS.every((name) => fiche.checks[name] === true)
}

function isShare(value: number): boolean {
  return Number.isFinite(value) && value >= 0 && value <= 1
}

// Erreurs : l'image ne peut pas être approuvée ni fabriquée.
export function ficheErrors(fiche: ImageFiche): string[] {
  const errors: string[] = []
  const { source, crop, focus, zoom, options } = fiche
  if (!/^[a-z0-9-]{1,32}$/.test(fiche.id)) errors.push('Identifiant : minuscules, chiffres et tirets, 32 caractères au plus.')
  if (!IMAGE_THEMES.includes(fiche.theme)) errors.push(`Thème inconnu : « ${fiche.theme} ».`)
  if (fiche.text !== ZOOM_QUESTION_TEXT) errors.push(`Question : toujours « ${ZOOM_QUESTION_TEXT} ».`)

  if (options.length !== 4 || options.some((option) => !option.trim())) errors.push('Il faut quatre propositions.')
  const maxLength = fiche.authors ? ZOOM_TITLE_MAX_LENGTH : ZOOM_OPTION_MAX_LENGTH
  for (const option of options) {
    if (option.length > maxLength) errors.push(`Proposition trop longue : « ${option} » (${option.length} caractères, ${maxLength} au plus${fiche.authors ? ' avec un auteur' : ''}).`)
  }
  errors.push(...authorErrors(fiche))
  if ([...options, ...(fiche.authors ?? [])].some((text) => text.includes(TRACK_OPTION_SEPARATOR))) errors.push('Le tiret « – » entre espaces sépare le titre de l’auteur : remplis le champ Auteur.')
  if (new Set(options.map((option) => option.trim().toLocaleLowerCase('fr'))).size !== options.length) errors.push('Deux propositions sont identiques.')
  if (![0, 1, 2, 3].includes(fiche.correctIndex)) errors.push('Bonne réponse non choisie.')
  if (![1, 2, 3].includes(fiche.difficulty)) errors.push('Difficulté : 1, 2 ou 3.')
  if (fiche.difficulty > 1 && !fiche.visibleClue?.trim()) errors.push('Indice visible manquant : dis ce que l’image montre et qui départage la bonne réponse des trois autres.')
  if ((fiche.visibleClue?.length ?? 0) > VISIBLE_CLUE_MAX_LENGTH) errors.push(`Indice visible : ${VISIBLE_CLUE_MAX_LENGTH} caractères au plus.`)
  options.forEach((option, index) => {
    if (!option.trim()) return
    const accepted = isAnswerCorrect(option, fiche.acceptedAnswers)
    if (index === fiche.correctIndex && !accepted) errors.push(`La bonne réponse « ${option} » n'est pas dans les réponses acceptées.`)
    if (index !== fiche.correctIndex && accepted) errors.push(`La mauvaise réponse « ${option} » serait acceptée.`)
  })

  const license = licenseFromUrl(source.licenseUrl)
  if (!license.ok) errors.push(license.reason)
  else if (license.license !== source.license) errors.push(`Licence « ${source.license} » différente de son lien (${license.license}).`)
  const credit = { titre: source.title, auteur: source.author, source: source.sourceName }
  for (const [name, value] of Object.entries(credit)) {
    if (!value.trim() || value.length > 140) errors.push(`Crédit incomplet : ${name} vide ou de plus de 140 caractères.`)
  }
  if (fiche.shortTitle !== undefined && (!fiche.shortTitle.trim() || fiche.shortTitle.length > SHORT_TITLE_MAX_LENGTH)) errors.push(`Titre court : 1 à ${SHORT_TITLE_MAX_LENGTH} caractères.`)
  for (const url of [source.pageUrl, source.imageUrl]) if (!/^https:\/\/\S+$/.test(url)) errors.push(`Lien de la source invalide : « ${url} ».`)

  const clamped = clampCrop(crop, source.width, source.height)
  if (clamped.x !== crop.x || clamped.y !== crop.y || clamped.width !== crop.width) errors.push("Cadrage hors de l'image.")
  if (!isShare(focus.x) || !isShare(focus.y)) errors.push("Point de zoom hors de l'image.")
  const max = maxZoom(crop.width)
  if (max === null) errors.push(tooSmallMessage(crop.width))
  else if (!(zoom >= ZOOM_MIN_FACTOR && zoom <= max)) errors.push(`Départ × ${zoom} impossible : entre × ${ZOOM_MIN_FACTOR} et × ${String(max).replace('.', ',')} pour cette image.`)
  return errors
}

export function ficheWarnings(fiche: ImageFiche): string[] {
  const warnings = fiche.options
    .filter((option) => option.length > OPTION_WARNING_LENGTH && option.length <= ZOOM_OPTION_MAX_LENGTH)
    .map((option) => `« ${option} » fait ${option.length} caractères : au-delà de ${OPTION_WARNING_LENGTH}, la TV réduit le texte.`)
  if (!fiche.shortTitle && fiche.source.title.length > SHORT_TITLE_MAX_LENGTH) warnings.push(`Titre de ${fiche.source.title.length} caractères : donne un titre court pour la TV.`)
  if (fiche.shortTitle && fiche.shortTitleToCheck) warnings.push(`Titre court « ${fiche.shortTitle} » à vérifier : pas encore affiché sur la TV.`)
  const max = maxZoom(fiche.crop.width)
  if (max !== null && max < ZOOM_DEFAULT_FACTOR) warnings.push(`Image un peu petite (${pixels(fiche.crop.width)} px après recadrage) : départ réduit à × ${String(max).replace('.', ',')} au plus.`)
  return warnings
}

// Une même image ne sert jamais deux fois, même recadrée autrement.
export function duplicateErrors(fiches: readonly ImageFiche[]): string[] {
  const errors: string[] = []
  const seen = new Map<string, string>()
  for (const fiche of fiches.filter(({ decision }) => decision !== 'rejected')) {
    for (const key of new Set([fiche.source.sha256, fiche.source.pageUrl])) {
      const other = seen.get(key)
      if (other) errors.push(`${fiche.id} : même image que ${other}.`)
      else seen.set(key, fiche.id)
    }
  }
  return [...new Set(errors)]
}

// Nom d'un fichier publié : empreinte de son contenu, sans rapport avec la réponse.
export function fingerprint(content: Uint8Array): string {
  return createHash('sha256').update(content).digest('hex').slice(0, 16)
}
