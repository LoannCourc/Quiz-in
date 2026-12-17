import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'

import { displayedFonts, faceCodepoints, fontCodepoints, missingGlyphs, parseUnicodeRange, tvFontFaces, type FontFace } from '../../content/scripts/fontCoverage'

const code = (char: string) => char.codePointAt(0)!

describe('Plages unicode-range', () => {
  test('caractère seul et intervalle', () => {
    expect(parseUnicodeRange('U+0178, U+0152-0153')).toEqual([
      [0x178, 0x178],
      [0x152, 0x153],
    ])
  })

  test('plage illisible refusée', () => {
    expect(() => parseUnicodeRange('U+01??')).toThrow()
  })
})

describe('Police choisie par le navigateur, caractère par caractère', () => {
  const files: Record<string, Set<number>> = {
    latin: new Set([code('a'), code('œ')]),
    // Fichier dont la plage contient « œ » sans en avoir le glyphe.
    trou: new Set([code('b')]),
    complet: new Set([code('a'), code('œ'), code('Ÿ')]),
  }
  const face = (file: string, ranges: [number, number][]): FontFace => ({ family: 'Essai', weight: 400, file, ranges })
  const covered = (faces: FontFace[]) => faceCodepoints(faces, (file) => files[file])

  test('chaque fichier ne compte que dans sa plage', () => {
    const result = covered([face('latin', [[0, 0xff]]), face('complet', [[0x178, 0x178]])])
    expect([...result].sort()).toEqual([code('a'), code('Ÿ')].sort())
    // « œ » est hors de la plage de « latin » : jamais dessiné par cette famille.
    expect(result.has(code('œ'))).toBe(false)
  })

  test('la dernière déclaration qui couvre un caractère l’emporte, même sans le glyphe', () => {
    const result = covered([face('complet', [[0, 0x10ffff]]), face('trou', [[0x153, 0x153]])])
    expect(result.has(code('œ'))).toBe(false)
    expect(result.has(code('Ÿ'))).toBe(true)
  })
})

describe('Polices réelles de la TV', () => {
  const fonts = displayedFonts().filter((font) => font.label.startsWith('TV · '))

  test('les quatre polices de la TV sont trouvées', () => {
    expect(fonts.map((font) => [font.label, font.isMissing])).toEqual([
      ['TV · Bowlby One', false],
      ['TV · Nunito 700', false],
      ['TV · Nunito 800', false],
      ['TV · Nunito 900', false],
    ])
  })

  test('« œ », « Œ » et « Ÿ » dessinés par Bowlby One et Nunito', () => {
    expect(missingGlyphs('bœuf Œil Ÿ', fonts)).toEqual([])
  })

  test('majuscules contrôlées : « ÿ » demande « Ÿ » (bonne réponse en majuscules)', () => {
    const withoutFullFont = tvFontFaces().filter((face) => face.family === 'Bowlby One' && !face.file.endsWith('bowlby-one-400-full.ttf'))
    const bowlbySubsetOnly = { label: 'Bowlby One (sous-ensemble seul)', codepoints: faceCodepoints(withoutFullFont, fontCodepoints), uppercased: true }
    expect(missingGlyphs('Queensrÿche', [bowlbySubsetOnly])).toEqual([{ char: 'Ÿ', fonts: ['Bowlby One (sous-ensemble seul)'] }])
  })

  test('un caractère absent est signalé, avec sa majuscule', () => {
    expect(missingGlyphs('Ernő', fonts).map(({ char }) => char)).toEqual(['ő', 'Ő'])
  })

  // ✓ et ✕ (Réponse libre) : libellés pour le lecteur d’écran seulement, dessinés en CSS à l’écran.
  const SYSTEM_MARKS = /[✓✕]/g

  test('textes de la TV (receiver/src/strings.ts) dessinés, majuscules comprises', () => {
    const source = readFileSync(join(__dirname, '../../receiver/src/strings.ts'), 'utf8').replace(/^\s*\/\/.*$/gm, '')
    const literals = [...source.matchAll(/'((?:[^'\\]|\\.)*)'|`([^`]*)`/g)].map((match) => match[1] ?? match[2]).join(' ')
    expect(missingGlyphs(literals.replace(SYSTEM_MARKS, ''), fonts)).toEqual([])
  })
})
