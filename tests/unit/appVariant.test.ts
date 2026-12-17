// « Quiz'in Dev » (app/app.config.js) : appli Android séparée, sans jamais toucher à la configuration de production.
import { createRequire } from 'node:module'
import { afterEach, describe, expect, it, vi } from 'vitest'

const require = createRequire(import.meta.url)
const appConfig = require('../../app/app.config.js')
const { expo } = require('../../app/app.json')

const configFor = (variables: Record<string, string>) => {
  for (const [name, value] of Object.entries(variables)) vi.stubEnv(name, value)
  return appConfig({ config: structuredClone(expo) })
}

afterEach(() => vi.unstubAllEnvs())

describe('app.config.js', () => {
  it('sans variable, rend app.json tel quel', () => {
    expect(configFor({ APP_VARIANT: '', CAST_RECEIVER_APP_ID: '' })).toEqual(expo)
  })

  it('production et autres valeurs : même identifiant, même nom', () => {
    expect(configFor({ APP_VARIANT: 'production' })).toEqual(expo)
    expect(expo.android.package).toBe('com.herocorp.quizin')
    expect(expo.name).toBe("Quiz'in")
  })

  it('development : identifiant, nom et adresse à part, sans les liens de partie', () => {
    const config = configFor({ APP_VARIANT: 'development' })
    expect(config.android.package).toBe('com.herocorp.quizin.dev')
    expect(config.name).toBe("Quiz'in Dev")
    expect(config.scheme).toBe('quizin-dev')
    expect(config.android.intentFilters).toBeUndefined()
    expect(config.plugins).toContainEqual(['expo-dev-client', { addGeneratedScheme: false }])
    expect(config.ios).toEqual(expo.ios)
    expect(config.slug).toBe(expo.slug)
  })

  it('le récepteur Cast ne change que sur demande', () => {
    const receiver = (config: { plugins: unknown[] }) =>
      (config.plugins.find((plugin) => Array.isArray(plugin) && plugin[0] === 'react-native-google-cast') as [string, { receiverAppId: string }])[1].receiverAppId
    expect(receiver(configFor({ APP_VARIANT: 'development' }))).toBe('AA4E97E3')
    expect(receiver(configFor({ CAST_RECEIVER_APP_ID: '0D978EA2' }))).toBe('0D978EA2')
  })
})
