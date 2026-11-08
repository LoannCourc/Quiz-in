import type { ChoiceOptions, PublicQuestion, PublicSession, Reveal } from './types'

// Typographie française : espace insécable avant ? ! : ; » et après «, pour qu'aucun de ces signes ne commence une
// ligne. U+00A0 et pas l'espace fine U+202F : Bowlby One et Nunito n'ont pas toujours son dessin. Les retours à la
// ligne ne sont jamais touchés, ni un signe sans espace devant (10:30, https://…).
const NBSP = ' '
const BEFORE_PUNCTUATION = /[ \t  ]+(?=[?!:;»])/g
const AFTER_OPENING_QUOTE = /«[ \t  ]+/g

export function nbspFr(text: string): string {
  return text.replace(BEFORE_PUNCTUATION, NBSP).replace(AFTER_OPENING_QUOTE, `«${NBSP}`)
}

type AnyFunction = (...args: unknown[]) => unknown

// Tous les textes d'un objet de textes (strings.ts) : chaînes, listes, objets, et résultat des textes calculés (donc
// aussi ce qui y est inséré). Le type reste celui de l'objet reçu.
export function withNbspFr<T>(value: T): T
export function withNbspFr(value: unknown): unknown {
  if (typeof value === 'string') return nbspFr(value)
  if (typeof value === 'function') return (...args: unknown[]) => withNbspFr((value as AnyFunction)(...args))
  if (Array.isArray(value)) return value.map((item: unknown) => withNbspFr(item))
  if (typeof value === 'object' && value !== null) {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, withNbspFr(item)]))
  }
  return value
}

function nbspQuestion(question: PublicQuestion): PublicQuestion {
  return {
    ...question,
    text: nbspFr(question.text),
    ...(question.options && { options: question.options.map(nbspFr) as ChoiceOptions }),
    ...(question.choices && { choices: question.choices.map(nbspFr) }),
    ...(question.example !== undefined && { example: nbspFr(question.example) }),
  }
}

// La bonne réponse et les propositions passent par la même fonction : les comparer entre elles reste juste.
function nbspReveal(reveal: Reveal): Reveal {
  const { freeAnswers, bluffChoices } = reveal.stats
  return {
    ...reveal,
    correctAnswer: nbspFr(reveal.correctAnswer),
    ...(reveal.explanation !== undefined && { explanation: nbspFr(reveal.explanation) }),
    ...(reveal.music && { music: { ...reveal.music, title: nbspFr(reveal.music.title), artist: nbspFr(reveal.music.artist) } }),
    stats: {
      ...reveal.stats,
      ...(freeAnswers && { freeAnswers: freeAnswers.map((group) => ({ ...group, value: nbspFr(group.value) })) }),
      ...(bluffChoices && { bluffChoices: bluffChoices.map((choice) => ({ ...choice, text: nbspFr(choice.text) })) }),
    },
  }
}

// Même objet reçu, même objet rendu : la question et la révélation gardent leur identité d'un état à l'autre, comme
// dans la session lue (un écran qui en dépend n'est pas relancé quand un autre champ change).
function memoizedByObject<T extends object>(build: (value: T) => T): (value: T) => T {
  const cache = new WeakMap<T, T>()
  return (value) => {
    const known = cache.get(value)
    if (known) return known
    const built = build(value)
    cache.set(value, built)
    return built
  }
}

const memoQuestion = memoizedByObject(nbspQuestion)
const memoReveal = memoizedByObject(nbspReveal)

// Session telle qu'affichée, sur la TV et les téléphones : seulement pour l'écran, jamais réécrite dans la base.
export function withDisplayTypography<T extends Pick<PublicSession, 'currentQuestion' | 'reveal'>>(session: T): T {
  const { currentQuestion, reveal } = session
  if (!currentQuestion && !reveal) return session
  return {
    ...session,
    ...(currentQuestion && { currentQuestion: memoQuestion(currentQuestion) }),
    ...(reveal && { reveal: memoReveal(reveal) }),
  }
}
