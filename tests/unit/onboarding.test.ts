import { describe, expect, test } from 'vitest'

import { CONFIGURE_BEAT_DURATIONS_MS, isSheetOpenDuringBeat, nextConfigureBeat, ONBOARDING_VERSION, onboardingDecision } from '../../shared/onboarding'

const current = String(ONBOARDING_VERSION)

describe('Tutoriel, étape 3 : quatre temps', () => {
  test('s’enchaînent puis repartent du premier', () => {
    expect([0, 1, 2, 3].map(nextConfigureBeat)).toEqual([1, 2, 3, 0])
    expect(CONFIGURE_BEAT_DURATIONS_MS.reduce((total: number, duration) => total + duration, 0)).toBe(14_000)
  })

  test('la feuille est ouverte pendant les temps 2 et 3 seulement', () => {
    expect([0, 1, 2, 3].map(isSheetOpenDuringBeat)).toEqual([false, true, true, false])
  })
})

describe('Tutoriel : première ouverture', () => {
  test('téléphone vierge : tutoriel, rien d’écrit avant la fin (app fermée au milieu : il revient)', () => {
    expect(onboardingDecision(null, false)).toEqual({ shouldShow: true, versionToSave: null })
  })

  test('tutoriel terminé ou passé : plus de tutoriel, rien à écrire', () => {
    expect(onboardingDecision(current, false)).toEqual({ shouldShow: false, versionToSave: null })
    expect(onboardingDecision(current, true)).toEqual({ shouldShow: false, versionToSave: null })
  })

  test('version enregistrée plus ancienne : le tutoriel revient, même avec des données', () => {
    expect(onboardingDecision(String(ONBOARDING_VERSION - 1), true)).toEqual({ shouldShow: true, versionToSave: null })
  })

  test('version enregistrée plus récente (retour à une ancienne app) : pas de tutoriel', () => {
    expect(onboardingDecision(String(ONBOARDING_VERSION + 1), false).shouldShow).toBe(false)
  })

  test('utilisateur d’avant le tutoriel : pas de tutoriel, indicateur écrit une fois', () => {
    expect(onboardingDecision(null, true)).toEqual({ shouldShow: false, versionToSave: 1 })
  })

  test('valeur illisible : comme absente', () => {
    for (const raw of ['abc', '-1', '1.5']) {
      expect(onboardingDecision(raw, false).shouldShow).toBe(true)
      expect(onboardingDecision(raw, true).shouldShow).toBe(false)
    }
  })
})
