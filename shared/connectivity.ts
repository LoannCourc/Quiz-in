// Surveillance du réseau : logique pure, les accès réels sont fournis par l'app. Trois signaux :
// - l'état de la connexion à la base (.info/connected) : immédiat, mais il peut rester vrai longtemps sur un réseau mort ;
// - un petit appel au serveur (fetch) : un Wi-Fi sans internet échoue, mais sur Android il peut aussi échouer à tort
//   après un changement de réseau (connexion gardée par le système, devenue morte) ;
// - une vraie petite lecture par le canal de la base, tentée seulement quand la base se dit connectée : c'est le canal
//   de la partie, donc s'il répond, la partie marche.
// En ligne dès qu'un appel ou la lecture réussit. Hors ligne seulement après une perte confirmée : au moins
// CONNECTIVITY_CONFIRM_FAILURES vérifications ratées sur CONNECTIVITY_CONFIRM_MS, pour ne pas réagir à une coupure brève,
// à une bascule Wi-Fi / données mobiles ou au réveil du Wi-Fi après la veille.

// Délai avant la première vérification quand la base se dit déconnectée.
export const CONNECTIVITY_GRACE_MS = 1_500
// Perte confirmée : ce nombre d'échecs, étalés sur au moins cette durée (depuis le début de la première vérification ratée).
export const CONNECTIVITY_CONFIRM_FAILURES = 3
export const CONNECTIVITY_CONFIRM_MS = 8_000
// Écart entre deux vérifications pendant la confirmation.
export const CONNECTIVITY_RETRY_MS = 4_000
export const CONNECTIVITY_CHECK_EVERY_MS = 20_000
export const CONNECTIVITY_OFFLINE_POLL_MS = 3_000

// true si le serveur a répondu, sinon la cause de l'échec (pour le journal).
export type ProbeOutcome = true | string

export interface ConnectivityDeps {
  // Appel réel au serveur.
  probe: () => Promise<ProbeOutcome>
  // Lecture par le canal de la base, avec son propre délai.
  dbProbe: () => Promise<ProbeOutcome>
  onChange: (isOnline: boolean) => void
  // Lignes du journal (sans donnée personnelle).
  log?: (message: string) => void
  now?: () => number
}

export interface ConnectivityMonitor {
  start: () => void
  stop: () => void
  // État de la connexion à la base (.info/connected).
  connectedChanged: (isConnected: boolean) => void
  // Retour au premier plan : vérification tout de suite (les minuteries dorment en arrière-plan).
  checkNow: () => void
  // « Réessayer » : une vérification sans attendre ; vrai si le serveur ou la base répond.
  retry: () => Promise<boolean>
}

interface Reachability {
  isReachable: boolean
  detail: string
}

const asOutcome = (promise: Promise<ProbeOutcome>): Promise<ProbeOutcome> =>
  promise.catch((error: unknown) => (error instanceof Error ? error.message : String(error)))

// Vrai dès qu'un des appels réussit, sans attendre l'autre ; sinon les causes des échecs.
function firstSuccess(outcomes: Promise<ProbeOutcome>[]): Promise<ProbeOutcome> {
  return new Promise((resolve) => {
    const failures: string[] = []
    outcomes.forEach((outcome) =>
      void outcome.then((value) => {
        if (value === true) resolve(true)
        else if (failures.push(value) === outcomes.length) resolve(failures.join(' ; '))
      }),
    )
  })
}

export function createConnectivityMonitor({ probe, dbProbe, onChange, log = () => undefined, now = Date.now }: ConnectivityDeps): ConnectivityMonitor {
  let isOnline = true
  let isRunning = false
  let isDbConnected = false
  let timer: ReturnType<typeof setTimeout> | null = null
  // Numéro de la vérification en cours : un résultat arrivé après une autre décision est ignoré.
  let generation = 0
  // Confirmation d'une perte en cours.
  let failures = 0
  let firstFailureAt: number | null = null

  const setOnline = (value: boolean) => {
    if (value === isOnline) return
    isOnline = value
    onChange(value)
  }

  const resetFailures = () => {
    failures = 0
    firstFailureAt = null
  }

  const schedule = (delayMs: number, action: () => void) => {
    if (timer) clearTimeout(timer)
    timer = setTimeout(action, delayMs)
  }

  const scheduleNext = () => schedule(isOnline ? CONNECTIVITY_CHECK_EVERY_MS : CONNECTIVITY_OFFLINE_POLL_MS, () => void check())

  async function reach(): Promise<Reachability> {
    const attempts = [asOutcome(probe())]
    // Base déconnectée : la lecture attendrait la reconnexion, inutile de l'empiler.
    if (isDbConnected) attempts.push(asOutcome(dbProbe()))
    const outcome = await firstSuccess(attempts)
    if (outcome === true) return { isReachable: true, detail: '' }
    return { isReachable: false, detail: isDbConnected ? outcome : `${outcome} ; base déconnectée` }
  }

  const markReachable = () => {
    if (!isOnline) log('en ligne : le serveur répond')
    resetFailures()
    setOnline(true)
  }

  async function check(): Promise<void> {
    if (!isRunning) return
    const current = ++generation
    const startedAt = now()
    const { isReachable, detail } = await reach()
    if (!isRunning || current !== generation) return
    if (isReachable) {
      markReachable()
      scheduleNext()
      return
    }
    if (!isOnline) {
      scheduleNext()
      return
    }
    failures++
    firstFailureAt ??= startedAt
    const isConfirmed = failures >= CONNECTIVITY_CONFIRM_FAILURES && now() - firstFailureAt >= CONNECTIVITY_CONFIRM_MS
    log(`échec ${failures}/${CONNECTIVITY_CONFIRM_FAILURES} (${detail})`)
    if (isConfirmed) {
      log(`hors ligne : perte confirmée depuis ${Math.round((now() - firstFailureAt) / 1000)} s`)
      resetFailures()
      setOnline(false)
      scheduleNext()
    } else {
      schedule(CONNECTIVITY_RETRY_MS, () => void check())
    }
  }

  return {
    start() {
      isRunning = true
      void check()
    },
    stop() {
      isRunning = false
      generation++
      resetFailures()
      if (timer) clearTimeout(timer)
    },
    connectedChanged(isConnected) {
      isDbConnected = isConnected
      if (!isRunning) return
      if (isConnected) {
        generation++
        if (!isOnline) log('en ligne : la base s’est reconnectée')
        resetFailures()
        setOnline(true)
        scheduleNext()
      } else {
        schedule(CONNECTIVITY_GRACE_MS, () => void check())
      }
    },
    checkNow() {
      void check()
    },
    async retry() {
      const current = ++generation
      const { isReachable } = await reach()
      if (current === generation && isRunning) {
        if (isReachable) markReachable()
        scheduleNext()
      }
      return isReachable
    },
  }
}
