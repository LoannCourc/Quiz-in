// Boucle fixe de la ligne « CPU » du compteur ?debug=1 : toujours le même calcul, sans mémoire ni affichage.
const ITERATIONS = 1_000_000
const PASSES = 3

// Résultat gardé : sinon le navigateur peut supprimer la boucle.
let sink = 1

// Durée de chaque passage (ms) : le plus court donne la vitesse, le plus long les interruptions.
export function timeCpuLoop(): number[] {
  return Array.from({ length: PASSES }, () => {
    const startedAt = performance.now()
    let value = sink | 1
    for (let index = 0; index < ITERATIONS; index++) {
      value ^= value << 13
      value ^= value >>> 17
      value ^= value << 5
    }
    sink = value
    return performance.now() - startedAt
  })
}
