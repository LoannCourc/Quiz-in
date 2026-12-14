import { describe, expect, test, vi } from 'vitest'

import {
  audioSourceSetting,
  isValidPreviewUrl,
  needsAudioRefresh,
  NO_EXPIRY,
  parseAudioSourceSetting,
  resolveTrackAudio,
  storedPreviewResolver,
  type AudioResolvers,
} from '../../shared/audioResolution'
import { AUDIO_URL_MAX_LENGTH, AUDIO_URL_MIN_VALIDITY_MS } from '../../shared/constants'
import { parseMusicTrack } from '../../shared/quizValidation'
import type { MusicTrack } from '../../shared/types'

const STORED_URL = 'https://cdn.example.com/extrait.m4a'
const DEEZER_URL = 'https://cdns-preview.dzcdn.net/stream/extrait.mp3?hdnea=exp=1791107825~hmac=x'
const DEEZER_EXPIRES_AT = 1_791_107_825_000

const track: MusicTrack = { source: 'deezer', id: '3135556', title: 'One More Time', artist: 'Daft Punk' }
const storedTrack: MusicTrack = { ...track, previewUrl: STORED_URL }

function fakeResolvers(stored: AudioResolvers['stored'] = async () => ({ url: STORED_URL, expiresAt: NO_EXPIRY })) {
  const resolvers = {
    catalog: vi.fn(async () => ({ url: DEEZER_URL, expiresAt: DEEZER_EXPIRES_AT })),
    stored: vi.fn(stored),
    onStoredFailure: vi.fn(),
  }
  return resolvers
}

describe('réglage config/audioSource', () => {
  test('absent, « deezer » ou valeur inconnue : deezer (comportement d’origine)', () => {
    expect(parseAudioSourceSetting(null)).toBe('deezer')
    expect(parseAudioSourceSetting(undefined)).toBe('deezer')
    expect(parseAudioSourceSetting('deezer')).toBe('deezer')
    expect(parseAudioSourceSetting('apple')).toBe('deezer')
    expect(parseAudioSourceSetting(true)).toBe('deezer')
    expect(parseAudioSourceSetting('stored')).toBe('stored')
  })

  test('lecture en cours : dernier réglage connu, sinon on attend ; lecture impossible : dernier connu, sinon deezer', () => {
    expect(audioSourceSetting({ kind: 'loading' }, null)).toBeNull()
    expect(audioSourceSetting({ kind: 'loading' }, 'stored')).toBe('stored')
    expect(audioSourceSetting({ kind: 'error' }, null)).toBe('deezer')
    expect(audioSourceSetting({ kind: 'error' }, 'stored')).toBe('stored')
    expect(audioSourceSetting({ kind: 'ready', value: null }, 'stored')).toBe('deezer')
    expect(audioSourceSetting({ kind: 'ready', value: 'stored' }, null)).toBe('stored')
  })
})

describe('adresse d’un extrait', () => {
  test('deezer par défaut : la source du morceau, même si une adresse est gardée', async () => {
    const resolvers = fakeResolvers()
    await expect(resolveTrackAudio(storedTrack, 'deezer', resolvers)).resolves.toEqual({ url: DEEZER_URL, expiresAt: DEEZER_EXPIRES_AT })
    expect(resolvers.stored).not.toHaveBeenCalled()
    expect(resolvers.catalog).toHaveBeenCalledOnce()
  })

  test('stored : l’adresse gardée, sans appeler la source', async () => {
    const resolvers = fakeResolvers()
    await expect(resolveTrackAudio(storedTrack, 'stored', resolvers)).resolves.toEqual({ url: STORED_URL, expiresAt: NO_EXPIRY })
    expect(resolvers.catalog).not.toHaveBeenCalled()
  })

  test('stored sans adresse gardée : repli sur la source', async () => {
    const resolvers = fakeResolvers()
    await expect(resolveTrackAudio(track, 'stored', resolvers)).resolves.toEqual({ url: DEEZER_URL, expiresAt: DEEZER_EXPIRES_AT })
    expect(resolvers.stored).not.toHaveBeenCalled()
    expect(resolvers.onStoredFailure).not.toHaveBeenCalled()
  })

  test('stored avec une adresse en erreur : repli sur la source, échec signalé', async () => {
    const error = new Error('HTTP 404')
    const resolvers = fakeResolvers(async () => {
      throw error
    })
    await expect(resolveTrackAudio(storedTrack, 'stored', resolvers)).resolves.toEqual({ url: DEEZER_URL, expiresAt: DEEZER_EXPIRES_AT })
    expect(resolvers.onStoredFailure).toHaveBeenCalledWith(storedTrack, error)
  })

  test('stored en erreur et source en erreur : l’erreur de la source remonte (extrait indisponible)', async () => {
    const resolvers = fakeResolvers(async () => {
      throw new Error('réseau')
    })
    resolvers.catalog.mockRejectedValueOnce(new Error('Deezer injoignable'))
    await expect(resolveTrackAudio(storedTrack, 'stored', resolvers)).rejects.toThrow('Deezer injoignable')
  })
})

describe('contrôle de l’adresse gardée (HEAD)', () => {
  const response = (status: number) => async () => ({ ok: status >= 200 && status < 300, status })

  test('fichier présent : adresse sans expiration', async () => {
    const fetchHead = vi.fn(response(200))
    await expect(storedPreviewResolver(fetchHead)(storedTrack)).resolves.toEqual({ url: STORED_URL, expiresAt: NO_EXPIRY })
    expect(fetchHead).toHaveBeenCalledWith(STORED_URL, expect.objectContaining({ method: 'HEAD' }))
  })

  test('HEAD refusé par le serveur (405) : adresse gardée', async () => {
    await expect(storedPreviewResolver(response(405))(storedTrack)).resolves.toEqual({ url: STORED_URL, expiresAt: NO_EXPIRY })
  })

  test('fichier absent, erreur réseau ou adresse invalide : rejetée', async () => {
    await expect(storedPreviewResolver(response(404))(storedTrack)).rejects.toThrow('404')
    await expect(storedPreviewResolver(async () => Promise.reject(new Error('réseau')))(storedTrack)).rejects.toThrow('réseau')
    await expect(storedPreviewResolver(response(200))(track)).rejects.toThrow()
    await expect(storedPreviewResolver(response(200))({ ...track, previewUrl: 'http://cdn.example.com/a.m4a' })).rejects.toThrow()
  })

  test('serveur muet : abandon au bout du délai', async () => {
    const neverAnswers = (_url: string, init: { signal: AbortSignal }) =>
      new Promise<never>((_resolve, reject) => init.signal.addEventListener('abort', () => reject(new Error('délai dépassé'))))
    await expect(storedPreviewResolver(neverAnswers, 10)(storedTrack)).rejects.toThrow('délai dépassé')
  })
})

describe('renouvellement des adresses', () => {
  const now = 1_000_000

  test('adresse sans expiration : jamais redemandée', () => {
    expect(needsAudioRefresh({ url: STORED_URL, expiresAt: NO_EXPIRY, setting: 'stored' }, 'stored', now)).toBe(false)
    expect(needsAudioRefresh({ url: STORED_URL, expiresAt: NO_EXPIRY, setting: 'stored' }, 'stored', Number.MAX_SAFE_INTEGER)).toBe(false)
  })

  test('adresse Deezer : redemandée quand il lui reste moins de AUDIO_URL_MIN_VALIDITY_MS (inchangé)', () => {
    const fresh = { url: DEEZER_URL, expiresAt: now + AUDIO_URL_MIN_VALIDITY_MS + 1, setting: 'deezer' as const }
    const expiring = { url: DEEZER_URL, expiresAt: now + AUDIO_URL_MIN_VALIDITY_MS, setting: 'deezer' as const }
    expect(needsAudioRefresh(fresh, 'deezer', now)).toBe(false)
    expect(needsAudioRefresh(expiring, 'deezer', now)).toBe(true)
    expect(needsAudioRefresh(undefined, 'deezer', now)).toBe(true)
  })

  test('réglage changé dans la console : adresse redemandée', () => {
    expect(needsAudioRefresh({ url: STORED_URL, expiresAt: NO_EXPIRY, setting: 'stored' }, 'deezer', now)).toBe(true)
    expect(needsAudioRefresh({ url: DEEZER_URL, expiresAt: now + 60 * 60_000, setting: 'deezer' }, 'stored', now)).toBe(true)
  })
})

describe('music.previewUrl dans les questions', () => {
  test('adresse https gardée ; invalide, ignorée sans rejeter le morceau', () => {
    expect(parseMusicTrack({ ...track, previewUrl: STORED_URL })?.previewUrl).toBe(STORED_URL)
    expect(parseMusicTrack(track)).toEqual(track)
    for (const previewUrl of ['http://cdn.example.com/a.m4a', `https://${'a'.repeat(AUDIO_URL_MAX_LENGTH)}`, 42, '']) {
      const parsed = parseMusicTrack({ ...track, previewUrl })
      expect(parsed).toEqual(track)
    }
    expect(isValidPreviewUrl(STORED_URL)).toBe(true)
  })
})
