// Illustrations : écrit src/components/ui/iconAssets.ts, la table ensemble → id → require('…png') des fichiers
// de assets/icons/<ensemble>/<id>.png. Metro n'accepte que des require écrits en toutes lettres : un fichier
// absent n'est jamais référencé (IllustratedIcon garde alors le dessin actuel). Les variantes @2x et @3x ne
// sont pas listées : Metro choisit lui-même la densité de l'écran à partir du fichier de base.
// Usage (dans app/) : node scripts/iconAssets.mjs
import { existsSync, readdirSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'

const ICONS = join(import.meta.dirname, '..', 'assets', 'icons')
const OUT = join(import.meta.dirname, '..', 'src', 'components', 'ui', 'iconAssets.ts')

// Ensembles connus : toujours présents dans la table (vides si le dossier manque), pour que le typage des
// écrans ne dépende pas des fichiers livrés.
const SETS = ['jeux', 'themes', 'blind-test', 'genres', 'gribouille', 'blur', 'reseaux']

// Identifiant utilisable tel quel dans le code et comme nom de fichier.
const ID_PATTERN = /^[A-Za-z][A-Za-z0-9-]*$/

function idsOf(set) {
  const folder = join(ICONS, set)
  if (!existsSync(folder)) return []
  return readdirSync(folder)
    .filter((file) => file.endsWith('.png') && !/@\dx\.png$/.test(file))
    .map((file) => basename(file, '.png'))
    .filter((id) => {
      if (ID_PATTERN.test(id)) return true
      console.warn(`ignoré : ${set}/${id}.png (nom de fichier inattendu)`)
      return false
    })
    .sort()
}

for (const folder of readdirSync(ICONS)) {
  if (!SETS.includes(folder)) console.warn(`ignoré : dossier ${folder}/ (ensemble inconnu)`)
}

const tables = SETS.map((set) => [set, idsOf(set)])

function setBlock([set, ids]) {
  const entries = ids.map((id) => `    ${JSON.stringify(id)}: require('../../../assets/icons/${set}/${id}.png'),`)
  return [`  ${JSON.stringify(set)}: {`, ...entries, '  },'].join('\n')
}

const lines = [
  '// Généré par scripts/iconAssets.mjs depuis assets/icons/ : ne pas modifier à la main.',
  "import type { ImageSourcePropType } from 'react-native';",
  '',
  `export type IconSet = ${SETS.map((set) => `'${set}'`).join(' | ')};`,
  '',
  'export const ICON_ASSETS: Readonly<Record<IconSet, Readonly<Record<string, ImageSourcePropType>>>> = {',
  ...tables.map(setBlock),
  '};',
  '',
]
writeFileSync(OUT, lines.join('\n'))
console.log(`${tables.map(([set, ids]) => `${set} ${ids.length}`).join(', ')} → ${OUT}`)
