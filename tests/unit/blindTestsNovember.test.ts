import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'

import { isAcceptedLevel } from '../../shared/answerMatching'
import { matchFreeAnswer } from '../../shared/freeAnswers'
import { trackOptionParts } from '../../shared/trackOption'
import type { Question } from '../../shared/types'

// Blind tests de novembre 2026 (Charles Aznavour, jeux vidéo, génériques TV) : Réponse libre et propositions telles
// qu'elles seront importées (orthographe d'affichage, sans music.work ni decoyTracks, jamais importés).
function question(quizId: string, questionId: string): Question {
  const quiz = JSON.parse(readFileSync(join(__dirname, `../../content/quizzes/blind-test/${quizId}.json`), 'utf8')) as {
    questions: (Question & { music: Record<string, unknown>; decoyTracks?: unknown })[]
  }
  const { decoyTracks: _decoyTracks, music, ...rest } = quiz.questions.find((entry) => entry.id === questionId)!
  const { displayTitle, displayArtist, work: _work, ...track } = music as { displayTitle?: string; displayArtist?: string; work?: string; title: string; artist: string }
  return { ...rest, music: { ...track, source: 'deezer', id: '', title: displayTitle ?? track.title, artist: displayArtist ?? track.artist } }
}

const accepts = (q: Question, value: string) => isAcceptedLevel(matchFreeAnswer(q, { value }).main)

describe('Charles Aznavour : on demande le titre, jamais l’artiste', () => {
  test('le titre seul suffit, sans « Aznavour », avec ou sans tiret ni accent', () => {
    expect(accepts(question('charles-aznavour-mixte', 'caz-01'), 'Emmenez-moi')).toBe(true)
    expect(accepts(question('charles-aznavour-mixte', 'caz-01'), 'emmenez moi')).toBe(true)
    expect(accepts(question('charles-aznavour-mixte', 'caz-03'), 'For me formidable')).toBe(true)
    expect(accepts(question('charles-aznavour-mixte', 'caz-07'), 'Je me voyais déjà')).toBe(true)
    expect(accepts(question('charles-aznavour-mixte', 'caz-05'), 'La Mama')).toBe(true)
  })

  test('le nom de l’artiste ou un autre de ses titres est refusé', () => {
    expect(accepts(question('charles-aznavour-mixte', 'caz-01'), 'Charles Aznavour')).toBe(false)
    expect(accepts(question('charles-aznavour-mixte', 'caz-01'), 'La Bohème')).toBe(false)
  })

  test('titre suivi de l’artiste : pas accepté d’office, à trancher par l’hôte (Contrôle)', () => {
    expect(matchFreeAnswer(question('charles-aznavour-mixte', 'caz-01'), { value: 'Emmenez-moi Aznavour' }).main).toBe('close')
  })
})

describe('Jeux vidéo et génériques TV : on demande l’œuvre', () => {
  test('le nom du jeu, de l’émission ou de la série, et ses autres noms', () => {
    expect(accepts(question('jeux-video-mixte', 'jvm-09'), 'Halo')).toBe(true)
    expect(accepts(question('jeux-video-mixte', 'jvm-03'), 'Sonic')).toBe(true)
    expect(accepts(question('generiques-tv-mixte', 'gtv-02'), 'koh lanta')).toBe(true)
    expect(accepts(question('generiques-tv-mixte', 'gtv-04'), 'Qui veut gagner des millions')).toBe(true)
    expect(accepts(question('generiques-tv-mixte', 'gtv-06'), 'Wednesday')).toBe(true)
  })

  test('Koh-Lanta : aucune proposition n’affiche d’auteur (rien ne trahit la bonne)', () => {
    expect(question('generiques-tv-mixte', 'gtv-02').options.map((option) => trackOptionParts(option).artist)).toEqual([null, null, null, null])
  })

  test('les nouveaux énoncés sont de simples textes, sous la limite des règles (140 caractères)', () => {
    expect(question('jeux-video-mixte', 'jvm-01').text).toBe('De quel jeu vidéo ?')
    expect(question('generiques-tv-mixte', 'gtv-01').text).toBe('De quelle émission ou de quelle série ?')
  })
})
