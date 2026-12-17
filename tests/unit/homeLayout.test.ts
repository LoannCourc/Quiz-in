import { describe, expect, test } from 'vitest'

import { HOME_GAME_COUNT, HOME_ROWS_GAP, homeBlockGap, homeHintSize, homeTileDensity, homeTileHeightNeeded, showsTileHint, type HomeTileDensity } from '../../shared/homeLayout'

// Hauteur juste suffisante pour les cinq lignes à cette densité.
const gridFor = (density: HomeTileDensity, scale = 1) => HOME_GAME_COUNT * homeTileHeightNeeded(density, scale) + (HOME_GAME_COUNT - 1) * HOME_ROWS_GAP

describe('Accueil sans défilement (liens « À propos » et « Confidentialité » toujours visibles)', () => {
  test('la densité la plus confortable qui tient, sinon lignes minimales : jamais de défilement', () => {
    for (const density of ['normal', 'medium', 'tight', 'minimal'] as const) expect(homeTileDensity(gridFor(density), 1)).toBe(density)
    expect(homeTileDensity(gridFor('tight') - 1, 1)).toBe('minimal')
    // Zone trop basse (petit écran, police agrandie, ou clavier d'un autre écran) : minimale, pas null.
    expect(homeTileDensity(150, 1)).toBe('minimal')
    expect(homeTileDensity(40, 1.4)).toBe('minimal')
  })

  test('lignes minimales : le nom seul, plus basses que les serrées', () => {
    expect(showsTileHint('minimal')).toBe(false)
    expect(showsTileHint('tight')).toBe(true)
    expect(homeTileHeightNeeded('minimal', 1)).toBeLessThan(homeTileHeightNeeded('tight', 1))
  })

  test('police agrandie : il faut plus de place ; zone pas encore dessinée : mesure ignorée', () => {
    expect(homeTileHeightNeeded('tight', 1.4)).toBeGreaterThan(homeTileHeightNeeded('tight', 1))
    // Au-delà de 1,4 (plafond des libellés), plus rien ne change.
    expect(homeTileHeightNeeded('tight', 2)).toBe(homeTileHeightNeeded('tight', 1.4))
    expect(homeTileDensity(0, 1)).toBeNull()
    expect(homeTileDensity(Number.NaN, 1)).toBeNull()
  })

  test('phrases : même taille partout, réduite quand la plus longue ne tient pas sur une ligne', () => {
    expect(homeHintSize('normal', 31, 430, 1)).toBe(15)
    expect(homeHintSize('tight', 31, 320, 1)).toBeLessThan(13)
    expect(homeHintSize('tight', 31, 320, 1)).toBeGreaterThanOrEqual(11)
    expect(homeHintSize('tight', 31, 320, 1.4) * 1.4).toBeGreaterThanOrEqual(11)
  })

  test('marges par paliers', () => {
    expect([homeBlockGap(932), homeBlockGap(700), homeBlockGap(568)]).toEqual([20, 12, 8])
  })
})
