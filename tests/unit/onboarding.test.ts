import { describe, expect, test } from 'vitest'

import { ONBOARDING_VERSION, onboardingDecision } from '../../shared/onboarding'

const current = String(ONBOARDING_VERSION)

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
