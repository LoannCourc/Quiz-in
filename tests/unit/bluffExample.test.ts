import { describe, expect, test } from 'vitest'

import { bluffQuestionErrors, exampleErrors, toBluffQuestion } from '../../content/scripts/bluffContent'
import { bluffChecksUpdate, buildVoteChoices, checkBluff } from '../../shared/bluff'
import { toPublicQuestion, type SessionUpdate } from '../../shared/hostEngine'
import { parseBluffQuestion } from '../../shared/quizValidation'
import { withDisplayTypography } from '../../shared/typography'
import type { BluffEntry, PublicSession, Session } from '../../shared/types'
import { makeBluffQuestion, makeSession, player } from './engineFixtures'

const NB = ' '
const EXAMPLE = 'Le Grand Jeu des Rentiers, vendu en kit.'
const QUESTION = makeBluffQuestion(0, { example: EXAMPLE })

function apply(session: Session, update: SessionUpdate | null): Session {
  const next = structuredClone(session) as unknown as Record<string, unknown>
  for (const [path, value] of Object.entries(update ?? {})) {
    const keys = path.split('/')
    let node = next
    for (const key of keys.slice(0, -1)) {
      if (typeof node[key] !== 'object' || node[key] === null) node[key] = {}
      node = node[key] as Record<string, unknown>
    }
    const last = keys[keys.length - 1]
    if (value === null) delete node[last]
    else node[last] = structuredClone(value)
  }
  return next as unknown as Session
}

// Écriture : une proposition par joueur, puis vérification par l'hôte.
function checked(texts: Record<string, string>): Session {
  const bluffs: Record<string, BluffEntry> = {}
  Object.entries(texts).forEach(([id, text], order) => {
    bluffs[id] = { text, submittedAt: 1_000 + order }
  })
  const session = makeSession({
    status: 'question',
    settings: { answerMode: 'bluff', speedBonus: true, control: false, teams: false },
    phaseStartedAt: 0,
    phaseEndsAt: 60_000,
    players: Object.fromEntries(Object.keys(texts).map((id) => [id, player(id)])),
    bluffs: { 0: bluffs },
  })
  return apply(session, bluffChecksUpdate(session, QUESTION))
}

describe('Bluff : exemple de fausse réponse (TV)', () => {
  test('publié par l’hôte avec la question, seulement s’il existe', () => {
    expect(toPublicQuestion(QUESTION, 'bluff').example).toBe(EXAMPLE)
    expect('example' in toPublicQuestion(makeBluffQuestion(0), 'bluff')).toBe(false)
  })

  test('proposition identique à l’exemple (sans casse, accents ni ponctuation) : refusée', () => {
    expect(checkBluff('le grand jeu des rentiers vendu en kit', QUESTION)).toBe('example')
    expect(checkBluff('  LE GRAND JEU DES RENTIERS, VENDU EN KIT !', QUESTION)).toBe('example')
    expect(checkBluff('Le Grand Jeu des Rentiers', QUESTION)).toBe('ok')
    // La vraie réponse reste refusée comme telle, même avec un exemple.
    expect(checkBluff("The Landlord's Game", QUESTION)).toBe('truth')
  })

  test('jamais parmi les choix du vote, même si un joueur l’a proposé', () => {
    const session = checked({ p0: EXAMPLE, p1: 'Capitale Royale', p2: 'Rente Express' })
    expect(session.bluffChecks?.[0]?.p0?.verdict).toBe('example')
    const { choices } = buildVoteChoices(QUESTION, session)
    expect(choices.map((choice) => choice.text)).not.toContain(EXAMPLE)
    expect(choices.some((choice) => choice.text === QUESTION.answer && choice.kind === 'truth')).toBe(true)
  })

  test('lu depuis la base : gardé s’il est valide, ignoré sinon (question toujours jouable)', () => {
    const { acceptedAnswers: _accepted, ...stored } = QUESTION
    expect(parseBluffQuestion(stored)?.example).toBe(EXAMPLE)
    const tooLong = parseBluffQuestion({ ...stored, example: 'x'.repeat(101) })
    expect(tooLong).not.toBeNull()
    expect(tooLong?.example).toBeUndefined()
    expect(parseBluffQuestion({ ...stored, example: 12 })?.example).toBeUndefined()
  })

  test('affiché avec les espaces insécables, sans toucher la session lue', () => {
    const session = { currentQuestion: { text: 'Quoi ?', difficulty: 1, timeLimit: 75, example: 'Une phrase : vraie ?' }, reveal: undefined } as Pick<
      PublicSession,
      'currentQuestion' | 'reveal'
    >
    expect(withDisplayTypography(session).currentQuestion?.example).toBe(`Une phrase${NB}: vraie${NB}?`)
    expect(session.currentQuestion?.example).toBe('Une phrase : vraie ?')
  })
})

describe('Bluff : exemple dans le contenu (build)', () => {
  test('exemple valide : aucune erreur, gardé à l’import', () => {
    expect(bluffQuestionErrors(QUESTION)).toEqual([])
    expect(toBluffQuestion(QUESTION).example).toBe(EXAMPLE)
  })

  test('trop long, vraie réponse, leurre, guillemets ou mot interdit : refusés', () => {
    expect(bluffQuestionErrors(makeBluffQuestion(0, { example: 'x'.repeat(101) }))).toContain('example vide ou > 100 caractères')
    const truths = ["The Landlord's Game"]
    expect(exampleErrors('landlords gaem', truths, [])).toEqual(["l'exemple « landlords gaem » vaut la vraie réponse"])
    expect(exampleErrors('capital express !', truths, ['Capital Express'])).toEqual(["l'exemple « capital express ! » est aussi un leurre"])
    expect(exampleErrors('« Rente Express »', truths, [])).toEqual(["l'exemple « « Rente Express » » est entre guillemets : la TV les ajoute"])
    expect(exampleErrors('Merde alors', truths, [])).toEqual(["l'exemple « Merde alors » contient un mot interdit"])
    // Guillemets à l'intérieur de la phrase : permis.
    expect(exampleErrors('« Morning Toast », un toast du matin.', truths, [])).toEqual([])
  })
})
