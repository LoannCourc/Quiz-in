import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

import {
  CONNECTIVITY_CHECK_EVERY_MS,
  CONNECTIVITY_CONFIRM_MS,
  CONNECTIVITY_GRACE_MS,
  CONNECTIVITY_OFFLINE_POLL_MS,
  CONNECTIVITY_RETRY_MS,
  createConnectivityMonitor,
  type ProbeOutcome,
} from '../../shared/connectivity'

// reachable : réponse de l'appel au serveur ; dbReachable : réponse de la lecture par le canal de la base.
function setup(initialReachable = true, initialDbReachable = initialReachable) {
  const state = { reachable: initialReachable, dbReachable: initialDbReachable }
  const changes: boolean[] = []
  const logs: string[] = []
  const probe = vi.fn(async (): Promise<ProbeOutcome> => (state.reachable ? true : 'erreur réseau'))
  const dbProbe = vi.fn(async (): Promise<ProbeOutcome> => (state.dbReachable ? true : 'délai dépassé'))
  const monitor = createConnectivityMonitor({ probe, dbProbe, onChange: (value) => changes.push(value), log: (line) => logs.push(line) })
  return { state, changes, logs, probe, dbProbe, monitor }
}

const advance = (ms: number) => vi.advanceTimersByTimeAsync(ms)
// Temps qu'il faut, depuis la première vérification ratée, pour confirmer une perte (trois échecs sur 8 s).
const CONFIRMATION_MS = 2 * CONNECTIVITY_RETRY_MS

describe('Surveillance du réseau', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  test('serveur joignable : rien ne change, nouvelle vérification périodique', async () => {
    const { changes, probe, monitor } = setup()
    monitor.start()
    await advance(0)
    expect(probe).toHaveBeenCalledTimes(1)
    await advance(CONNECTIVITY_CHECK_EVERY_MS)
    expect(probe).toHaveBeenCalledTimes(2)
    expect(changes).toEqual([])
    monitor.stop()
  })

  test('la confirmation dure au moins 8 s', () => {
    expect(CONFIRMATION_MS).toBeGreaterThanOrEqual(CONNECTIVITY_CONFIRM_MS)
  })

  test('au lancement sans réseau : hors ligne seulement après trois échecs sur 8 s', async () => {
    const { changes, probe, monitor } = setup(false)
    monitor.start()
    await advance(CONFIRMATION_MS - 1)
    expect(changes).toEqual([])
    expect(probe).toHaveBeenCalledTimes(2)
    await advance(1)
    expect(probe).toHaveBeenCalledTimes(3)
    expect(changes).toEqual([false])
    monitor.stop()
  })

  test('mode avion de 5 s : aucun panneau', async () => {
    const { state, changes, monitor } = setup()
    monitor.start()
    monitor.connectedChanged(true)
    await advance(0)
    state.reachable = false
    state.dbReachable = false
    monitor.connectedChanged(false)
    await advance(5_000)
    state.reachable = true
    state.dbReachable = true
    monitor.connectedChanged(true)
    await advance(CONNECTIVITY_CHECK_EVERY_MS)
    expect(changes).toEqual([])
    monitor.stop()
  })

  test('coupure brève sans reconnexion signalée par la base : un appel qui réussit remet les échecs à zéro', async () => {
    const { state, changes, monitor } = setup()
    monitor.start()
    await advance(0)
    state.reachable = false
    monitor.connectedChanged(false)
    await advance(CONNECTIVITY_GRACE_MS + CONNECTIVITY_RETRY_MS)
    state.reachable = true
    await advance(CONNECTIVITY_RETRY_MS)
    state.reachable = false
    // Nouvelle série : il faut de nouveau trois échecs sur 8 s.
    await advance(CONNECTIVITY_CHECK_EVERY_MS + CONFIRMATION_MS - 1)
    expect(changes).toEqual([])
    await advance(1)
    expect(changes).toEqual([false])
    monitor.stop()
  })

  test('Wi-Fi sans internet avec une base encore « connectée » : l’appel et la lecture ratent, perte confirmée', async () => {
    const { state, changes, dbProbe, monitor } = setup()
    monitor.start()
    monitor.connectedChanged(true)
    await advance(0)
    state.reachable = false
    state.dbReachable = false
    await advance(CONNECTIVITY_CHECK_EVERY_MS + CONFIRMATION_MS)
    expect(changes).toEqual([false])
    expect(dbProbe).toHaveBeenCalled()
    monitor.stop()
  })

  test('appel au serveur bloqué mais base qui répond (connexion morte gardée par Android) : jamais de panneau', async () => {
    const { state, changes, monitor } = setup()
    monitor.start()
    monitor.connectedChanged(true)
    await advance(0)
    state.reachable = false
    await advance(5 * 60_000)
    expect(changes).toEqual([])
    monitor.stop()
  })

  test('panneau affiché, base restée connectée : il se referme dès que la lecture par la base répond', async () => {
    const { state, changes, monitor } = setup()
    monitor.start()
    monitor.connectedChanged(true)
    await advance(0)
    state.reachable = false
    state.dbReachable = false
    await advance(CONNECTIVITY_CHECK_EVERY_MS + CONFIRMATION_MS)
    expect(changes).toEqual([false])
    // L'appel au serveur reste bloqué : avant le correctif, le panneau ne partait plus.
    state.dbReachable = true
    await advance(CONNECTIVITY_OFFLINE_POLL_MS)
    expect(changes).toEqual([false, true])
    monitor.stop()
  })

  test('base déconnectée : pas de lecture par la base, qui attendrait la reconnexion', async () => {
    const { changes, dbProbe, monitor } = setup(false)
    monitor.start()
    monitor.connectedChanged(false)
    await advance(CONFIRMATION_MS + CONNECTIVITY_GRACE_MS)
    expect(changes).toEqual([false])
    expect(dbProbe).not.toHaveBeenCalled()
    monitor.stop()
  })

  test('hors ligne : retour automatique dès que le serveur répond, ou dès que la base se reconnecte', async () => {
    const first = setup(false)
    first.monitor.start()
    await advance(CONFIRMATION_MS)
    first.state.reachable = true
    await advance(CONNECTIVITY_OFFLINE_POLL_MS)
    expect(first.changes).toEqual([false, true])
    first.monitor.stop()

    const second = setup(false)
    second.monitor.start()
    await advance(CONFIRMATION_MS)
    second.monitor.connectedChanged(true)
    expect(second.changes).toEqual([false, true])
    second.monitor.stop()
  })

  test('sortie de veille : le Wi-Fi qui se réveille en quelques secondes n’affiche pas le panneau', async () => {
    const { state, changes, monitor } = setup()
    monitor.start()
    monitor.connectedChanged(true)
    await advance(0)
    state.reachable = false
    state.dbReachable = false
    monitor.checkNow()
    await advance(CONNECTIVITY_RETRY_MS)
    state.reachable = true
    await advance(CONNECTIVITY_RETRY_MS)
    expect(changes).toEqual([])
    monitor.stop()
  })

  test('« Réessayer » : un appel tout de suite, résultat rendu ; un appel qui plante vaut un échec', async () => {
    const { state, changes, probe, monitor } = setup(false)
    monitor.start()
    await advance(CONFIRMATION_MS)
    await expect(monitor.retry()).resolves.toBe(false)
    state.reachable = true
    await expect(monitor.retry()).resolves.toBe(true)
    expect(changes).toEqual([false, true])
    probe.mockRejectedValueOnce(new Error('réseau'))
    await expect(monitor.retry()).resolves.toBe(false)
    // Un échec de « Réessayer » ne fait jamais passer hors ligne sans confirmation.
    expect(changes).toEqual([false, true])
    monitor.stop()
  })

  test('journal : chaque échec avec sa cause, puis la décision', async () => {
    const { logs, monitor } = setup(false)
    // Base connectée avant le démarrage : la première vérification tente aussi la lecture.
    monitor.connectedChanged(true)
    monitor.start()
    await advance(CONFIRMATION_MS)
    expect(logs).toEqual([
      'échec 1/3 (erreur réseau ; délai dépassé)',
      'échec 2/3 (erreur réseau ; délai dépassé)',
      'échec 3/3 (erreur réseau ; délai dépassé)',
      'hors ligne : perte confirmée depuis 8 s',
    ])
    monitor.stop()
  })

  test('arrêté : plus aucun appel ni changement', async () => {
    const { probe, changes, monitor } = setup(false)
    monitor.start()
    monitor.stop()
    await advance(60_000)
    expect(probe).toHaveBeenCalledTimes(1)
    expect(changes).toEqual([])
  })
})
