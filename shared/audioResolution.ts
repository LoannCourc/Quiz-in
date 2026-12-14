import { AUDIO_URL_MAX_LENGTH, AUDIO_URL_MIN_VALIDITY_MS } from './constants'
import type { MusicTrack } from './types'

// Blind test, côté hôte : d'où vient l'adresse de chaque extrait. Réglage à distance config/audioSource
// (AUDIO_SOURCE_SETTING_PATH, console Firebase seulement) :
// - absent, « deezer » ou toute autre valeur : la source du morceau (music.source), comportement d'origine ;
// - « stored » : l'adresse gardée avec le morceau (music.previewUrl), sinon (absente ou en erreur) la source.
// La TV, les règles de la base et music.source ne changent pas : seule l'adresse publiée diffère.
export type AudioSourceSetting = 'deezer' | 'stored'

export function parseAudioSourceSetting(value: unknown): AudioSourceSetting {
  return value === 'stored' ? 'stored' : 'deezer'
}

export type SettingRead = { kind: 'loading' } | { kind: 'error' } | { kind: 'ready'; value: unknown }

// Réglage à appliquer : la valeur lue ; lecture en cours, le dernier réglage connu (null : l'hôte attend, comme pour
// l'interrupteur du blind test) ; lecture impossible, le dernier connu, sinon « deezer ».
export function audioSourceSetting(read: SettingRead, lastKnown: AudioSourceSetting | null): AudioSourceSetting | null {
  if (read.kind === 'ready') return parseAudioSourceSetting(read.value)
  if (read.kind === 'error') return lastKnown ?? 'deezer'
  return lastKnown
}

// Adresse d'un extrait et son heure d'expiration (horloge de l'appareil, en ms ; NO_EXPIRY : jamais).
export interface ResolvedAudio {
  url: string
  expiresAt: number
}

export const NO_EXPIRY = Number.POSITIVE_INFINITY

export type AudioResolver = (track: MusicTrack) => Promise<ResolvedAudio>

export function isValidPreviewUrl(value: unknown): value is string {
  return typeof value === 'string' && value.startsWith('https://') && value.length <= AUDIO_URL_MAX_LENGTH
}

export interface AudioResolvers {
  // Source du morceau (Deezer) : adresse temporaire.
  catalog: AudioResolver
  // Adresse gardée (music.previewUrl), contrôlée avant usage.
  stored: AudioResolver
  // Repli sur la source après un échec de l'adresse gardée (journal).
  onStoredFailure?: (track: MusicTrack, error: unknown) => void
}

export async function resolveTrackAudio(
  track: MusicTrack,
  setting: AudioSourceSetting,
  resolvers: AudioResolvers,
): Promise<ResolvedAudio> {
  if (setting === 'stored' && track.previewUrl !== undefined) {
    try {
      return await resolvers.stored(track)
    } catch (error) {
      resolvers.onStoredFailure?.(track, error)
    }
  }
  return resolvers.catalog(track)
}

// Adresse déjà obtenue, avec le réglage en vigueur à ce moment-là.
export interface HeldAudio extends ResolvedAudio {
  setting: AudioSourceSetting
}

// À redemander : absente, obtenue sous un autre réglage (changé dans la console : l'ancienne reste publiée jusqu'à
// la nouvelle), ou qui expire bientôt. Une adresse sans expiration n'est jamais renouvelée.
export function needsAudioRefresh(current: HeldAudio | undefined, setting: AudioSourceSetting, now: number): boolean {
  if (!current || current.setting !== setting) return true
  return current.expiresAt - now <= AUDIO_URL_MIN_VALIDITY_MS
}

// Délai du contrôle d'une adresse gardée : au-delà, repli sur la source.
export const STORED_PREVIEW_CHECK_TIMEOUT_MS = 5_000

type HeadFetch = (url: string, init: { method: 'HEAD'; signal: AbortSignal }) => Promise<{ ok: boolean; status: number }>

// Adresse gardée : vérifiée par une requête HEAD (le fichier existe encore). 405 = HEAD refusé par le serveur,
// pas un fichier absent : adresse gardée. Réseau, délai, autre erreur HTTP : rejetée (repli sur la source).
export function storedPreviewResolver(fetchHead: HeadFetch, timeoutMs = STORED_PREVIEW_CHECK_TIMEOUT_MS): AudioResolver {
  return async (track) => {
    const url = track.previewUrl
    if (!isValidPreviewUrl(url)) throw new Error('adresse gardée absente ou invalide')
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutMs)
    try {
      const response = await fetchHead(url, { method: 'HEAD', signal: controller.signal })
      if (!response.ok && response.status !== 405) throw new Error(`adresse gardée : HTTP ${response.status}`)
    } finally {
      clearTimeout(timer)
    }
    return { url, expiresAt: NO_EXPIRY }
  }
}
