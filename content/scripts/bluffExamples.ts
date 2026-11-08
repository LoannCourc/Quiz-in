// Exemples de fausse réponse du Bluff (affichés par la TV pendant l'écriture) : recopiés depuis la source non
// publique content/sources/exemples-bluff.json ({ id du quiz: { id de la question: exemple } }) dans le champ
// example des questions de content/quizzes/bluff/. Usage (depuis content/) :
//   npm run bluff:examples             rapport seul, aucun fichier modifié
//   npm run bluff:examples -- --apply  recopie les exemples sans problème, puis rapport
// Rapport : quiz ou question inconnus, questions sans exemple, exemples trop longs, égaux à la vraie réponse ou à
// un leurre, entre guillemets ou avec un mot interdit (mêmes contrôles que le build, exampleErrors).
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { BLUFF_MAX_LENGTH } from '../../shared/constants'
import { exampleErrors } from './bluffContent'
import { contentDir } from './musicCheck'
import { gameTypeDir } from './quizFiles.mjs'

interface BluffQuestionSource {
  id: string
  answer: string
  acceptedAnswers: string[]
  decoys: string[]
  example?: string
  [key: string]: unknown
}

interface BluffQuizSource {
  id: string
  questions: BluffQuestionSource[]
  [key: string]: unknown
}

type ExampleSource = Record<string, Record<string, string>>

const SOURCE_FILE = join(contentDir, 'sources', 'exemples-bluff.json')

// Question avec son exemple, rangé juste après les leurres (ordre des champs gardé pour le reste).
function withExample(question: BluffQuestionSource, example: string): BluffQuestionSource {
  const entries = Object.entries(question).filter(([key]) => key !== 'example')
  const at = entries.findIndex(([key]) => key === 'decoys') + 1
  entries.splice(at, 0, ['example', example])
  return Object.fromEntries(entries) as BluffQuestionSource
}

// Même mise en forme que les fichiers existants : deux espaces, fins de ligne du fichier, retour final.
function serialize(quiz: BluffQuizSource, original: string): string {
  const eol = original.includes('\r\n') ? '\r\n' : '\n'
  return JSON.stringify(quiz, null, 2).replace(/\n/g, eol) + (original.endsWith('\n') ? eol : '')
}

function main(): void {
  const apply = process.argv.includes('--apply')
  if (!existsSync(SOURCE_FILE)) throw new Error(`source introuvable : ${SOURCE_FILE}`)
  const source = JSON.parse(readFileSync(SOURCE_FILE, 'utf8')) as ExampleSource
  const problems: string[] = []
  const missing: string[] = []
  let copied = 0
  let unchanged = 0

  const bluffDir = gameTypeDir('bluff')
  const quizIds = readdirSync(bluffDir)
    .filter((name) => name.endsWith('.json'))
    .map((name) => name.slice(0, -'.json'.length))
  for (const quizId of Object.keys(source)) {
    if (!quizIds.includes(quizId)) problems.push(`${quizId} : quiz de Bluff inconnu (${Object.keys(source[quizId]).length} exemples ignorés)`)
  }
  for (const quizId of quizIds) {
    const examples = source[quizId] ?? {}
    const path = join(bluffDir, `${quizId}.json`)
    const original = readFileSync(path, 'utf8')
    const quiz = JSON.parse(original) as BluffQuizSource
    const known = new Set(quiz.questions.map((question) => question.id))
    for (const questionId of Object.keys(examples)) {
      if (!known.has(questionId)) problems.push(`${quizId}/${questionId} : question inconnue`)
    }
    quiz.questions = quiz.questions.map((question) => {
      const example = examples[question.id]
      if (example === undefined) {
        missing.push(`${quizId}/${question.id}`)
        return question
      }
      const errors = [
        ...(example.trim() === '' || example.length > BLUFF_MAX_LENGTH ? [`exemple vide ou trop long (${example.length} > ${BLUFF_MAX_LENGTH} caractères)`] : []),
        ...exampleErrors(example, [question.answer, ...question.acceptedAnswers], question.decoys),
      ]
      if (errors.length > 0) {
        problems.push(...errors.map((error) => `${quizId}/${question.id} : ${error}`))
        return question
      }
      if (question.example === example) {
        unchanged += 1
        return question
      }
      copied += 1
      return withExample(question, example)
    })
    const updated = serialize(quiz, original)
    if (apply && updated !== original) writeFileSync(path, updated)
  }

  console.log(`${apply ? 'Recopiés' : 'À recopier'} : ${copied} · déjà à jour : ${unchanged}`)
  console.log(`Questions sans exemple (rien ne s'affiche) : ${missing.length}${missing.length > 0 ? `\n  ${missing.join('\n  ')}` : ''}`)
  console.log(`Problèmes (exemples non recopiés) : ${problems.length}${problems.length > 0 ? `\n  ${problems.join('\n  ')}` : ''}`)
  if (!apply) console.log('Rapport seul : relancer avec -- --apply pour écrire les fichiers.')
  if (problems.length > 0) process.exitCode = 1
}

main()
