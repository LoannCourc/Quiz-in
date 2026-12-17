import { timeWork } from './workLog'

// Compteur ?debug=1 : minuteurs, images demandées et écouteurs encore actifs. Remplace ces fonctions du
// navigateur tant qu'il est allumé, et les remet à l'identique quand on l'éteint : aucun coût éteint.
// Compté depuis l'allumage (ce qui existait avant n'est pas vu). Écouteurs : window, document et
// document.fonts seulement, les seuls qui survivent à un écran ; ceux d'un élément partent avec lui.

const native = {
  setTimeout: window.setTimeout,
  clearTimeout: window.clearTimeout,
  setInterval: window.setInterval,
  clearInterval: window.clearInterval,
  requestAnimationFrame: window.requestAnimationFrame,
  cancelAnimationFrame: window.cancelAnimationFrame,
  addEventListener: EventTarget.prototype.addEventListener,
  removeEventListener: EventTarget.prototype.removeEventListener,
}

// Fonctions d'origine, pour les minuteries du compteur lui-même (jamais comptées).
export const nativeSetTimeout = native.setTimeout.bind(window)
export const nativeClearTimeout = native.clearTimeout.bind(window)
export const nativeRequestFrame = native.requestAnimationFrame.bind(window)
export const nativeCancelFrame = native.cancelAnimationFrame.bind(window)

const timeouts = new Set<number>()
const intervals = new Set<number>()
const frames = new Set<number>()
// Par cible : écouteur → « type:capture » posés (le même posé deux fois ne compte qu'une fois, comme le navigateur).
const listeners = new Map<EventTarget, Map<EventListenerOrEventListenerObject, Set<string>>>()

function listenerKey(type: string, options?: boolean | EventListenerOptions): string {
  return `${type}:${typeof options === 'object' ? options.capture === true : options === true}`
}

function clearAll(): void {
  timeouts.clear()
  intervals.clear()
  frames.clear()
  listeners.clear()
}

// Le navigateur accepte clearTimeout et clearInterval l'un pour l'autre : les deux listes sont nettoyées.
function forgetTimer(id: number | undefined): void {
  if (id === undefined) return
  timeouts.delete(id)
  intervals.delete(id)
}

function installTimers(): void {
  const setTimeoutCounted = (handler: TimerHandler, delayMs?: number, ...args: unknown[]): number => {
    if (typeof handler !== 'function') return nativeSetTimeout(handler, delayMs, ...args)
    const id = nativeSetTimeout(() => {
      timeouts.delete(id)
      timeWork('timer', () => handler(...args))
    }, delayMs)
    timeouts.add(id)
    return id
  }
  const setIntervalCounted = (handler: TimerHandler, delayMs?: number, ...args: unknown[]): number => {
    const timed = typeof handler === 'function' ? (...values: unknown[]) => timeWork('timer', () => handler(...values)) : handler
    const id = native.setInterval.call(window, timed, delayMs, ...args)
    intervals.add(id)
    return id
  }
  window.setTimeout = setTimeoutCounted as typeof window.setTimeout
  window.setInterval = setIntervalCounted as typeof window.setInterval
  window.clearTimeout = (id) => {
    forgetTimer(id)
    nativeClearTimeout(id)
  }
  window.clearInterval = (id) => {
    forgetTimer(id)
    native.clearInterval.call(window, id)
  }
  window.requestAnimationFrame = (callback) => {
    const id = nativeRequestFrame((time) => {
      frames.delete(id)
      timeWork('frame', () => callback(time))
    })
    frames.add(id)
    return id
  }
  window.cancelAnimationFrame = (id) => {
    frames.delete(id)
    nativeCancelFrame(id)
  }
}

function installListeners(): void {
  listeners.set(window, new Map())
  listeners.set(document, new Map())
  if (document.fonts) listeners.set(document.fonts, new Map())

  // this absent : addEventListener(…) appelé seul vise window.
  EventTarget.prototype.addEventListener = function (this: EventTarget | undefined, type, listener, options) {
    const target = this ?? window
    const counted = listeners.get(target)
    // { once } et { signal } se retirent tout seuls : pas suivis.
    const isSelfRemoving = typeof options === 'object' && (options.once === true || options.signal !== undefined)
    if (counted && listener && !isSelfRemoving) {
      const keys = counted.get(listener) ?? new Set<string>()
      counted.set(listener, keys.add(listenerKey(type, options)))
    }
    native.addEventListener.call(target, type, listener, options)
  }
  EventTarget.prototype.removeEventListener = function (this: EventTarget | undefined, type, listener, options) {
    const target = this ?? window
    const counted = listeners.get(target)
    const keys = listener ? counted?.get(listener) : undefined
    if (listener && keys?.delete(listenerKey(type, options)) && keys.size === 0) counted?.delete(listener)
    native.removeEventListener.call(target, type, listener, options)
  }
}

export function installCounters(): void {
  clearAll()
  installTimers()
  installListeners()
}

export function uninstallCounters(): void {
  const { addEventListener, removeEventListener, ...timers } = native
  Object.assign(window, timers)
  EventTarget.prototype.addEventListener = addEventListener
  EventTarget.prototype.removeEventListener = removeEventListener
  clearAll()
}

export function browserCounts(): { timeouts: number; intervals: number; frames: number; listeners: number } {
  let total = 0
  for (const counted of listeners.values()) for (const keys of counted.values()) total += keys.size
  return { timeouts: timeouts.size, intervals: intervals.size, frames: frames.size, listeners: total }
}
