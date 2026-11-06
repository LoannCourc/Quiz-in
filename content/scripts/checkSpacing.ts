// Contrôle en lecture seule : textes affichés des fichiers d'import (content/import/, produits par npm run build) qui ont
// une espace normale devant ? ! : ; » ou après «. L'affichage les corrige déjà (nbspFr) ; ce script dit seulement ce
// qu'il y aurait à corriger à la source. Rien n'est écrit.
//   npm run check:spacing            résumé
//   npm run check:spacing -- --list  chaque texte, avec son identifiant
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { nbspFr } from '../../shared/typography'
import { contentDir } from './musicCheck'

type Fields = Record<string, unknown>

const readImport = (name: string): Record<string, unknown> => JSON.parse(readFileSync(join(contentDir, 'import', name), 'utf8')) as Record<string, unknown>

// Listes de questions ou objets indexés : la base accepte les deux formes.
function questionsOf(value: unknown): Fields[] {
  if (Array.isArray(value)) return value as Fields[]
  return typeof value === 'object' && value !== null ? (Object.values(value) as Fields[]) : []
}

function stringsOf(value: unknown): string[] {
  if (typeof value === 'string') return [value]
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
}

// Champs affichés aux joueurs et à l'hôte (pas les réponses acceptées, jamais affichées telles quelles par la TV).
function questionTexts(question: Fields): [string, string[]][] {
  const music = (question.music ?? {}) as Fields
  return [
    ['énoncé', stringsOf(question.text)],
    ['proposition', stringsOf(question.options)],
    ['explication', stringsOf(question.explanation)],
    ['titre', stringsOf(music.displayTitle ?? music.title)],
    ['artiste', stringsOf(music.displayArtist ?? music.artist)],
  ]
}

const list = process.argv.includes('--list')
const counts = new Map<string, number>()
let total = 0

function report(id: string, field: string, texts: string[]): void {
  for (const text of texts) {
    total++
    if (nbspFr(text) === text) continue
    counts.set(field, (counts.get(field) ?? 0) + 1)
    if (list) console.log(`${id} · ${field} · ${text}`)
  }
}

for (const [quizId, value] of Object.entries(readImport('quizzes.json'))) {
  const quiz = value as Fields
  report(quizId, 'titre du quiz', stringsOf(quiz.title))
  report(quizId, 'description', stringsOf(quiz.description))
}

const questionsWithPlainSpace = new Set<string>()
for (const [quizId, value] of Object.entries(readImport('questions.json'))) {
  for (const question of questionsOf(value)) {
    const id = `${quizId}/${String(question.id)}`
    for (const [field, texts] of questionTexts(question)) {
      if (texts.some((text) => nbspFr(text) !== text)) questionsWithPlainSpace.add(id)
      report(id, field, texts)
    }
  }
}

const found = [...counts.values()].reduce((sum, count) => sum + count, 0)
console.log(`${found} textes sur ${total} ont une espace à corriger, dans ${questionsWithPlainSpace.size} questions.`)
for (const [field, count] of counts) console.log(`  ${field} : ${count}`)
if (!list && found > 0) console.log('Détail : npm run check:spacing -- --list')
