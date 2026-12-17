import react from '@vitejs/plugin-react'
import { execSync } from 'node:child_process'
import { cpSync, createReadStream, existsSync, readdirSync, statSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vite'

import { MUSIC_FILE_MAX_BYTES, MUSIC_TOTAL_MAX_BYTES, MUSIC_TRACKS } from '../shared/musicTracks.ts'

const megabytes = (bytes: number) => `${(bytes / 1_048_576).toFixed(2)} Mo`

// Musiques de la TV (spec 17) : jamais versionnées, déposées dans public/music/ avant le déploiement.
// Le build avertit, sans bloquer : piste absente (silence sur la TV), fichier trop lourd, total trop
// lourd, ou fichier inattendu qui serait publié avec la TV.
function musicCheck(): Plugin {
  const directory = fileURLToPath(new URL('./public/music/', import.meta.url))
  return {
    name: 'quizin-music-check',
    apply: 'build',
    buildStart() {
      const expected = new Set(Object.values(MUSIC_TRACKS).map((track) => track.file))
      const present = existsSync(directory) ? readdirSync(directory).filter((name) => !name.startsWith('.')) : []
      let total = 0
      for (const file of present) {
        const size = statSync(directory + file).size
        total += size
        if (!expected.has(file)) this.warn(`Fichier inattendu, publié avec la TV : public/music/${file} (${megabytes(size)})`)
        else if (size > MUSIC_FILE_MAX_BYTES) this.warn(`Musique trop lourde : ${file}, ${megabytes(size)} (limite ${megabytes(MUSIC_FILE_MAX_BYTES)})`)
      }
      for (const file of expected) {
        if (!present.includes(file)) this.warn(`Musique absente : public/music/${file} (silence sur la TV)`)
      }
      if (total > MUSIC_TOTAL_MAX_BYTES) this.warn(`Musiques : ${megabytes(total)} en tout (limite ${megabytes(MUSIC_TOTAL_MAX_BYTES)})`)
    },
  }
}

// Images d'essai de Blur (receiver/blur-essai/, jamais versionnées) : servies par npm run dev sous /blur-essai/, et
// copiées dans le build SEULEMENT si VITE_BLUR_ESSAI=1 (canal d'essai). Un build normal n'en contient aucune.
const isBlurTrial = process.env.VITE_BLUR_ESSAI === '1'

function blurTrialImages(): Plugin {
  const directory = fileURLToPath(new URL('./blur-essai/', import.meta.url))
  let outDir = ''
  return {
    name: 'quizin-blur-essai',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir)
    },
    configureServer(server) {
      server.middlewares.use('/blur-essai', (request, response, next) => {
        const name = (request.url ?? '').split('?')[0].slice(1)
        if (!/^(questions\.json|images\/[0-9a-f]+\.webp)$/.test(name) || !existsSync(directory + name)) return next()
        response.setHeader('Content-Type', name.endsWith('.json') ? 'application/json' : 'image/webp')
        createReadStream(directory + name).pipe(response)
      })
    },
    closeBundle() {
      if (!isBlurTrial) return
      if (!existsSync(directory)) throw new Error('Images d’essai absentes : lancer d’abord npm run images:essai dans content/')
      cpSync(directory, resolve(outDir, 'blur-essai'), { recursive: true })
    },
  }
}

// Version de la TV, affichée par le panneau ?perf=1 : heure de construction et commit (dépôt modifié : « + »).
// Sert à reconnaître une TV en ligne périmée.
function buildCommit(): string {
  try {
    const hash = execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim()
    const isDirty = execSync('git status --porcelain', { encoding: 'utf8' }).trim() !== ''
    return isDirty ? `${hash}+` : hash
  } catch {
    return '?'
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), musicCheck(), blurTrialImages()],
  define: {
    __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
    __BUILD_COMMIT__: JSON.stringify(buildCommit()),
  },
  // Box de test (Bouygues, Android TV) : navigateur Cast basé sur Chrome 92. La syntaxe JS et CSS
  // plus récente est retranscrite pour lui.
  build: {
    target: 'chrome92',
  },
  resolve: {
    // Même alias que dans tsconfig.app.json et dans app/ : types et constantes communs.
    alias: {
      '@shared': fileURLToPath(new URL('../shared', import.meta.url)),
    },
  },
})
