import { onValue, type DataSnapshot, type Query, type Unsubscribe } from 'firebase/database'

// Abonnements Firebase de la TV, comptés par nœud (compteur ?debug=1) : deux additions par abonnement, rien
// d'autre. Un refus des règles met fin à l'abonnement : il n'est plus compté.
const active = new Map<string, number>()

export function watchValue(query: Query, onSnapshot: (snapshot: DataSnapshot) => void, onError?: (error: Error) => void): Unsubscribe {
  const path = query.toString()
  let isCounted = true
  active.set(path, (active.get(path) ?? 0) + 1)
  const release = () => {
    if (!isCounted) return
    isCounted = false
    const left = (active.get(path) ?? 1) - 1
    if (left > 0) active.set(path, left)
    else active.delete(path)
  }
  const unsubscribe = onValue(query, onSnapshot, (error) => {
    release()
    onError?.(error)
  })
  return () => {
    release()
    unsubscribe()
  }
}

export function subscriptionCounts(): { total: number; duplicates: number } {
  const total = [...active.values()].reduce((sum, count) => sum + count, 0)
  return { total, duplicates: total - active.size }
}
