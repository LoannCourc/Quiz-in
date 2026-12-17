import { describe, expect, test } from 'vitest'

import { blindTestSwitch, gameAccess, gameTileState, openGamesOf } from '../../shared/quizCatalog'

describe('Interrupteur du blind test : jamais « Bientôt » sans valeur confirmée', () => {
  test('valeur lue : ouverte seulement si elle vaut true', () => {
    expect(blindTestSwitch({ kind: 'ready', value: true }, null)).toBe(true)
    expect(blindTestSwitch({ kind: 'ready', value: false }, true)).toBe(false)
    expect(blindTestSwitch({ kind: 'ready', value: null }, true)).toBe(false)
  })

  test('relecture après une coupure, ou lecture impossible : le dernier état connu', () => {
    expect(blindTestSwitch({ kind: 'loading' }, true)).toBe(true)
    expect(blindTestSwitch({ kind: 'error' }, true)).toBe(true)
    expect(blindTestSwitch({ kind: 'loading' }, false)).toBe(false)
  })

  test('aucun état connu : en attente, pas coupé', () => {
    expect(blindTestSwitch({ kind: 'loading' }, null)).toBeNull()
    expect(blindTestSwitch({ kind: 'error' }, null)).toBeNull()
  })

  test('tuile : grisée sans « Bientôt » en attente, « Bientôt » seulement si confirmé coupé', () => {
    const tile = (blindTest: boolean | null) => gameTileState('blindTest', { blindTest, draw: true })
    expect(tile(null)).toBe('pending')
    expect(tile(false)).toBe('soon')
    expect(tile(true)).toBe('open')
    expect(gameTileState('quiz', { blindTest: null, draw: null })).toBe('open')
    expect(gameTileState('draw', { blindTest: true, draw: false })).toBe('soon')
  })

  test('Blur : même lecture ; ouvert, fermé, illisible, hors ligne', () => {
    const read = (value: unknown) => ({ kind: 'ready' as const, value })
    const state = (zoom: boolean | null) => [gameTileState('zoom', { blindTest: true, draw: true, zoom }), gameAccess('zoom', { blindTest: true, draw: true, zoom })]
    expect(state(blindTestSwitch(read(true), null))).toEqual(['open', 'open'])
    for (const value of [false, null, 'true', 1]) expect(state(blindTestSwitch(read(value), true))).toEqual(['soon', 'closed'])
    // Illisible ou hors ligne, jamais lu : grisé sans étiquette ; déjà lu : dernier état connu.
    for (const kind of ['loading', 'error'] as const) {
      expect(state(blindTestSwitch({ kind }, null))).toEqual(['pending', 'loading'])
      expect(state(blindTestSwitch({ kind }, true))).toEqual(['open', 'open'])
      expect(state(blindTestSwitch({ kind }, false))).toEqual(['soon', 'closed'])
    }
  })

  test('jeux ouverts (badge Touche-à-tout) : Blur seulement si son interrupteur vaut true', () => {
    const open = (zoom: unknown) => openGamesOf({ blindTest: null, draw: null, zoom })
    expect(open(true)).toEqual(['quiz', 'bluff', 'draw', 'zoom'])
    for (const value of [false, null, 'true', 1]) expect(open(value)).toEqual(['quiz', 'bluff', 'draw'])
    expect(openGamesOf({ blindTest: true, draw: false, zoom: true })).toEqual(['quiz', 'bluff', 'blindTest', 'zoom'])
  })

  test('catalogue : en attente, il patiente au lieu de renvoyer à l’accueil', () => {
    expect(gameAccess('blindTest', { blindTest: null, draw: true })).toBe('loading')
  })
})
