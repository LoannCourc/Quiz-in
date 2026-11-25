import { describe, expect, test } from 'vitest'

import { readCastDebug } from '../../shared/cast'
import { blockingWithin, cpuOf, debugAlertMs, debugChangeNumber, debugLeavesEnd, debugStartsNewStep, decodingWithin, debugEnabledFromUrl, debugPhase, debugPhaseKey, debugWrittenAt, keepDebugEntries, type DebugEntry } from '../../shared/tvDebug'

const ended = { status: 'ended', currentIndex: 9, phaseStartedAt: 1_000 } as const
const choosing = { ...ended, nextGameAt: 5_000 }
const lobby = { status: 'lobby', currentIndex: 0, phaseStartedAt: 9_000 } as const

describe('Compteur de ressources de la TV (?debug=1)', () => {
  test('jamais allumé tout seul', () => {
    expect(debugEnabledFromUrl('?code=ABCD&debug=1')).toBe(true)
    expect(debugEnabledFromUrl('?code=ABCD')).toBe(false)
    expect(debugEnabledFromUrl('?debug=0')).toBe(false)
  })

  test('message Cast', () => {
    expect(readCastDebug({ debug: true })).toBe(true)
    expect(readCastDebug({ debug: false })).toBe(false)
    expect(readCastDebug({ debug: 'oui' })).toBeNull()
    expect(readCastDebug({ code: 'ABCD' })).toBeNull()
  })

  test('le clic sur « Changer de jeu » est une transition, datée par nextGameAt', () => {
    expect(debugPhaseKey(choosing)).not.toBe(debugPhaseKey(ended))
    expect(debugPhase(choosing)).toBe('choosing')
    expect(debugWrittenAt(ended, choosing)).toBe(5_000)
  })

  test('retour au salon daté par la nouvelle phase ; choix annulé : heure inconnue', () => {
    expect(debugWrittenAt(choosing, lobby)).toBe(9_000)
    expect(debugWrittenAt(choosing, ended)).toBeNull()
  })

  test('le clic et le retour au salon portent le même numéro de changement', () => {
    expect(debugChangeNumber('ended', 'choosing', 4)).toBe(5)
    expect(debugChangeNumber('choosing', 'lobby', 4)).toBe(5)
    expect(debugChangeNumber('ended', 'lobby', 4)).toBe(5)
    expect(debugChangeNumber('choosing', 'ended', 4)).toBeNull()
    expect(debugChangeNumber('lobby', 'starting', 4)).toBeNull()
  })

  test('blocage du fil principal : seule la part de la transition compte', () => {
    const spans = [{ from: 0, to: 100 }, { from: 400, to: 1_000 }]
    expect(blockingWithin(spans, 50, 500)).toEqual({ totalMs: 150, maxMs: 100 })
    expect(blockingWithin(spans, 500, 2_000)).toEqual({ totalMs: 500, maxMs: 500 })
    expect(blockingWithin([], 0, 1_000)).toEqual({ totalMs: 0, maxMs: 0 })
  })

  test('étape jamais reçue : le changement de jeu est quand même compté', () => {
    expect(debugChangeNumber('choosing', 'question', 4)).toBe(5)
    expect(debugLeavesEnd('choosing', 'question')).toBe(true)
    expect(debugLeavesEnd('ended', 'choosing')).toBe(false)
    expect(debugLeavesEnd('choosing', 'ended')).toBe(false)
  })

  // Rejoue des états reçus d'affilée, comme le moniteur : étapes trouvées.
  type View = Parameters<typeof debugPhase>[0]
  const steps = (states: View[]) => {
    const found: { before: View; after: View }[] = []
    states.slice(1).forEach((next, index) => {
      const current = found.at(-1)
      if (current && !debugStartsNewStep(current.before, current.after, next)) current.after = next
      else found.push({ before: states[index], after: next })
    })
    return found.map(({ before, after }) => `${debugPhase(before)}>${debugPhase(after)}`)
  }

  test('rafale choosing > lobby > starting > question : trois étapes', () => {
    expect(
      steps([
        choosing,
        { ...choosing, status: 'lobby' },
        { ...choosing, status: 'lobby', phaseStartedAt: 9_000 },
        { ...lobby, currentIndex: 9 },
        lobby,
        { ...lobby, status: 'starting' },
        { ...lobby, status: 'starting', phaseStartedAt: 12_000 },
        { ...lobby, status: 'question', phaseStartedAt: 12_000 },
        { ...lobby, status: 'question', phaseStartedAt: 15_000 },
      ]),
    ).toEqual(['choosing>lobby', 'lobby>starting', 'starting>question'])
  })

  test('rafale question > reveal > scores, et champs d’une même étape jamais séparés', () => {
    const question: View = { status: 'question', currentIndex: 1, phaseStartedAt: 1_000 }
    const reveal: View = { ...question, status: 'reveal', phaseStartedAt: 2_000 }
    const scores: View = { ...question, status: 'scores', phaseStartedAt: 3_000 }
    expect(steps([question, { ...reveal, phaseStartedAt: 1_000 }, reveal, { ...scores, phaseStartedAt: 2_000 }, scores])).toEqual(['question>reveal', 'reveal>scores'])
    expect(steps([question, { ...question, phaseStartedAt: 2_000 }, reveal])).toEqual(['question>reveal'])
  })

  test('clic puis retour au salon en rafale, et nextGameAt effacé avant l’état', () => {
    expect(steps([ended, choosing, { ...choosing, status: 'lobby' }, lobby])).toEqual(['ended>choosing', 'choosing>lobby'])
    expect(steps([choosing, ended, { ...ended, status: 'lobby' }, lobby])).toEqual(['choosing>lobby'])
  })

  test('CPU : passage le plus court et le plus long', () => {
    expect(cpuOf([5.04, 4.96, 12])).toEqual({ minMs: 5, maxMs: 12 })
    expect(cpuOf(null)).toBeNull()
  })

  test('décodages en même temps', () => {
    const spans = [{ from: 0, to: 100 }, { from: 50, to: Infinity }, { from: 200, to: 250 }]
    expect(decodingWithin(spans, 10, 150)).toEqual({ now: 1, max: 2 })
    expect(decodingWithin([], 0, 100)).toEqual({ now: 0, max: 0 })
  })

  test('alerte : un blocage d’une seconde, où qu’il soit', () => {
    const none = { totalMs: 3_000, maxMs: 900 }
    const long = { totalMs: 1_200, maxMs: 1_200 }
    expect(debugAlertMs({ blockedBetween: none, blockedBefore: none, blockedAfter: none })).toBeNull()
    expect(debugAlertMs({ blockedBetween: long, blockedBefore: none, blockedAfter: none })).toBe(1_200)
  })

  test('lignes gardées : changements 1, 5, 10 et 15, et les dernières', () => {
    const entries = Array.from({ length: 16 }, (_, index) => ({ id: index + 1, change: index + 1 }) as DebugEntry)
    const { pinned, recent } = keepDebugEntries(entries, 3)
    expect(pinned.map((entry) => entry.change)).toEqual([1, 5, 10, 15])
    expect(recent.map((entry) => entry.id)).toEqual([14, 15, 16])
  })
})
