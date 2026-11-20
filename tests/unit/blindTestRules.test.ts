import { describe, expect, test } from 'vitest'

import {
  artistRepeatLimit,
  decoyTrackArtistError,
  singleArtistErrors,
  trackOptionErrors,
  WORK_PROMPTS,
} from '../../content/scripts/blindTestRules'

describe('Blind test d’un seul artiste', () => {
  test('Charles Aznavour : l’artiste peut revenir dans toutes les propositions', () => {
    expect(artistRepeatLimit('charles-aznavour-mixte')).toBe(Number.POSITIVE_INFINITY)
  })

  test('les autres blind tests gardent un artiste par proposition (2 pour les génériques de dessins animés)', () => {
    expect(artistRepeatLimit('films-series-mixte')).toBe(1)
    expect(artistRepeatLimit('generiques-dessins-animes-facile')).toBe(2)
  })

  test('chaque proposition doit être de cet artiste', () => {
    const options = ['Emmenez-moi – Charles Aznavour', 'Hier encore – charles aznavour', 'La Bohème – Dalida']
    expect(singleArtistErrors('charles-aznavour-mixte', options)).toEqual([
      "charles-aznavour-mixte : « La Bohème – Dalida » n'est pas de Charles Aznavour (blind test d'un seul artiste)",
    ])
  })

  test('un blind test ordinaire n’est pas concerné', () => {
    expect(singleArtistErrors('films-series-mixte', ['Interstellar – Hans Zimmer'])).toEqual([])
  })
})

describe('Énoncés des blind tests à œuvres', () => {
  test('jeux vidéo et génériques TV acceptés, à côté des Disney et des films', () => {
    expect(WORK_PROMPTS).toEqual([
      'De quel Disney ?',
      'De quel film ou de quelle série ?',
      'De quel jeu vidéo ?',
      'De quelle émission ou de quelle série ?',
    ])
  })
})

describe('Propositions sans auteur', () => {
  const work = { work: 'Koh-Lanta' }

  test('blind test à œuvres : l’œuvre seule est permise (auteur inconnu)', () => {
    expect(trackOptionErrors({ options: ['Koh-Lanta', 'Intervilles – Topa'], music: work }, true)).toEqual([])
  })

  test('blind test ordinaire : « Titre – Artiste » reste obligatoire', () => {
    expect(trackOptionErrors({ options: ['Emmenez-moi'] }, true)).toEqual(['« Emmenez-moi » : proposition « Titre – Artiste » attendue'])
  })

  test('quiz classique : le séparateur reste interdit', () => {
    expect(trackOptionErrors({ options: ['Paris – France'] }, false)).toEqual(['« Paris – France » : le séparateur « – » est réservé aux blind tests'])
  })

  test('vrai morceau d’une mauvaise proposition : même artiste si elle en affiche un, rien à comparer sinon', () => {
    expect(decoyTrackArtistError('Intervilles – Topa', 'Intervilles 2025 Générique – Topa')).toBeNull()
    expect(decoyTrackArtistError('Intervilles – Topa', 'Intervilles 2025 Générique – Autre')).toBe(
      "decoyTracks : « Intervilles 2025 Générique – Autre » n'est pas de Topa",
    )
    expect(decoyTrackArtistError('Intervilles', 'Intervilles 2025 Générique – Topa')).toBeNull()
  })
})
