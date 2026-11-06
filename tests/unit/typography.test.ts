import { describe, expect, test } from 'vitest'

import type { PublicQuestion, Reveal } from '../../shared/types'
import { nbspFr, withDisplayTypography, withNbspFr } from '../../shared/typography'

const NB = ' '

describe('Espaces insécables', () => {
  test('avant ? ! : ; » et après «', () => {
    expect(nbspFr('Quelle est la capitale ?')).toBe(`Quelle est la capitale${NB}?`)
    expect(nbspFr('Attention : danger !')).toBe(`Attention${NB}: danger${NB}!`)
    expect(nbspFr('Un ; deux')).toBe(`Un${NB}; deux`)
    expect(nbspFr('« Bonjour »')).toBe(`«${NB}Bonjour${NB}»`)
  })

  test('plusieurs espaces, ou une espace fine déjà là : une seule insécable', () => {
    expect(nbspFr('Quelle est la capitale   ?')).toBe(`Quelle est la capitale${NB}?`)
    expect(nbspFr('Vraiment ?')).toBe(`Vraiment${NB}?`)
    expect(nbspFr(`Déjà bon${NB}?`)).toBe(`Déjà bon${NB}?`)
  })

  test('rien à changer sans espace devant le signe', () => {
    for (const text of ['10:30', 'https://quizin-play.web.app', 'Sans ponctuation', 'Fin!', 'Hein?!', '']) expect(nbspFr(text)).toBe(text)
  })

  test('un retour à la ligne reste un retour à la ligne', () => {
    expect(nbspFr('Quoi\n?')).toBe('Quoi\n?')
  })
})

describe('Objet de textes', () => {
  test('chaînes, listes, objets et textes calculés ; nombres gardés', () => {
    const texts = withNbspFr({
      title: 'Prêt ?',
      list: ['Oui !', 'Non'],
      nested: { label: 'Code : 12' },
      count: (name: string) => `Salut ${name} !`,
      parts: (name: string) => [`${name} ?`],
      size: 3,
    })
    expect(texts.title).toBe(`Prêt${NB}?`)
    expect(texts.list).toEqual([`Oui${NB}!`, 'Non'])
    expect(texts.nested.label).toBe(`Code${NB}: 12`)
    expect(texts.count('Léa')).toBe(`Salut Léa${NB}!`)
    expect(texts.parts('Léa')).toEqual([`Léa${NB}?`])
    expect(texts.size).toBe(3)
  })
})

describe('Session affichée', () => {
  const question: PublicQuestion = {
    text: 'Quelle ville ?',
    options: ['Paris !', 'Lyon', 'Nice', 'Lille'],
    choices: ['Vrai ?'],
    difficulty: 1,
    timeLimit: 20,
  }
  const reveal: Reveal = {
    correctAnswer: 'Paris !',
    explanation: 'Évidemment : la capitale.',
    music: { title: 'Où ? ', artist: 'Moi !', source: 'deezer' },
    stats: {
      freeAnswers: [{ value: 'paris !', playerIds: [], verdict: 'correct' }],
      bluffChoices: [{ text: 'Vrai ?', kind: 'truth', authors: ['a'] }],
    },
  }

  test('énoncé, propositions, bonne réponse, explication : la bonne réponse se retrouve toujours dans les propositions', () => {
    const shown = withDisplayTypography({ currentQuestion: question, reveal })
    expect(shown.currentQuestion?.text).toBe(`Quelle ville${NB}?`)
    expect(shown.currentQuestion?.choices).toEqual([`Vrai${NB}?`])
    expect(shown.reveal?.explanation).toBe(`Évidemment${NB}: la capitale.`)
    expect(shown.reveal?.music?.artist).toBe(`Moi${NB}!`)
    expect(shown.reveal?.stats.freeAnswers?.[0].value).toBe(`paris${NB}!`)
    expect(shown.reveal?.stats.bluffChoices?.[0]).toEqual({ text: `Vrai${NB}?`, kind: 'truth', authors: ['a'] })
    expect(shown.currentQuestion?.options?.indexOf(shown.reveal?.correctAnswer ?? '')).toBe(0)
  })

  test('champs absents : ils restent absents, la session reçue n’est pas modifiée', () => {
    const bare: PublicQuestion = { text: 'Oui ?', difficulty: 1, timeLimit: 20 }
    const shown = withDisplayTypography({ currentQuestion: bare, reveal: undefined })
    expect(Object.keys(shown.currentQuestion ?? {}).sort()).toEqual(['difficulty', 'text', 'timeLimit'])
    expect(bare.text).toBe('Oui ?')
    const empty = { currentQuestion: undefined, reveal: undefined }
    expect(withDisplayTypography(empty)).toBe(empty)
  })

  test('même question reçue : même objet affiché, d’un état à l’autre', () => {
    const first = withDisplayTypography({ currentQuestion: question, reveal })
    const second = withDisplayTypography({ currentQuestion: question, reveal })
    expect(second.currentQuestion).toBe(first.currentQuestion)
    expect(second.reveal).toBe(first.reveal)
  })
})
