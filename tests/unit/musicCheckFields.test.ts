import { describe, expect, test } from 'vitest'

import { keepAddedFields, withAddedFields, type FoundTrack } from '../../content/scripts/musicCheck'

const found: FoundTrack = {
  id: '3135556',
  title: 'One More Time',
  artist: 'Daft Punk',
  album: 'Discovery',
  durationS: 320,
  previewAvailable: true,
  link: 'https://www.deezer.com/track/3135556',
}

describe('music:lookup relancé : ISRC et adresse gardée conservés', () => {
  test('même morceau retenu : ISRC et previewUrl repris, juste après l’identifiant', () => {
    const previous = { ...found, isrc: 'GBDUW0000059', previewUrl: 'https://cdn.example.com/a.m4a' }
    const kept = keepAddedFields(found, previous)
    expect(kept).toEqual(previous)
    expect(Object.keys(kept ?? {}).slice(0, 3)).toEqual(['id', 'isrc', 'previewUrl'])
  })

  test('autre morceau retenu, ou rien avant : rien n’est repris', () => {
    expect(keepAddedFields(found, { ...found, id: '999', isrc: 'FRXXX0000001' })).toEqual(found)
    expect(keepAddedFields(found, undefined)).toEqual(found)
    expect(keepAddedFields(null, { ...found, isrc: 'GBDUW0000059' })).toBeNull()
  })

  test('ISRC ajouté par music:isrc : placé après l’identifiant, le reste inchangé', () => {
    const withIsrc = withAddedFields(found, { isrc: 'GBDUW0000059' })
    expect(Object.keys(withIsrc)).toEqual(['id', 'isrc', ...Object.keys(found).slice(1)])
  })
})
