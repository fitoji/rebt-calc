import assert from 'node:assert/strict'
import test from 'node:test'
import {
  FALLBACK_NOTICE,
  PROJECT_LOCK_CHANNEL,
  PROJECT_LOCK_NAME,
  createProjectLock,
} from '../lib/project-lock.ts'

function createFakeLockManager() {
  const resources = new Map()

  function resource(name) {
    let value = resources.get(name)
    if (value == null) {
      value = { held: false, queue: [] }
      resources.set(name, value)
    }
    return value
  }

  function processQueue(name) {
    const slot = resource(name)
    if (slot.held) return
    const next = slot.queue.shift()
    if (next != null) grant(name, next)
  }

  function grant(name, entry) {
    const slot = resource(name)
    slot.held = true
    const lock = { name, mode: entry.options?.mode ?? 'exclusive' }
    let result
    try {
      result = entry.callback(lock)
    } catch (error) {
      slot.held = false
      entry.reject(error)
      processQueue(name)
      return
    }
    Promise.resolve(result).then(
      value => {
        slot.held = false
        entry.resolve(value)
        processQueue(name)
      },
      error => {
        slot.held = false
        entry.reject(error)
        processQueue(name)
      },
    )
  }

  return {
    request(name, options, callback) {
      return new Promise((resolve, reject) => {
        const slot = resource(name)
        const entry = { options, callback, resolve, reject }
        if (!slot.held) {
          grant(name, entry)
          return
        }
        if (options?.ifAvailable) {
          try {
            Promise.resolve(callback(null)).then(resolve, reject)
          } catch (error) {
            reject(error)
          }
          return
        }
        slot.queue.push(entry)
      })
    },
    isHeld(name) {
      return resource(name).held
    },
    pending(name) {
      return resource(name).queue.length
    },
  }
}

function createBroadcastBus() {
  const channels = new Set()
  const posted = []

  function factory(name) {
    const listeners = new Set()
    const channel = {
      name,
      postMessage(message) {
        posted.push({ channel: name, message })
        for (const other of channels) {
          if (other === channel || other.name !== name) continue
          queueMicrotask(() => {
            for (const listener of other.listeners) listener({ data: message })
          })
        }
      },
      addEventListener(type, listener) {
        if (type === 'message') listeners.add(listener)
      },
      removeEventListener(type, listener) {
        if (type === 'message') listeners.delete(listener)
      },
      close() {
        channels.delete(channel)
        listeners.clear()
      },
      listeners,
    }
    channels.add(channel)
    return channel
  }

  return { factory, posted, channels }
}

test('el primer solicitante obtiene el lock exclusivo y el segundo arranca en solo lectura', async () => {
  const manager = createFakeLockManager()
  const bus = createBroadcastBus()
  const first = createProjectLock({ lockManager: manager, broadcastChannelFactory: bus.factory })
  const second = createProjectLock({ lockManager: manager, broadcastChannelFactory: bus.factory })

  try {
    const firstState = await first.start()
    assert.equal(firstState.status, 'writer')
    assert.equal(firstState.readOnly, false)
    assert.equal(firstState.backend, 'web-locks')
    assert.equal(manager.isHeld(PROJECT_LOCK_NAME), true)

    const secondState = await second.start()
    assert.equal(secondState.status, 'read-only')
    assert.equal(secondState.readOnly, true)
    assert.equal(secondState.backend, 'web-locks')
    assert.equal(manager.isHeld(PROJECT_LOCK_NAME), true)
    assert.equal(manager.pending(PROJECT_LOCK_NAME), 0)
  } finally {
    await second.dispose()
    await first.dispose()
  }
})

test('Tomar control pide a la dueña que suelte y la nueva pestaña recibe el lock', async () => {
  const manager = createFakeLockManager()
  const bus = createBroadcastBus()
  const owner = createProjectLock({ lockManager: manager, broadcastChannelFactory: bus.factory })
  const contender = createProjectLock({ lockManager: manager, broadcastChannelFactory: bus.factory })
  const observer = createProjectLock({ lockManager: manager, broadcastChannelFactory: bus.factory })
  const ownerStates = []
  owner.subscribe(state => ownerStates.push(state))

  try {
    assert.equal((await owner.start()).status, 'writer')
    assert.equal((await contender.start()).status, 'read-only')

    const taken = await contender.takeControl()
    assert.equal(taken.status, 'writer')
    assert.equal(taken.readOnly, false)
    assert.equal(manager.isHeld(PROJECT_LOCK_NAME), true)
    assert.equal(manager.pending(PROJECT_LOCK_NAME), 0)

    assert.equal(owner.getState().status, 'read-only')
    assert.equal(owner.getState().readOnly, true)
    assert.equal(ownerStates.at(-1)?.readOnly, true)

    assert.equal((await observer.start()).status, 'read-only')
  } finally {
    await observer.dispose()
    await contender.dispose()
    await owner.dispose()
  }
})

test('sin navigator.locks degrada al aviso por BroadcastChannel sin lanzar', async () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  const bus = createBroadcastBus()
  try {
    Object.defineProperty(globalThis, 'navigator', { value: {}, configurable: true, enumerable: true })
    const lock = createProjectLock({ broadcastChannelFactory: bus.factory })
    const state = await lock.start()

    assert.equal(state.status, 'fallback')
    assert.equal(state.readOnly, false)
    assert.equal(state.backend, 'broadcast-channel')
    assert.equal(state.notice, FALLBACK_NOTICE)
    assert.match(state.notice, /última escritura gana/i)
    assert.equal(
      bus.posted.some(entry => entry.channel === PROJECT_LOCK_CHANNEL && entry.message?.type === 'fallback-notice'),
      true,
    )
    await lock.dispose()
  } finally {
    if (descriptor == null) delete globalThis.navigator
    else Object.defineProperty(globalThis, 'navigator', descriptor)
  }
})

test('sin BroadcastChannel tampoco lanza y reporta el fallback sin canal', async () => {
  const lock = createProjectLock({ lockManager: null, broadcastChannelFactory: null })
  try {
    const state = await lock.start()
    assert.equal(state.status, 'fallback')
    assert.equal(state.readOnly, false)
    assert.equal(state.backend, 'none')
    assert.equal(state.notice, FALLBACK_NOTICE)
  } finally {
    await lock.dispose()
  }
})

test('lee navigator.locks en tiempo de llamada y no al importar el módulo', async () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  const manager = createFakeLockManager()
  const bus = createBroadcastBus()
  try {
    Object.defineProperty(globalThis, 'navigator', {
      value: { locks: manager },
      configurable: true,
      enumerable: true,
    })
    const lock = createProjectLock({ broadcastChannelFactory: bus.factory })
    const state = await lock.start()
    assert.equal(state.status, 'writer')
    assert.equal(state.backend, 'web-locks')
    assert.equal(manager.isHeld(PROJECT_LOCK_NAME), true)
    await lock.dispose()
  } finally {
    if (descriptor == null) delete globalThis.navigator
    else Object.defineProperty(globalThis, 'navigator', descriptor)
  }
})
