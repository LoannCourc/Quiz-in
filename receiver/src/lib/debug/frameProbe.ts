import { nativeCancelFrame, nativeRequestFrame } from './browserCounters'
import { noteWork } from './workLog'

// Compteur ?debug=1 : temps de mise en page et de peinture, de la fin des rappels d'image à la tâche suivante
// (approché). Seulement après une transition ou un blocage : jamais d'images demandées en continu.
const ACTIVE_MS = 2_000

export class FrameProbe {
  private channel: MessageChannel | null = null
  private frameId: number | null = null
  private activeUntil = 0

  wake(): void {
    this.activeUntil = performance.now() + ACTIVE_MS
    if (this.frameId === null) this.frameId = nativeRequestFrame(() => this.onFrame())
  }

  stop(): void {
    if (this.frameId !== null) nativeCancelFrame(this.frameId)
    this.frameId = null
    this.channel?.port1.close()
    this.channel = null
  }

  private onFrame(): void {
    this.channel ??= new MessageChannel()
    const from = performance.now()
    this.channel.port1.onmessage = () => noteWork('display', from, performance.now())
    this.channel.port2.postMessage(null)
    this.frameId = from < this.activeUntil ? nativeRequestFrame(() => this.onFrame()) : null
  }
}
