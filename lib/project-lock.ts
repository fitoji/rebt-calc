/**
 * Lock exclusivo de escritura de la base SQLite entre pestañas.
 *
 * La pestaña que consigue `navigator.locks.request('electrocalc-db', { mode:
 * 'exclusive', ifAvailable: true })` es la única que escribe. La que no lo
 * consigue entra en solo lectura y puede pedir «Tomar control»: avisa por
 * BroadcastChannel a la dueña para que suelte el lock y después pide el lock
 * exclusivo en modo bloqueante.
 *
 * Sin Web Locks se degrada a un aviso por BroadcastChannel y se acepta
 * última-escritura-gana; nunca lanza. El lock manager y la fábrica de canales
 * entran por parámetro para poder probar el módulo en Node, y los valores por
 * defecto leen `globalThis.navigator` / `globalThis.BroadcastChannel` en tiempo
 * de llamada (nunca al importar el módulo).
 */

export const PROJECT_LOCK_NAME = 'electrocalc-db'
export const PROJECT_LOCK_CHANNEL = 'electrocalc-db-lock'
export const FALLBACK_NOTICE = 'Web Locks no está disponible: si abres otra pestaña, la última escritura gana.'

export type ProjectLockStatus = 'writer' | 'read-only' | 'fallback'
export type ProjectLockBackend = 'web-locks' | 'broadcast-channel' | 'none'

export interface ProjectLockState {
  status: ProjectLockStatus
  readOnly: boolean
  backend: ProjectLockBackend
  notice: string | null
}

export interface LockOptionsLike {
  mode?: 'exclusive' | 'shared'
  ifAvailable?: boolean
  signal?: AbortSignal
}

export interface LockLike {
  name: string
  mode: 'exclusive' | 'shared'
}

export interface LockManagerLike {
  request<T>(
    name: string,
    options: LockOptionsLike,
    callback: (lock: LockLike | null) => Promise<T> | T,
  ): Promise<T>
}

export interface BroadcastChannelMessageEvent {
  data: unknown
}

export interface BroadcastChannelLike {
  postMessage(message: unknown): void
  addEventListener(type: 'message', listener: (event: BroadcastChannelMessageEvent) => void): void
  removeEventListener(type: 'message', listener: (event: BroadcastChannelMessageEvent) => void): void
  close(): void
}

export type BroadcastChannelFactory = (name: string) => BroadcastChannelLike | null

export interface ProjectLockOptions {
  /** `null` fuerza el camino de fallback; `undefined` lee `navigator.locks` al arrancar. */
  lockManager?: LockManagerLike | null
  /** `null` desactiva el canal; `undefined` usa `globalThis.BroadcastChannel` al arrancar. */
  broadcastChannelFactory?: BroadcastChannelFactory | null
  lockName?: string
  channelName?: string
}

export interface ProjectLock {
  getState(): ProjectLockState
  subscribe(listener: (state: ProjectLockState) => void): () => void
  start(): Promise<ProjectLockState>
  takeControl(): Promise<ProjectLockState>
  release(): Promise<void>
  dispose(): Promise<void>
}

interface Deferred<T> {
  promise: Promise<T>
  resolve(value: T): void
}

function createDeferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void
  const promise = new Promise<T>(res => {
    resolve = res
  })
  return { promise, resolve }
}

function randomSenderId(): string {
  const bytes = new Uint8Array(4)
  const source = globalThis.crypto
  if (source != null && typeof source.getRandomValues === 'function') source.getRandomValues(bytes)
  else for (let index = 0; index < bytes.length; index += 1) bytes[index] = Math.floor(Math.random() * 256)
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')
}

function resolveDefaultLockManager(): LockManagerLike | null {
  const navigatorValue = (globalThis as { navigator?: { locks?: unknown } }).navigator
  const locks = navigatorValue?.locks
  return locks == null ? null : (locks as LockManagerLike)
}

function defaultBroadcastChannelFactory(): BroadcastChannelFactory | null {
  const ctor = (globalThis as { BroadcastChannel?: new (name: string) => BroadcastChannelLike }).BroadcastChannel
  if (typeof ctor !== 'function') return null
  return (name: string) => {
    try {
      return new ctor(name)
    } catch {
      return null
    }
  }
}

export function createProjectLock(options: ProjectLockOptions = {}): ProjectLock {
  const lockName = options.lockName ?? PROJECT_LOCK_NAME
  const channelName = options.channelName ?? PROJECT_LOCK_CHANNEL
  const senderId = randomSenderId()

  let state: ProjectLockState = {
    status: 'read-only',
    readOnly: true,
    backend: 'none',
    notice: null,
  }
  let manager: LockManagerLike | null = null
  let channel: BroadcastChannelLike | null = null
  let backend: ProjectLockBackend = 'none'
  let activeHold: Deferred<void> | null = null
  let startPromise: Promise<ProjectLockState> | null = null
  let takeControlPromise: Promise<ProjectLockState> | null = null
  let disposed = false
  const listeners = new Set<(next: ProjectLockState) => void>()

  function emit(): void {
    for (const listener of listeners) listener(state)
  }

  function setState(next: ProjectLockState): void {
    state = next
    emit()
  }

  function post(message: Record<string, unknown>): void {
    if (channel == null) return
    try {
      channel.postMessage(message)
    } catch {
      // Un canal cerrado o bloqueado no puede romper el arranque ni el control.
    }
  }

  function releaseActiveHold(): void {
    const hold = activeHold
    activeHold = null
    if (hold != null) hold.resolve()
  }

  function relinquish(): void {
    if (state.status !== 'writer' || backend !== 'web-locks') return
    setState({ status: 'read-only', readOnly: true, backend: 'web-locks', notice: null })
    releaseActiveHold()
    post({ type: 'released', senderId })
  }

  function handleChannelMessage(event: BroadcastChannelMessageEvent): void {
    const data = event?.data as { type?: unknown; senderId?: unknown } | null
    if (data == null || typeof data !== 'object' || data.senderId === senderId) return
    if (data.type === 'release-request') {
      // La dueña suelta el lock para que «Tomar control» pueda adquirirlo.
      relinquish()
    }
  }

  function attachChannel(): void {
    const configured = options.broadcastChannelFactory
    const factory = configured !== undefined
      ? configured
      : defaultBroadcastChannelFactory()
    if (factory == null) return
    try {
      channel = factory(channelName)
    } catch {
      channel = null
    }
    if (channel != null) {
      try {
        channel.addEventListener('message', handleChannelMessage)
      } catch {
        // Un canal que no permite suscriptores no impide continuar.
      }
    }
  }

  function detachChannel(): void {
    if (channel == null) return
    try {
      channel.removeEventListener('message', handleChannelMessage)
    } catch {
      // El canal ya puede estar cerrado.
    }
    try {
      channel.close()
    } catch {
      // Cerrar dos veces no es un error para el llamador.
    }
    channel = null
  }

  function requestExclusive(ifAvailable: boolean): Promise<boolean> {
    if (manager == null) return Promise.resolve(false)
    const activeManager = manager
    return new Promise<boolean>(resolve => {
      let settled = false
      const finish = (value: boolean) => {
        if (settled) return
        settled = true
        resolve(value)
      }

      let requestPromise: Promise<unknown>
      try {
        const requestOptions: LockOptionsLike = ifAvailable
          ? { mode: 'exclusive', ifAvailable: true }
          : { mode: 'exclusive' }
        requestPromise = activeManager.request(lockName, requestOptions, lock => {
          if (lock == null) {
            finish(false)
            return undefined
          }
          const hold = createDeferred<void>()
          activeHold = hold
          finish(true)
          return hold.promise.then(() => {
            if (activeHold === hold) activeHold = null
          })
        })
      } catch {
        finish(false)
        return
      }
      if (requestPromise != null && typeof requestPromise.catch === 'function') {
        requestPromise.catch(() => {
          finish(false)
        })
      }
    })
  }

  function start(): Promise<ProjectLockState> {
    if (startPromise != null) return startPromise
    startPromise = (async () => {
      attachChannel()

      manager = options.lockManager !== undefined
        ? options.lockManager
        : resolveDefaultLockManager()

      if (manager == null) {
        backend = channel != null ? 'broadcast-channel' : 'none'
        setState({ status: 'fallback', readOnly: false, backend, notice: FALLBACK_NOTICE })
        post({ type: 'fallback-notice', senderId, message: FALLBACK_NOTICE })
        return state
      }

      backend = 'web-locks'
      const granted = await requestExclusive(true)
      if (granted) {
        setState({ status: 'writer', readOnly: false, backend: 'web-locks', notice: null })
      } else {
        setState({ status: 'read-only', readOnly: true, backend: 'web-locks', notice: null })
      }
      return state
    })()
    return startPromise
  }

  async function takeControl(): Promise<ProjectLockState> {
    if (startPromise == null) await start()
    if (state.status !== 'read-only' || manager == null) return state
    if (takeControlPromise != null) return takeControlPromise

    takeControlPromise = (async () => {
      // Pide a la pestaña dueña que suelte y luego espera en la cola del lock.
      post({ type: 'release-request', senderId })
      const granted = await requestExclusive(false)
      if (granted) {
        setState({ status: 'writer', readOnly: false, backend: 'web-locks', notice: null })
      }
      return state
    })()

    try {
      return await takeControlPromise
    } finally {
      takeControlPromise = null
    }
  }

  async function release(): Promise<void> {
    relinquish()
    await Promise.resolve()
  }

  async function dispose(): Promise<void> {
    if (disposed) return
    disposed = true
    if (activeHold != null) {
      if (state.status === 'writer' && backend === 'web-locks') {
        setState({ status: 'read-only', readOnly: true, backend: 'web-locks', notice: null })
      }
      releaseActiveHold()
    }
    detachChannel()
    listeners.clear()
    await Promise.resolve()
  }

  return {
    getState() {
      return state
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    start,
    takeControl,
    release,
    dispose,
  }
}
