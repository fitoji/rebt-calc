import assert from 'node:assert/strict'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import {
  CALCULATOR_INPUTS_STORAGE_KEY,
  CALCULATOR_SNAPSHOT_VERSION,
} from '../lib/calculator-storage.ts'
import { openDatabase } from '../lib/projects-db.ts'
import { createMemoryProjectStore } from '../lib/project-store.ts'
import {
  createEmptyProjectInputs,
  createProjectsSession,
} from '../components/use-projects.ts'

const locateWasm = () => fileURLToPath(new URL('../node_modules/sql.js/dist/sql-wasm.wasm', import.meta.url))
const EXAMPLES_OFFERED_KEY = 'examples_offered'

const sampleInputs = {
  housing: [{ id: 'a1b2c3d4', level: 'Básica', power: 5750, homes: 1, area: 90 }],
  locals: [],
  garages: [],
  elevators: [],
  motors: [],
  otherLoads: [],
  parking: 0,
  irveOption: 1,
}

const EXAMPLE_NAMES = [
  'Vivienda unifamiliar aislada',
  'Edificio Colón 24 · 11 viviendas',
  'Comunidad Rambla Nova · garaje + IRVE',
  'Nave industrial Polígon Nord · 6 locales',
]
const ACTIVE_EXAMPLE_NAME = 'Edificio Colón 24 · 11 viviendas'

function createMemoryStorage(entries = {}) {
  const values = new Map(Object.entries(entries))
  return {
    getItem(key) {
      return values.get(key) ?? null
    },
    setItem(key, value) {
      values.set(key, String(value))
    },
    removeItem(key) {
      values.delete(key)
    },
  }
}

function createCountingStore(initial = null) {
  const inner = createMemoryProjectStore(initial)
  let saveCount = 0
  return {
    store: {
      async loadBytes() {
        return inner.loadBytes()
      },
      async saveBytes(bytes) {
        saveCount += 1
        await inner.saveBytes(bytes)
      },
      async loadBackupBytes() {
        return inner.loadBackupBytes?.() ?? null
      },
      async saveBackupBytes(bytes) {
        await inner.saveBackupBytes?.(bytes)
      },
    },
    loadBytes: () => inner.loadBytes(),
    get saveCount() {
      return saveCount
    },
  }
}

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
  }
}

function createBroadcastBus() {
  const channels = new Set()
  return {
    factory(name) {
      const listeners = new Set()
      const channel = {
        name,
        postMessage(message) {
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
    },
  }
}

function baseOptions(overrides = {}) {
  return {
    store: createMemoryProjectStore(),
    storage: createMemoryStorage(),
    locateWasm,
    lockManager: createFakeLockManager(),
    broadcastChannelFactory: createBroadcastBus().factory,
    ...overrides,
  }
}

async function readMeta(store, key) {
  const bytes = await store.loadBytes()
  if (bytes == null) return null
  const db = await openDatabase(bytes, locateWasm)
  try {
    return db.getMeta(key)
  } finally {
    db.close()
  }
}

test('una base vacía sin bandera queda indecisa: sin proyecto blanco y sin persistir nada', async () => {
  const bundle = createCountingStore()
  const session = createProjectsSession(baseOptions({ store: bundle.store }))
  try {
    await session.start()
    const state = session.getState()
    assert.equal(state.loaded, true)
    assert.equal(state.needsExamplesChoice, true)
    assert.deepEqual(state.projects, [])
    assert.equal(state.activeProjectId, null)
    assert.equal(state.activeProject, null)
    assert.equal(bundle.saveCount, 0, 'mientras se decide no se persiste nada')
    assert.equal(await bundle.loadBytes(), null)
  } finally {
    await session.dispose()
  }
})

test('seedExamples siembra los cuatro ejemplos, activa el #2, persiste una vez y es idempotente', async () => {
  const bundle = createCountingStore()
  const session = createProjectsSession(baseOptions({ store: bundle.store }))
  let activeId
  try {
    await session.start()
    assert.equal(session.getState().needsExamplesChoice, true)

    await session.seedExamples()
    const state = session.getState()
    assert.equal(state.needsExamplesChoice, false)
    assert.deepEqual(state.projects.map(project => project.name), EXAMPLE_NAMES)
    assert.equal(state.activeProject.name, ACTIVE_EXAMPLE_NAME)
    activeId = state.activeProjectId
    assert.ok(activeId)
    assert.equal(state.activeProject.documentationSnapshot, null)
    assert.equal(bundle.saveCount, 1, 'los cuatro ejemplos se persisten en una sola escritura')
    assert.equal(await readMeta(bundle.store, EXAMPLES_OFFERED_KEY), '1')

    await session.seedExamples()
    assert.equal(session.getState().projects.length, 4, 'una segunda llamada no duplica')
    assert.equal(bundle.saveCount, 1)
  } finally {
    await session.dispose()
  }

  const reloaded = createProjectsSession(baseOptions({ store: bundle.store }))
  try {
    await reloaded.start()
    const state = reloaded.getState()
    assert.equal(state.needsExamplesChoice, false)
    assert.deepEqual(state.projects.map(project => project.name), EXAMPLE_NAMES)
    assert.equal(state.activeProjectId, activeId)
    assert.equal(state.activeProject.name, ACTIVE_EXAMPLE_NAME)
  } finally {
    await reloaded.dispose()
  }
})

test('dismissExamples crea el proyecto blanco, marca la bandera y al reabrir no vuelve a ofrecer', async () => {
  const bundle = createCountingStore()
  const session = createProjectsSession(baseOptions({ store: bundle.store }))
  let blankId
  try {
    await session.start()
    assert.equal(session.getState().needsExamplesChoice, true)

    await session.dismissExamples()
    const state = session.getState()
    assert.equal(state.needsExamplesChoice, false)
    assert.equal(state.projects.length, 1)
    assert.equal(state.projects[0].name, 'Proyecto 1')
    assert.equal(state.activeProjectId, state.projects[0].id)
    assert.equal(state.activeProject.projectInfo, null)
    assert.equal(state.activeProject.documentationSnapshot, null)
    assert.deepEqual(state.activeProject.payload, createEmptyProjectInputs())
    blankId = state.activeProjectId
    assert.equal(bundle.saveCount, 1)
    assert.equal(await readMeta(bundle.store, EXAMPLES_OFFERED_KEY), '1')

    await session.dismissExamples()
    assert.equal(session.getState().projects.length, 1, 'una segunda llamada no crea otra fila')
    assert.equal(bundle.saveCount, 1)
  } finally {
    await session.dispose()
  }

  const savesBeforeReload = bundle.saveCount
  const reloaded = createProjectsSession(baseOptions({ store: bundle.store }))
  try {
    await reloaded.start()
    const state = reloaded.getState()
    assert.equal(state.needsExamplesChoice, false)
    assert.equal(state.projects.length, 1)
    assert.equal(state.projects[0].id, blankId)
    assert.equal(state.projects[0].name, 'Proyecto 1')
    assert.equal(bundle.saveCount, savesBeforeReload, 'reabrir con la bandera no persiste nada nuevo')
  } finally {
    await reloaded.dispose()
  }
})

test('una base con proyectos y sin bandera se considera ofrecida y persiste la bandera al arrancar', async () => {
  const db = await openDatabase(null, locateWasm)
  let bytes
  try {
    db.createProject({
      name: 'Proyecto existente',
      payload: sampleInputs,
      projectInfo: null,
      documentationSnapshot: null,
    })
    bytes = db.exportBytes()
  } finally {
    db.close()
  }

  const bundle = createCountingStore(bytes)
  const session = createProjectsSession(baseOptions({ store: bundle.store }))
  try {
    await session.start()
    const state = session.getState()
    assert.equal(state.needsExamplesChoice, false)
    assert.deepEqual(state.projects.map(project => project.name), ['Proyecto existente'])
    assert.equal(state.activeProject.name, 'Proyecto existente')
    assert.equal(await readMeta(bundle.store, EXAMPLES_OFFERED_KEY), '1')
  } finally {
    await session.dispose()
  }
})

test('la migración legacy crea su proyecto sin ofrecer ejemplos y marca la bandera', async () => {
  const storage = createMemoryStorage({
    [CALCULATOR_INPUTS_STORAGE_KEY]: JSON.stringify({ version: CALCULATOR_SNAPSHOT_VERSION, ...sampleInputs }),
  })
  const bundle = createCountingStore()
  const session = createProjectsSession(baseOptions({ store: bundle.store, storage }))
  try {
    await session.start()
    const state = session.getState()
    assert.equal(state.needsExamplesChoice, false)
    assert.equal(state.projects.length, 1)
    assert.equal(state.projects[0].name, 'Proyecto 1')
    assert.deepEqual(state.activeProject.payload, sampleInputs)
    assert.equal(await readMeta(bundle.store, EXAMPLES_OFFERED_KEY), '1')
  } finally {
    await session.dispose()
  }
})

test('importar un .db con proyectos sin bandera no ofrece ejemplos y marca examples_offered', async () => {
  const source = await openDatabase(null, locateWasm)
  let importedBytes
  try {
    source.createProject({
      name: 'Proyecto importado',
      payload: sampleInputs,
      projectInfo: null,
      documentationSnapshot: null,
    })
    importedBytes = source.exportBytes()
  } finally {
    source.close()
  }

  const bundle = createCountingStore()
  const session = createProjectsSession(baseOptions({ store: bundle.store }))
  try {
    await session.start()
    assert.equal(session.getState().needsExamplesChoice, true)

    assert.equal(await session.importDatabase(importedBytes), true)
    const state = session.getState()
    assert.equal(state.needsExamplesChoice, false)
    assert.deepEqual(state.projects.map(project => project.name), ['Proyecto importado'])
    assert.equal(await readMeta(bundle.store, EXAMPLES_OFFERED_KEY), '1')
  } finally {
    await session.dispose()
  }
})

test('sin IndexedDB el fallback nunca pide elegir ejemplos y seed/dismiss no lanzan', async () => {
  const reason = 'IndexedDB no está disponible en este navegador.'
  const failingStore = {
    async loadBytes() {
      throw new Error(reason)
    },
    async saveBytes() {
      throw new Error(reason)
    },
  }
  const session = createProjectsSession(baseOptions({
    store: failingStore,
    lockManager: null,
    broadcastChannelFactory: null,
  }))
  try {
    await session.start()
    const state = session.getState()
    assert.equal(state.fallback.active, true)
    assert.equal(state.needsExamplesChoice, false)
    assert.deepEqual(state.projects, [])
    assert.equal(state.activeProject, null)

    assert.equal(await session.seedExamples(), 0, 'sin base no crea nada')
    await session.dismissExamples()
    assert.equal(session.getState().needsExamplesChoice, false)
    assert.deepEqual(session.getState().projects, [])
  } finally {
    await session.dispose()
  }
})

test('en solo lectura seedExamples y dismissExamples no escriben ni cambian el estado', async () => {
  const manager = createFakeLockManager()
  const bus = createBroadcastBus()
  const bundle = createCountingStore()
  const writer = createProjectsSession(baseOptions({
    store: bundle.store,
    lockManager: manager,
    broadcastChannelFactory: bus.factory,
  }))
  const reader = createProjectsSession(baseOptions({
    store: bundle.store,
    lockManager: manager,
    broadcastChannelFactory: bus.factory,
  }))

  try {
    await writer.start()
    await reader.start()
    const readState = reader.getState()
    assert.equal(readState.readOnly, true)
    assert.equal(readState.needsExamplesChoice, true)
    assert.deepEqual(readState.projects, [])

    assert.equal(await reader.seedExamples(), 0, 'en solo lectura devuelve 0')
    await reader.dismissExamples()
    assert.equal(reader.getState().needsExamplesChoice, true)
    assert.deepEqual(reader.getState().projects, [])
    assert.equal(bundle.saveCount, 0)
    assert.equal(await bundle.loadBytes(), null)

    await writer.dismissExamples()
    assert.equal(writer.getState().needsExamplesChoice, false)
    assert.equal(writer.getState().projects.length, 1)
  } finally {
    await reader.dispose()
    await writer.dispose()
  }
})

test('seedExamples se puede repetir tras dismissExamples: crea los 4, activa el #2 y devuelve 4', async () => {
  const bundle = createCountingStore()
  const session = createProjectsSession(baseOptions({ store: bundle.store }))
  try {
    await session.start()
    await session.dismissExamples()
    const savesAfterDismiss = bundle.saveCount
    assert.equal(savesAfterDismiss, 1)

    const created = await session.seedExamples()
    assert.equal(created, 4)
    const state = session.getState()
    assert.equal(state.needsExamplesChoice, false)
    const names = state.projects.map(project => project.name)
    assert.ok(names.includes('Proyecto 1'), 'conserva el proyecto blanco existente')
    for (const name of EXAMPLE_NAMES) {
      assert.equal(names.filter(candidate => candidate === name).length, 1, `crea una sola vez «${name}»`)
    }
    assert.equal(state.activeProject.name, ACTIVE_EXAMPLE_NAME, 'activa Edificio Colón 24')
    assert.equal(bundle.saveCount, savesAfterDismiss + 1, 'una sola persistencia para los 4')
    assert.equal(await readMeta(bundle.store, EXAMPLES_OFFERED_KEY), '1')
  } finally {
    await session.dispose()
  }
})

test('seedExamples solo crea los ejemplos que faltan por nombre y nunca duplica', async () => {
  const bundle = createCountingStore()
  const session = createProjectsSession(baseOptions({ store: bundle.store }))
  try {
    await session.start()
    assert.equal(await session.seedExamples(), 4)
    const byName = name => session.getState().projects.find(project => project.name === name)

    // Borra el #2 y la nave: faltan exactamente dos.
    assert.equal(await session.deleteProject(byName(ACTIVE_EXAMPLE_NAME).id), true)
    assert.equal(await session.deleteProject(byName(EXAMPLE_NAMES[3]).id), true)
    const savesAfterDeletes = bundle.saveCount

    const created = await session.seedExamples()
    assert.equal(created, 2)
    const names = session.getState().projects.map(project => project.name)
    assert.equal(new Set(names).size, names.length, 'sin duplicados')
    for (const name of EXAMPLE_NAMES) {
      assert.equal(names.filter(candidate => candidate === name).length, 1, `incluye una sola vez «${name}»`)
    }
    assert.equal(session.getState().activeProject.name, ACTIVE_EXAMPLE_NAME, 'el #2 creado queda activo')
    assert.equal(bundle.saveCount, savesAfterDeletes + 1, 'una sola persistencia para los que faltaban')
  } finally {
    await session.dispose()
  }
})

test('seedExamples conserva el activo si el #2 ya estaba y no toca los proyectos propios', async () => {
  const bundle = createCountingStore()
  const session = createProjectsSession(baseOptions({ store: bundle.store }))
  try {
    await session.start()
    await session.dismissExamples()
    const own = await session.createProject('Mi proyecto propio', { payload: sampleInputs })
    assert.ok(own)
    assert.equal(await session.seedExamples(), 4)
    assert.equal(await session.setActiveProject(own.id), true)
    const comun = session.getState().projects.find(project => project.name === EXAMPLE_NAMES[2])
    assert.equal(await session.deleteProject(comun.id), true)
    const savesBefore = bundle.saveCount

    const created = await session.seedExamples()
    assert.equal(created, 1)
    const state = session.getState()
    assert.equal(state.activeProject.name, 'Mi proyecto propio', 'mantiene el activo si el #2 no se creó ahora')
    assert.deepEqual(state.activeProject.payload, sampleInputs, 'el proyecto propio no se modifica')
    assert.equal(state.projects.filter(project => project.name === 'Mi proyecto propio').length, 1)
    assert.equal(state.projects.filter(project => project.name === EXAMPLE_NAMES[2]).length, 1)
    assert.equal(bundle.saveCount, savesBefore + 1)
  } finally {
    await session.dispose()
  }
})

test('seedExamples con los cuatro ejemplos devuelve 0 sin persistir ni cambiar los bytes', async () => {
  const bundle = createCountingStore()
  const session = createProjectsSession(baseOptions({ store: bundle.store }))
  try {
    await session.start()
    assert.equal(await session.seedExamples(), 4)
    const savesBefore = bundle.saveCount
    const bytesBefore = await bundle.loadBytes()

    assert.equal(await session.seedExamples(), 0)
    assert.equal(bundle.saveCount, savesBefore, 'no llama a saveBytes')
    assert.deepEqual(await bundle.loadBytes(), bytesBefore, 'los bytes de la base no cambian')
    assert.equal(session.getState().projects.length, 4)
  } finally {
    await session.dispose()
  }
})
