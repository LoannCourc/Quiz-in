import { execFileSync } from 'node:child_process'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { approvalKey, CHECKS, clampCrop, commonsLicense, cropHeight, detailArea, duplicateErrors, ficheErrors, ficheWarnings, isApproved, largestCrop, licenseFromUrl, maxZoom, publishedOptions, tooSmallMessage, type CommonsFacts, type ImageFiche } from '../../content/scripts/images/rules'
import { withoutLabels } from '../../content/scripts/images/sources'
import { ZOOM_QUESTION_TEXT } from '../../shared/zoom'
import { parseZoomQuestions } from '../../shared/quizValidation'

describe('titre lu sur Commons', () => {
  it('retire la liste des traductions', () => {
    const labels = 'German: Der Schrei The Scream title QS:P1476,de:"Der Schrei " label QS:Lde,"Der Schrei " label QS:Len,"The Scream"'
    expect(withoutLabels(labels)).toBe('The Scream')
    expect(withoutLabels('Le Cri label QS:Lfr,"Le Cri"')).toBe('Le Cri')
    expect(withoutLabels('The Tower of Babel')).toBe('The Tower of Babel')
  })
})

const BY = 'https://creativecommons.org/licenses/by/4.0/'

function fiche(change: Partial<ImageFiche> = {}): ImageFiche {
  return {
    id: 'test-image',
    theme: 'Géographie',
    text: ZOOM_QUESTION_TEXT,
    options: ['Pétra', 'Angkor', 'Pompéi', 'Machu Picchu'],
    correctIndex: 3,
    acceptedAnswers: ['Machu Picchu'],
    difficulty: 2,
    visibleClue: 'Terrasses et pic en pain de sucre.',
    reason: '',
    source: { kind: 'commons', pageUrl: 'https://commons.wikimedia.org/wiki/File:A.jpg', imageUrl: 'https://upload.wikimedia.org/a.jpg', title: 'A', author: 'Quelqu’un', sourceName: 'Wikimedia Commons', license: 'CC-BY-4.0', licenseUrl: BY, file: 'a.jpg', width: 4320, height: 3240, sha256: 'a'.repeat(64) },
    crop: largestCrop(4320, 3240),
    focus: { x: 0.5, y: 0.5 },
    zoom: 6,
    checks: { license: false, people: false, marks: false, answers: false, difficulty: false },
    decision: 'pending',
    ...change,
  }
}

function approve(value: ImageFiche): ImageFiche {
  const checks = Object.fromEntries(CHECKS.map((name) => [name, true])) as ImageFiche['checks']
  return { ...value, checks, decision: 'approved', approvedKey: approvalKey(value) }
}

describe('indice visible', () => {
  it('obligatoire en moyenne et difficile, facultatif en facile', () => {
    for (const difficulty of [2, 3]) expect(ficheErrors(fiche({ difficulty, visibleClue: ' ' }))).toEqual([expect.stringContaining('Indice visible manquant')])
    expect(ficheErrors(fiche({ difficulty: 1, visibleClue: undefined }))).toEqual([])
    expect(ficheErrors(fiche({ visibleClue: 'a'.repeat(161) }))).toHaveLength(1)
  })

  it('le changer n’annule pas l’approbation', () => {
    expect(isApproved({ ...approve(fiche()), visibleClue: 'Autre indice.' })).toBe(true)
  })

  it('n’apparaît jamais dans la fabrication ni dans le jeu', () => {
    const root = join(import.meta.dirname, '../..')
    const files = execFileSync('git', ['grep', '-l', 'visibleClue', '--', '*.ts', '*.tsx', '*.js', '*.mjs'], { cwd: root, encoding: 'utf8' }).trim().split('\n')
    expect(files.filter((file) => !/^content\/scripts\/images\/(add|review|rules)\.ts$|^content\/scripts\/images\/page\/|^tests\/unit\//.test(file))).toEqual([])
  })
})

describe('taille et départ', () => {
  it('× 6 dès 3 920 px, réduit jusqu’à × 5, refus sous 3 580 px', () => {
    expect([maxZoom(6000), maxZoom(3920), maxZoom(3919), maxZoom(3867), maxZoom(3580)]).toEqual([6, 6, 5.9, 5.8, 5])
    expect(maxZoom(3579)).toBeNull()
  })

  it('le refus donne la taille trouvée et la taille requise', () => {
    expect(tooSmallMessage(3200)).toBe('Image trop petite : 3 200 × 2 028 px après recadrage. Il faut au moins 3 580 × 2 269 px (départ × 5), idéalement 3 920 × 2 484 px (départ × 6).')
  })

  it('le cadre garde le format de la TV et reste dans l’image', () => {
    for (const [width, height] of [[4320, 3240], [5825, 3186], [2995, 4000], [3888, 2464]]) {
      const crop = largestCrop(width, height)
      expect(crop.x + crop.width).toBeLessThanOrEqual(width)
      expect(crop.y + cropHeight(crop.width)).toBeLessThanOrEqual(height)
      const moved = clampCrop({ x: 1e6, y: 1e6, width: 1e6 }, width, height)
      expect(moved.x + moved.width).toBeLessThanOrEqual(width)
      expect(moved.y + cropHeight(moved.width)).toBeLessThanOrEqual(height)
    }
  })

  it('le gros plan contient toujours la vue de départ et reste dans l’image', () => {
    for (const x of [0, 0.1, 0.5, 0.97, 1]) {
      const area = detailArea({ x, y: x }, 6)
      const start = Math.min(1 - 1 / 6, Math.max(0, x - 1 / 12))
      expect(area.x).toBeGreaterThanOrEqual(0)
      expect(area.x + area.width).toBeLessThanOrEqual(1.00001)
      expect(area.x).toBeLessThanOrEqual(start + 1e-4)
      expect(area.x + area.width).toBeGreaterThanOrEqual(start + 1 / 6 - 1e-4)
    }
  })
})

describe('licences', () => {
  it('accepte CC0, domaine public et CC BY', () => {
    expect(licenseFromUrl('https://creativecommons.org/publicdomain/zero/1.0/')).toMatchObject({ ok: true, license: 'CC0-1.0' })
    expect(licenseFromUrl('http://creativecommons.org/publicdomain/zero/1.0/deed.en')).toMatchObject({ ok: true, license: 'CC0-1.0' })
    expect(licenseFromUrl('https://creativecommons.org/publicdomain/mark/1.0/')).toMatchObject({ ok: true, license: 'PDM-1.0' })
    expect(licenseFromUrl('https://creativecommons.org/licenses/by/2.0')).toMatchObject({ ok: true, license: 'CC-BY-2.0' })
    expect(licenseFromUrl('https://creativecommons.org/licenses/by/3.0/de/')).toMatchObject({ ok: true, license: 'CC-BY-3.0' })
  })

  it('refuse tout le reste', () => {
    for (const family of ['by-sa', 'by-nc', 'by-nd', 'by-nc-sa', 'by-nc-nd']) expect(licenseFromUrl(`https://creativecommons.org/licenses/${family}/4.0/`).ok).toBe(false)
    for (const url of ['', 'https://example.org/licenses/by/4.0/', 'https://creativecommons.org.example.org/licenses/by/4.0/', 'https://www.gnu.org/licenses/fdl-1.3.html']) expect(licenseFromUrl(url).ok).toBe(false)
  })

  const facts = (change: Partial<CommonsFacts>): CommonsFacts => ({ license: 'cc-by-4.0', licenseUrl: BY, restrictions: '', origin: 'Own work', templates: ['Cc-by-4.0'], ...change })

  it('Commons : licence, restrictions et sources écartées', () => {
    expect(commonsLicense(facts({}))).toMatchObject({ ok: true, license: 'CC-BY-4.0' })
    expect(commonsLicense(facts({ license: 'cc-by-sa-4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0' })).ok).toBe(false)
    expect(commonsLicense(facts({ restrictions: 'personality' })).ok).toBe(false)
    for (const origin of ['Photo (Unsplash).jpg', 'from pexels.com', 'Pixabay', 'NASA/JPL', 'Art Institute of Chicago']) expect(commonsLicense(facts({ origin })).ok).toBe(false)
  })

  it('Commons : domaine public seulement si prouvé hors des États-Unis', () => {
    expect(commonsLicense(facts({ license: 'pd', licenseUrl: '', templates: ['PD-old-100-expired'] }))).toMatchObject({ ok: true, license: 'PDM-1.0' })
    expect(commonsLicense(facts({ license: 'pd', licenseUrl: '', templates: ['PD-US-expired'] })).ok).toBe(false)
  })
})

describe('contrôle d’une fiche', () => {
  it('une fiche correcte passe, sans être approuvée pour autant', () => {
    expect(ficheErrors(fiche())).toEqual([])
    expect(isApproved(fiche())).toBe(false)
  })

  it('refuse les fiches incomplètes ou fausses', () => {
    const { source } = fiche()
    const wrong: Partial<ImageFiche>[] = [
      { options: ['Pétra', 'Angkor', 'Pompéi', 'x'.repeat(41)] },
      { options: ['Pétra', 'pétra', 'Pompéi', 'Machu Picchu'] },
      { options: ['Pétra', '', 'Pompéi', 'Machu Picchu'] },
      { correctIndex: 0 },
      { acceptedAnswers: ['Machu Picchu', 'Pétra'] },
      { theme: 'Cuisine' },
      { text: 'Quel est ce lieu ?' },
      { shortTitle: ' ' },
      { shortTitle: 'x'.repeat(61) },
      { focus: { x: 1.2, y: 0.5 } },
      { zoom: 6.5 },
      { crop: { x: 2000, y: 0, width: 4320 } },
      { source: { ...source, author: '' } },
      { source: { ...source, licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/' } },
      { source: { ...source, width: 3000, height: 2000 }, crop: largestCrop(3000, 2000) },
    ]
    for (const change of wrong) expect(ficheErrors(fiche(change)), JSON.stringify(change)).not.toEqual([])
  })

  it('avertit au-dessus de 32 caractères, refuse au-dessus de 40', () => {
    const options = (length: number) => ['Pétra', 'Angkor', 'x'.repeat(length), 'Machu Picchu']
    expect(ficheWarnings(fiche({ options: options(32) }))).toEqual([])
    expect(ficheWarnings(fiche({ options: options(33) }))).toHaveLength(1)
    expect(ficheErrors(fiche({ options: options(40) }))).toEqual([])
    expect(ficheErrors(fiche({ options: options(41) }))).toHaveLength(1)
  })

  describe('auteur sous le titre (œuvres d’art)', () => {
    const art = { options: ['Les Glaneuses', 'La Nuit étoilée', 'Les Coquelicots', 'Machu Picchu'], authors: ['Millet', 'Van Gogh', 'Monet', 'Van Gogh'] }

    it('les quatre ou aucun : sinon la fiche est refusée', () => {
      expect(ficheErrors(fiche(art))).toEqual([])
      for (const authors of [['Millet', '', 'Monet', 'Van Gogh'], ['', '', '', 'Van Gogh'], ['Millet', 'Van Gogh', 'Monet'], ['', '', '', '']]) {
        expect(ficheErrors(fiche({ ...art, authors })).join(), JSON.stringify(authors)).toContain('les quatre ou aucun')
      }
    })

    it('titre plus court avec un auteur, auteur de 18 caractères au plus, pas de séparateur', () => {
      const withTitle = (length: number) => fiche({ ...art, options: ['x'.repeat(length), ...art.options.slice(1)] })
      expect(ficheErrors(withTitle(28))).toEqual([])
      expect(ficheErrors(withTitle(29))).toHaveLength(1)
      expect(ficheErrors(fiche({ ...art, authors: ['x'.repeat(19), 'Van Gogh', 'Monet', 'Van Gogh'] }))).toHaveLength(1)
      expect(ficheErrors(fiche({ options: ['Pétra – Jordanie', 'Angkor', 'Pompéi', 'Machu Picchu'] }))).toHaveLength(1)
    })

    it('le jeu reçoit « Titre – Auteur » ; changer un auteur annule l’approbation, une fiche sans auteur garde la sienne', () => {
      expect(publishedOptions(fiche(art))[0]).toBe('Les Glaneuses – Millet')
      expect(publishedOptions(fiche())).toEqual(fiche().options)
      const approved = approve(fiche(art))
      expect(isApproved(approved)).toBe(true)
      expect(isApproved({ ...approved, authors: ['Millet', 'Van Gogh', 'Renoir', 'Van Gogh'] })).toBe(false)
      expect(isApproved(approve(fiche()))).toBe(true)
    })
  })

  it('titre court : facultatif, conseillé si le titre officiel est long, sans effet sur l’approbation', () => {
    const long = fiche({ source: { ...fiche().source, title: 'T'.repeat(90) } })
    expect(ficheErrors(long)).toEqual([])
    expect(ficheWarnings(long)).toHaveLength(1)
    expect(ficheWarnings({ ...long, shortTitle: 'La Ronde de nuit' })).toEqual([])
    expect(isApproved({ ...approve(long), shortTitle: 'La Ronde de nuit' })).toBe(true)
  })

  it('titre court à vérifier : signalé, sans effet sur l’approbation', () => {
    const proposed = fiche({ shortTitle: 'Paon bleu', shortTitleToCheck: true })
    expect(ficheErrors(proposed)).toEqual([])
    expect(ficheWarnings(proposed)).toEqual([expect.stringContaining('à vérifier')])
    expect(isApproved({ ...approve(fiche()), shortTitle: 'Paon bleu', shortTitleToCheck: true })).toBe(true)
  })

  it('un changement après l’approbation l’annule', () => {
    const approved = approve(fiche())
    expect(isApproved(approved)).toBe(true)
    expect(isApproved({ ...approved, note: 'vu' })).toBe(true)
    for (const change of [{ focus: { x: 0.4, y: 0.5 } }, { zoom: 5 }, { text: 'Où est-ce ?' }, { crop: { ...approved.crop, x: 1 } }, { checks: { ...approved.checks, people: false } }]) expect(isApproved({ ...approved, ...change })).toBe(false)
  })

  it('refuse deux fois la même image', () => {
    expect(duplicateErrors([fiche(), fiche({ id: 'autre' })])).toHaveLength(1)
    expect(duplicateErrors([fiche(), fiche({ id: 'autre', decision: 'rejected' })])).toEqual([])
  })
})

it('une image fabriquée passe la lecture du jeu', () => {
  const { id, text, options, correctIndex, acceptedAnswers, difficulty, source, focus, zoom } = fiche()
  const credit = { title: source.title, shortTitle: 'Court', author: source.author, license: source.license, licenseUrl: source.licenseUrl, sourceName: source.sourceName, sourceUrl: source.pageUrl, modified: true }
  const file = (letter: string) => `https://example.org/${letter.repeat(16)}.webp`
  const image = { full: file('a'), detail: file('b'), focusX: focus.x, focusY: focus.y, detailArea: detailArea(focus, zoom), zoom, credit }
  expect(parseZoomQuestions([{ id, text, options, correctIndex, acceptedAnswers, difficulty, image }]).valid[0]?.image?.credit).toEqual(credit)
})
