import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

// Même alias que dans app/ et receiver/ : certains tests lisent un petit fichier de l'appli ou de la TV.
export default defineConfig({
  resolve: { alias: { '@shared': fileURLToPath(new URL('../../shared', import.meta.url)) } },
  // Certains tests relisent tout le dépôt ou lancent un script : les 5 s d'origine ne suffisent pas quand le PC est occupé
  // (téléchargement d'images, par exemple). Aucun test n'utilise le réseau.
  test: { testTimeout: 60_000 },
})
