import {
  CAST_NAMESPACE,
  CAST_RECEIVER_APP_ID,
  type CastAudioTestMessage,
  type CastDebugMessage,
  type CastDrawBenchMessage,
  type CastPerfMessage,
  type CastPerfMusicMessage,
  type CastSoundTestMessage,
  type CastShowGameMessage,
} from '@shared/cast'
import type { CastLightMessage } from '@shared/displayMode'

// Page de test cast-sender.html (développement seulement) : lance le récepteur sur la TV et lui
// envoie un code, comme le fera l'app de l'hôte au bloc 4.3. Textes non traduits : outil interne.

// Petite partie du SDK émetteur de Google utilisée ici.
interface CastSession {
  sendMessage(namespace: string, data: object): Promise<unknown>
}

interface SenderContext {
  setOptions(options: { receiverApplicationId: string; autoJoinPolicy: string }): void
  getCurrentSession(): CastSession | null
}

interface SenderGlobals {
  __onGCastApiAvailable?: (isAvailable: boolean) => void
  cast?: { framework: { CastContext: { getInstance(): SenderContext } } }
  chrome?: { cast: { AutoJoinPolicy: { ORIGIN_SCOPED: string } } }
}

// Le SDK est chargé après la déclaration de __onGCastApiAvailable, qu'il appelle une fois prêt.
const SENDER_SDK_URL = 'https://www.gstatic.com/cv/js/sender/v1/cast_sender.js?loadCastFramework=1'

const globals = window as unknown as SenderGlobals
const status = document.getElementById('status')!
const codeInput = document.getElementById('code') as HTMLInputElement
const audioUrlInput = document.getElementById('audio-url') as HTMLInputElement
const musicFileInput = document.getElementById('music-file') as HTMLInputElement

function show(message: string): void {
  status.textContent = message
}

function context(): SenderContext | null {
  return globals.cast?.framework.CastContext.getInstance() ?? null
}

// ?app=XXXXXXXX : autre application Cast (récepteur d'essai, par exemple un canal de prévisualisation Hosting),
// pour voir une TV pas encore déployée sur la box. Sinon, le récepteur publié.
const RECEIVER_APP_ID = new URLSearchParams(window.location.search).get('app') ?? CAST_RECEIVER_APP_ID

globals.__onGCastApiAvailable = (isAvailable) => {
  const castContext = context()
  if (!isAvailable || !castContext || !globals.chrome) {
    show('SDK Cast indisponible : utilisez Chrome sur ce PC.')
    return
  }
  castContext.setOptions({
    receiverApplicationId: RECEIVER_APP_ID,
    autoJoinPolicy: globals.chrome.cast.AutoJoinPolicy.ORIGIN_SCOPED,
  })
  show(`Prêt (récepteur ${RECEIVER_APP_ID}). Cliquez sur l’icône Cast et choisissez la TV.`)
}

function send(
  message: CastShowGameMessage | CastAudioTestMessage | CastSoundTestMessage | CastPerfMessage | CastDebugMessage | CastPerfMusicMessage | CastDrawBenchMessage | CastLightMessage,
): void {
  const session = context()?.getCurrentSession()
  if (!session) {
    show('Pas de session Cast : connectez-vous d’abord à la TV (étape 1).')
    return
  }
  session
    .sendMessage(CAST_NAMESPACE, message)
    .then(() => show(`Envoyé sur ${CAST_NAMESPACE} : ${JSON.stringify(message)}`))
    .catch((error: unknown) => show(`Échec de l’envoi : ${String(error)}`))
}

document.getElementById('send')!.addEventListener('click', () => send({ code: codeInput.value }))
document.getElementById('audio-test')!.addEventListener('click', () => send({ audioTest: audioUrlInput.value.trim() }))
document.getElementById('sound-effects')!.addEventListener('click', () => send({ soundTest: 'effects' }))
document.getElementById('sound-music')!.addEventListener('click', () => send({ soundTest: musicFileInput.value.trim() }))
document.getElementById('perf-on')!.addEventListener('click', () => send({ perf: true }))
document.getElementById('perf-off')!.addEventListener('click', () => send({ perf: false }))
document.getElementById('debug-on')!.addEventListener('click', () => send({ debug: true }))
document.getElementById('debug-off')!.addEventListener('click', () => send({ debug: false }))
document.getElementById('perf-music-off')!.addEventListener('click', () => send({ perfMusic: false }))
document.getElementById('perf-music-on')!.addEventListener('click', () => send({ perfMusic: true }))
for (const setting of ['on', 'auto', 'off'] as const) {
  document.getElementById(`light-${setting}`)!.addEventListener('click', () => send({ light: setting }))
}
document.getElementById('draw-bench')!.addEventListener('click', () => send({ drawBench: true }))
document.getElementById('draw-bench-1')!.addEventListener('click', () => send({ drawBench: 1 }))
document.getElementById('draw-bench-2')!.addEventListener('click', () => send({ drawBench: 2 }))

const sdk = document.createElement('script')
sdk.src = SENDER_SDK_URL
sdk.onerror = () => show('SDK Cast impossible à charger (réseau ?).')
document.head.appendChild(sdk)
