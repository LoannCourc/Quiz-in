import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'

import { isAcceptedLevel, matchAnswer } from '../../shared/answerMatching'
import { matchFreeAnswer } from '../../shared/freeAnswers'
import type { Question } from '../../shared/types'

// Blind tests à œuvres (Disney, films et séries) : la Réponse libre demande l'œuvre. La tolérance aux fautes ne
// doit jamais confondre un film et sa suite. Questions lues dans content/ telles qu'elles seront importées.
function question(quizId: string, questionId: string): Question {
  const quiz = JSON.parse(readFileSync(join(__dirname, `../../content/quizzes/blind-test/${quizId}.json`), 'utf8')) as {
    questions: (Question & { music: Record<string, unknown>; decoyTracks?: unknown })[]
  }
  const { decoyTracks: _decoyTracks, music, ...rest } = quiz.questions.find((entry) => entry.id === questionId)!
  const { displayTitle, displayArtist, work: _work, ...track } = music as { displayTitle?: string; displayArtist?: string; work?: string; title: string; artist: string }
  return { ...rest, music: { ...track, source: 'deezer', id: '', title: displayTitle ?? track.title, artist: displayArtist ?? track.artist } }
}

const accepts = (q: Question, value: string) => isAcceptedLevel(matchFreeAnswer(q, { value }).main)

describe('blind tests à œuvres : un film n’est pas sa suite', () => {
  test('dsm-10 : « Le Roi Lion 2 » accepté, « Le Roi Lion » refusé', () => {
    const q = question('disney-mixte', 'dsm-10')
    expect(accepts(q, 'Le Roi Lion 2')).toBe(true)
    expect(accepts(q, 'le roi lion 2')).toBe(true)
    expect(accepts(q, 'Le Roi Lion')).toBe(false)
    expect(accepts(q, 'The Lion King')).toBe(false)
  })

  test('dsn-01 : « La Reine des Neiges » accepté, « La Reine des Neiges 2 » refusé', () => {
    const q = question('disney-facile', 'dsn-01')
    expect(accepts(q, 'La Reine des Neiges')).toBe(true)
    expect(accepts(q, 'la reine des neige')).toBe(true)
    expect(accepts(q, 'Frozen')).toBe(true)
    expect(accepts(q, 'La Reine des Neiges 2')).toBe(false)
    expect(accepts(q, 'Frozen 2')).toBe(false)
  })

  test('fsm-09 : « Transformers, le film » et « Transformers » acceptés', () => {
    const q = question('films-series-mixte', 'fsm-09')
    expect(accepts(q, 'Transformers, le film')).toBe(true)
    expect(accepts(q, 'Transformers')).toBe(true)
    expect(accepts(q, 'Tranformers')).toBe(true)
  })

  test('le titre du morceau reste accepté', () => {
    expect(accepts(question('disney-facile', 'dsn-01'), 'Libérée, délivrée')).toBe(true)
  })
})

describe('tolérance aux fautes : les nombres doivent être identiques', () => {
  test('un nombre en plus, en moins ou différent n’est jamais une faute de frappe', () => {
    expect(matchAnswer('Apollo 13', ['Apollo 11'])).toBe('close')
    expect(matchAnswer('La Reine des Neiges 2', ['La Reine des Neiges'])).toBe('close')
    expect(matchAnswer('Le Roi Lion', ['Le Roi Lion 2'])).not.toBe('typo')
  })
  test('une vraie faute de frappe avec le même nombre reste acceptée', () => {
    expect(matchAnswer('Apolo 11', ['Apollo 11'])).toBe('typo')
    expect(matchAnswer('La Reine des Neige 2', ['La Reine des Neiges 2'])).toBe('typo')
  })
})
