// Boucle fixe de la ligne « CPU » du compteur ?debug=1 : toujours le même calcul, sans mémoire ni affichage.
const ITERATIONS = 1_000_000
const PASSES = 3
// Boucle courte du Worker, répétée pendant les blocages du fil principal.
const SHORT_ITERATIONS = 200_000

// Résultat gardé : sinon le navigateur peut supprimer la boucle.
let sink = 1

function timeLoop(iterations: number): number {
  const startedAt = performance.now()
  let value = sink | 1
  for (let index = 0; index < iterations; index++) {
    value ^= value << 13
    value ^= value >>> 17
    value ^= value << 5
  }
  sink = value
  return performance.now() - startedAt
}

export function timeShortLoop(): number {
  return timeLoop(SHORT_ITERATIONS)
}

// Durée de chaque passage (ms) : le plus court donne la vitesse, le plus long les interruptions.
export function timeCpuLoop(): number[] {
  return Array.from({ length: PASSES }, () => timeLoop(ITERATIONS))
}
