// Caractères présents dans les polices affichées (TV, appli, site des joueurs) : lecture de la table cmap des
// fichiers TTF et WOFF2, sans dépendance (WOFF2 : un flux Brotli, que Node sait décompresser). Sert au build du
// contenu : un caractère absent d'une police s'afficherait dans une police de secours (« Ernő » sur la TV).
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { brotliDecompressSync } from 'node:zlib'

import { contentDir } from './musicCheck'

// Étiquettes des tables connues de WOFF2 (spécification W3C, table « Known Table Tags »), dans l'ordre.
const WOFF2_KNOWN_TAGS = [
  'cmap', 'head', 'hhea', 'hmtx', 'maxp', 'name', 'OS/2', 'post', 'cvt ', 'fpgm', 'glyf', 'loca', 'prep', 'CFF ', 'VORG', 'EBDT',
  'EBLC', 'gasp', 'hdmx', 'kern', 'LTSH', 'PCLT', 'VDMX', 'vhea', 'vmtx', 'BASE', 'GDEF', 'GPOS', 'GSUB', 'EBSC', 'JSTF', 'MATH',
  'CBDT', 'CBLC', 'COLR', 'CPAL', 'SVG ', 'sbix', 'acnt', 'avar', 'bdat', 'bloc', 'bsln', 'cvar', 'fdsc', 'feat', 'fmtx', 'fvar',
  'gvar', 'hsty', 'just', 'lcar', 'mort', 'morx', 'opbd', 'prop', 'trak', 'Zapf', 'Silf', 'Glat', 'Gloc', 'Feat', 'Sill',
]

function tagAt(data: Buffer, offset: number): string {
  return data.toString('latin1', offset, offset + 4)
}

// Table cmap d'une police TrueType ou OpenType non compressée.
function sfntCmap(data: Buffer): Buffer {
  const numTables = data.readUInt16BE(4)
  for (let index = 0; index < numTables; index++) {
    const record = 12 + index * 16
    if (tagAt(data, record) === 'cmap') return data.subarray(data.readUInt32BE(record + 8), data.readUInt32BE(record + 8) + data.readUInt32BE(record + 12))
  }
  throw new Error('table cmap absente')
}

// Entier WOFF2 « UIntBase128 » : 7 bits par octet, le bit de poids fort indique la suite.
function readBase128(data: Buffer, offset: number): [number, number] {
  let value = 0
  for (let index = 0; index < 5; index++) {
    const byte = data[offset + index]
    value = value * 128 + (byte & 0x7f)
    if ((byte & 0x80) === 0) return [value, offset + index + 1]
  }
  throw new Error('entier UIntBase128 trop long')
}

// Table cmap d'une police WOFF2 : la cmap n'est jamais transformée, elle se lit telle quelle dans le flux
// décompressé, où les tables se suivent dans l'ordre du répertoire.
function woff2Cmap(data: Buffer): Buffer {
  const numTables = data.readUInt16BE(12)
  const compressedLength = data.readUInt32BE(20)
  let offset = 48
  const tables: { tag: string; length: number }[] = []
  for (let index = 0; index < numTables; index++) {
    const flags = data[offset++]
    let tag = WOFF2_KNOWN_TAGS[flags & 0x3f]
    if ((flags & 0x3f) === 63) {
      tag = tagAt(data, offset)
      offset += 4
    }
    const transform = flags >> 6
    let originalLength: number
    ;[originalLength, offset] = readBase128(data, offset)
    const isTransformed = tag === 'glyf' || tag === 'loca' ? transform === 0 : transform !== 0
    let length = originalLength
    if (isTransformed) [length, offset] = readBase128(data, offset)
    tables.push({ tag, length })
  }
  const stream = brotliDecompressSync(data.subarray(offset, offset + compressedLength))
  let position = 0
  for (const table of tables) {
    if (table.tag === 'cmap') return stream.subarray(position, position + table.length)
    position += table.length
  }
  throw new Error('table cmap absente')
}

// Caractères qui ont un glyphe : sous-tables Unicode de format 4 (plan de base) et 12 (tout Unicode).
function cmapCodepoints(cmap: Buffer): Set<number> {
  const codepoints = new Set<number>()
  const numTables = cmap.readUInt16BE(2)
  for (let index = 0; index < numTables; index++) {
    const platform = cmap.readUInt16BE(4 + index * 8)
    const encoding = cmap.readUInt16BE(6 + index * 8)
    const isUnicode = platform === 0 || (platform === 3 && (encoding === 1 || encoding === 10))
    if (!isUnicode) continue
    const sub = cmap.subarray(cmap.readUInt32BE(8 + index * 8))
    const format = sub.readUInt16BE(0)
    if (format === 4) addFormat4(sub, codepoints)
    if (format === 12) addFormat12(sub, codepoints)
  }
  return codepoints
}

function addFormat4(sub: Buffer, codepoints: Set<number>): void {
  const segCount = sub.readUInt16BE(6) / 2
  const ends = 14
  const starts = ends + segCount * 2 + 2
  const deltas = starts + segCount * 2
  const rangeOffsets = deltas + segCount * 2
  for (let segment = 0; segment < segCount; segment++) {
    const end = sub.readUInt16BE(ends + segment * 2)
    const start = sub.readUInt16BE(starts + segment * 2)
    const delta = sub.readInt16BE(deltas + segment * 2)
    const rangeOffset = sub.readUInt16BE(rangeOffsets + segment * 2)
    for (let code = start; code <= end && code !== 0xffff; code++) {
      let glyph: number
      if (rangeOffset === 0) glyph = (code + delta) & 0xffff
      else {
        const glyphIndexAt = rangeOffsets + segment * 2 + rangeOffset + (code - start) * 2
        glyph = sub.readUInt16BE(glyphIndexAt)
        if (glyph !== 0) glyph = (glyph + delta) & 0xffff
      }
      if (glyph !== 0) codepoints.add(code)
    }
  }
}

function addFormat12(sub: Buffer, codepoints: Set<number>): void {
  const groups = sub.readUInt32BE(12)
  for (let group = 0; group < groups; group++) {
    const start = sub.readUInt32BE(16 + group * 12)
    const end = sub.readUInt32BE(20 + group * 12)
    for (let code = start; code <= end; code++) codepoints.add(code)
  }
}

export function fontCodepoints(file: string): Set<number> {
  const data = readFileSync(file)
  const signature = tagAt(data, 0)
  if (signature === 'wOF2') return cmapCodepoints(woff2Cmap(data))
  if (signature === 'wOFF') throw new Error(`${file} : WOFF 1 non lu (utiliser le .woff2)`)
  return cmapCodepoints(sfntCmap(data))
}

// Une police telle qu'un écran l'affiche : les caractères qu'elle dessine vraiment. uppercased : l'écran met
// parfois ce texte en majuscules (TV : bonne réponse en saisie libre), la majuscule de chaque caractère compte aussi.
export interface DisplayedFont {
  label: string
  codepoints: Set<number>
  isMissing: boolean
  uppercased?: boolean
}

const repoDir = join(contentDir, '..')

function filesIn(dir: string, pattern: RegExp): string[] {
  return existsSync(dir) ? readdirSync(dir).filter((name) => pattern.test(name)).map((name) => join(dir, name)) : []
}

// Plage « unicode-range » d'une déclaration @font-face : U+0041, U+0100-017F (pas de jokers dans nos polices).
export type CodeRange = [number, number]

export function parseUnicodeRange(value: string): CodeRange[] {
  return value.split(',').map((part) => {
    const match = /^\s*U\+([0-9A-F]+)(?:-([0-9A-F]+))?\s*$/i.exec(part)
    if (!match) throw new Error(`unicode-range illisible : « ${part} »`)
    const first = parseInt(match[1], 16)
    return [first, match[2] ? parseInt(match[2], 16) : first]
  })
}

// Déclaration @font-face lue dans une feuille de style : famille, graisse, fichier (src, résolu par resolveUrl),
// plage (toute la table Unicode si absente).
export interface FontFace {
  family: string
  weight: number
  file: string
  ranges: CodeRange[]
}

function descriptor(body: string, name: string): string | undefined {
  return new RegExp(`${name}\\s*:\\s*([^;]+);`).exec(body)?.[1].trim()
}

export function parseFontFaces(css: string, resolveUrl: (url: string) => string): FontFace[] {
  const faces: FontFace[] = []
  for (const [, body] of css.matchAll(/@font-face\s*\{([^}]*)\}/g)) {
    const family = descriptor(body, 'font-family')?.replace(/['"]/g, '')
    const url = /url\(\s*['"]?([^'")]+)['"]?\s*\)/.exec(body)?.[1]
    if (!family || !url) throw new Error(`@font-face incomplète : ${body.trim()}`)
    const range = descriptor(body, 'unicode-range')
    faces.push({ family, weight: Number(descriptor(body, 'font-weight') ?? 400), file: resolveUrl(url), ranges: range ? parseUnicodeRange(range) : [[0, 0x10ffff]] })
  }
  return faces
}

const inRanges = (code: number, ranges: CodeRange[]) => ranges.some(([first, last]) => code >= first && code <= last)

// Caractères dessinés par une famille dans une graisse, comme le navigateur les choisit : pour chaque caractère, la
// dernière déclaration dont la plage le contient (CSS Fonts 4, « unicode-range » : les déclarations sont essayées de
// la dernière à la première), et seulement si son fichier a le glyphe. Un caractère dans la plage d'un fichier qui
// ne l'a pas n'est pas dessiné par cette police, même si un autre fichier l'a.
export function faceCodepoints(faces: FontFace[], readCodepoints: (file: string) => Set<number>): Set<number> {
  const covered = new Set<number>()
  faces.forEach((face, index) => {
    const later = faces.slice(index + 1)
    for (const code of readCodepoints(face.file)) {
      if (inRanges(code, face.ranges) && !later.some((other) => inRanges(code, other.ranges))) covered.add(code)
    }
  })
  return covered
}

// Polices de la TV : déclarations de fontsource importées par receiver/src/theme.css, puis celles de theme.css
// lui-même (Bowlby One complète, receiver/public/fonts), dans l'ordre de la feuille de style.
export function tvFontFaces(): FontFace[] {
  const receiver = join(repoDir, 'receiver')
  const theme = readFileSync(join(receiver, 'src/theme.css'), 'utf8')
  const imported = [...theme.matchAll(/@import\s+'(@fontsource\/[^']+)'/g)].flatMap(([, module]) => {
    const cssFile = join(receiver, 'node_modules', module)
    if (!existsSync(cssFile)) return []
    return parseFontFaces(readFileSync(cssFile, 'utf8'), (url) => join(cssFile, '..', url))
  })
  return [...imported, ...parseFontFaces(theme, (url) => join(receiver, 'public', url))]
}

function unionOf(files: string[]): Set<number> {
  const codepoints = new Set<number>()
  for (const file of files) for (const code of fontCodepoints(file)) codepoints.add(code)
  return codepoints
}

function fileFont(label: string, files: string[]): DisplayedFont {
  return { label, codepoints: unionOf(files), isMissing: files.length === 0 }
}

// Polices des trois affichages : TV (déclarations @font-face réelles, par plage), site des joueurs (woff2 servis
// par le site), appli (TTF de @expo-google-fonts). Une police introuvable (dépendances non installées) est signalée.
export function displayedFonts(): DisplayedFont[] {
  const google = join(repoDir, 'app/node_modules/@expo-google-fonts')
  const site = join(repoDir, 'app/public/fonts')
  const tvFaces = tvFontFaces()
  const tvFont = (label: string, family: string, weight: number): DisplayedFont => {
    const faces = tvFaces.filter((face) => face.family === family && face.weight === weight && existsSync(face.file))
    return { label, codepoints: faceCodepoints(faces, fontCodepoints), isMissing: faces.length === 0, uppercased: true }
  }
  return [
    tvFont('TV · Bowlby One', 'Bowlby One', 400),
    ...[700, 800, 900].map((weight) => tvFont(`TV · Nunito ${weight}`, 'Nunito', weight)),
    fileFont('Site des joueurs · Bowlby One', filesIn(site, /^bowlby-one-400\.woff2$/)),
    ...[700, 800, 900].map((weight) => fileFont(`Site des joueurs · Nunito ${weight}`, filesIn(site, new RegExp(`^nunito-${weight}\\.woff2$`)))),
    fileFont('Appli · Bowlby One', filesIn(join(google, 'bowlby-one/400Regular'), /\.ttf$/)),
    fileFont('Appli · Nunito 700', filesIn(join(google, 'nunito/700Bold'), /\.ttf$/)),
    fileFont('Appli · Nunito 800', filesIn(join(google, 'nunito/800ExtraBold'), /\.ttf$/)),
    fileFont('Appli · Nunito 900', filesIn(join(google, 'nunito/900Black'), /\.ttf$/)),
  ]
}

// Caractère à ne pas vérifier : blancs (espace, retour à la ligne, espace insécable), jamais dessinés.
function isBlank(char: string): boolean {
  return /\s/u.test(char)
}

export interface MissingGlyph {
  char: string
  fonts: string[]
}

// Caractères à dessiner pour un texte : les siens, plus leurs majuscules si l'écran le met en majuscules (« ÿ » donne
// « Ÿ », « ß » donne « SS »).
function charsToDraw(text: string, uppercased: boolean): Set<string> {
  return new Set([...text, ...(uppercased ? text.toUpperCase() : '')].filter((char) => !isBlank(char)))
}

// Pour chaque caractère du texte absent d'au moins une police : les polices qui ne l'ont pas.
export function missingGlyphs(text: string, fonts: { label: string; codepoints: Set<number>; uppercased?: boolean }[]): MissingGlyph[] {
  const lackingByChar = new Map<string, string[]>()
  for (const font of fonts) {
    for (const char of charsToDraw(text, font.uppercased ?? false)) {
      if (font.codepoints.has(char.codePointAt(0)!)) continue
      lackingByChar.set(char, [...(lackingByChar.get(char) ?? []), font.label])
    }
  }
  return [...lackingByChar].map(([char, lacking]) => ({ char, fonts: lacking }))
}

// Champs d'un quiz affichés à l'écran (TV, téléphones) : titre, thème, description, énoncé, propositions,
// réponse attendue, explication, Bluff (vraie réponse, leurres), orthographe affichée d'un morceau. Les
// identifiants, alias et champs Deezer (music.artist, music.title) ne sont jamais affichés tels quels.
const DISPLAYED_KEYS = new Set(['title', 'theme', 'description', 'text', 'options', 'acceptedAnswers', 'explanation', 'answer', 'decoys', 'example', 'displayTitle', 'displayArtist'])

export interface DisplayedText {
  // « id-de-question » ou « quiz » pour les champs du quiz lui-même.
  where: string
  text: string
}

export function displayedTexts(quiz: { questions?: unknown[] } & Record<string, unknown>): DisplayedText[] {
  const texts: DisplayedText[] = []
  const collect = (value: unknown, where: string) => {
    if (typeof value === 'string') texts.push({ where, text: value })
    else if (Array.isArray(value)) value.forEach((item) => collect(item, where))
  }
  for (const [key, value] of Object.entries(quiz)) if (DISPLAYED_KEYS.has(key)) collect(value, 'quiz')
  for (const question of quiz.questions ?? []) {
    if (typeof question !== 'object' || question === null) continue
    const record = question as Record<string, unknown>
    const where = typeof record.id === 'string' ? record.id : '?'
    for (const [key, value] of Object.entries(record)) if (DISPLAYED_KEYS.has(key)) collect(value, where)
    if (typeof record.music === 'object' && record.music !== null) {
      for (const [key, value] of Object.entries(record.music)) if (DISPLAYED_KEYS.has(key)) collect(value, where)
    }
  }
  return texts
}
