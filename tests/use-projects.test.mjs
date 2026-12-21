import assert from 'node:assert/strict'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import {
  CALCULATOR_INPUTS_STORAGE_KEY,
  CALCULATOR_SNAPSHOT_VERSION,
  DOCUMENTATION_SNAPSHOT_STORAGE_KEY,
} from '../lib/calculator-storage.ts'
import { createMemoryProjectStore } from '../lib/project-store.ts'
import { createProjectsSession } from '../components/use-projects.ts'

const locateWasm = () => fileURLToPath(new URL('../node_modules/sql.js/dist/sql-wasm.wasm', import.meta.url))

const sampleInputs = {
  housing: [{ id: 'a1b2c3d4', level: 'Básica', power: 5750, homes: 1, area: 90 }],
  locals: [{ id: 'b1c2d3e4', name: 'Local 1', type: 'Comercial/oficina', area: 40, real: 0 }],
  garages: [{ id: 'c1d2e3f4', name: 'Garaje 1', ventilation: 'Forzada', area: 120, plazas: 12 }],
  elevators: [{ name: 'Ascensor 1', ita: 'ITA-1', power: 4000, unit: 'W' }],
  motors: [{ name: 'Motor 1', power: 2, unit: 'CV' }],
  otherLoads: [{ name: 'Alumbrado', power: 500 }],
  lighting: [
    { id: 'portal', area: 30, lamp: 'Fluorescencia/LED', power: 0 },
    { id: 'stair', area: 20, lamp: 'Incandescencia', power: 0 },
    { id: 'known', area: 0, lamp: 'Fluorescencia/LED', power: 1500 },
  ],
  parking: 12,
  irveOption: 2,
}

const sampleProjectInfo = {
  companyName: 'Instalaciones Ejemplo S.L.',
  companyNif: 'B12345678',
  companyAddress: 'Calle Mayor 1',
  workAddress: 'Avenida Obra 2',
  phone: '600000000',
  email: 'info@ejemplo.test',
  installerNumber: 'INST-123',
  logo: '',
  titularName: 'Titular Ejemplo',
  uso: 'Vivienda',
  addressCity: 'Madrid',
  addressPostalCode: '28001',
  floors: '',
  installType: 'Interior',
  distributorName: 'Distribuidora Ejemplo',
}

const sampleSnapshot = {
  totalW: 12000,
  homes: 3,
  localPowers: [4000],
  localTypes: ['Comercial/oficina'],
  garages: [{ name: 'Garaje 1', ventilation: 'Forzada', plazas: 12 }],
  irvePowerW: 7400,
  cgpCount: 2,
  hasLiftingMachines: true,
}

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

test('las acciones persisten bytes y sobreviven a una recarga desde el almacén', async () => {
  const store = createMemoryProjectStore()
  const options = baseOptions({ store })
  const session = createProjectsSession(options)
  let created
  try {
    await session.start()
    assert.equal(session.getState().needsExamplesChoice, true, 'una base vacía espera la elección de ejemplos')
    await session.dismissExamples()
    const initial = session.getState()
    assert.equal(initial.loaded, true)
    assert.equal(initial.readOnly, false)
    assert.equal(initial.lock.status, 'writer')
    assert.equal(initial.needsExamplesChoice, false)
    assert.equal(initial.projects.length, 1)
    assert.equal(initial.projects[0].name, 'Proyecto 1')
    assert.equal(initial.activeProject.id, initial.activeProjectId)

    created = await session.createProject('Proyecto A', {
      payload: sampleInputs,
      projectInfo: sampleProjectInfo,
      documentationSnapshot: sampleSnapshot,
    })
    assert.ok(created?.id)
    assert.deepEqual(created.payload, sampleInputs)
    assert.deepEqual(created.projectInfo, sampleProjectInfo)
    assert.deepEqual(created.documentationSnapshot, sampleSnapshot)
    assert.equal(session.getState().projects.length, 2)

    assert.equal(await session.setActiveProject(created.id), true)
    assert.equal(session.getState().activeProjectId, created.id)
    assert.deepEqual(session.getState().activeProject.payload, sampleInputs)

    const renamed = await session.renameProject(created.id, 'Proyecto B')
    assert.equal(renamed.name, 'Proyecto B')
    assert.equal(session.getState().activeProject.name, 'Proyecto B')

    const copy = await session.duplicateProject(created.id)
    assert.equal(copy.name, 'Proyecto B (copia)')
    assert.equal(session.getState().projects.length, 3)

    assert.equal(await session.renameProject('missing', 'Nada'), null)
    assert.equal(await session.duplicateProject('missing'), null)
    assert.equal(await session.setActiveProject('missing'), false)
    assert.equal(await session.deleteProject('missing'), false)

    assert.ok((await store.loadBytes()) instanceof Uint8Array)
  } finally {
    await session.dispose()
  }

  const reloaded = createProjectsSession(baseOptions({ store }))
  try {
    await reloaded.start()
    const state = reloaded.getState()
    assert.deepEqual(state.projects.map(project => project.name), ['Proyecto 1', 'Proyecto B', 'Proyecto B (copia)'])
    assert.equal(state.activeProjectId, created.id)
    assert.deepEqual(state.activeProject.payload, sampleInputs)
    assert.deepEqual(state.activeProject.projectInfo, sampleProjectInfo)
    assert.deepEqual(state.activeProject.documentationSnapshot, sampleSnapshot)
  } finally {
    await reloaded.dispose()
  }
})

test('eliminar el último proyecto deja uno nuevo vacío persistido (nunca lista vacía)', async () => {
  const store = createMemoryProjectStore()
  const session = createProjectsSession(baseOptions({ store }))
  let previousId
  try {
    await session.start()
    await session.dismissExamples()
    previousId = session.getState().activeProjectId
    assert.equal(await session.deleteProject(previousId), true)

    const state = session.getState()
    assert.equal(state.projects.length, 1)
    assert.notEqual(state.projects[0].id, previousId)
    assert.equal(state.projects[0].name, 'Proyecto 1')
    assert.equal(state.activeProjectId, state.projects[0].id)
    assert.deepEqual(state.activeProject.payload, {
      housing: [],
      locals: [],
      garages: [],
      elevators: [],
      motors: [],
      otherLoads: [],
      parking: 0,
      irveOption: 1,
    })
  } finally {
    await session.dispose()
  }

  const reloaded = createProjectsSession(baseOptions({ store }))
  try {
    await reloaded.start()
    assert.equal(reloaded.getState().projects.length, 1)
    assert.notEqual(reloaded.getState().projects[0].id, previousId)
  } finally {
    await reloaded.dispose()
  }
})

test('corre la migración one-shot con el almacenamiento inyectado y persiste el resultado', async () => {
  const store = createMemoryProjectStore()
  const storage = createMemoryStorage({
    [CALCULATOR_INPUTS_STORAGE_KEY]: JSON.stringify({ version: CALCULATOR_SNAPSHOT_VERSION, ...sampleInputs }),
    'electrocalc-project-info': JSON.stringify(sampleProjectInfo),
    [DOCUMENTATION_SNAPSHOT_STORAGE_KEY]: JSON.stringify({ version: 1, ...sampleSnapshot }),
  })
  const session = createProjectsSession(baseOptions({ store, storage }))
  try {
    await session.start()
    const state = session.getState()
    assert.equal(state.projects.length, 1)
    assert.equal(state.projects[0].name, 'Proyecto 1')
    assert.deepEqual(state.activeProject.payload, sampleInputs)
    assert.deepEqual(state.activeProject.projectInfo, sampleProjectInfo)
    assert.deepEqual(state.activeProject.documentationSnapshot, sampleSnapshot)
  } finally {
    await session.dispose()
  }

  const reloaded = createProjectsSession(baseOptions({ store, storage }))
  try {
    await reloaded.start()
    assert.equal(reloaded.getState().projects.length, 1)
    assert.equal(reloaded.getState().projects[0].name, 'Proyecto 1')
  } finally {
    await reloaded.dispose()
  }
})

test('el lock marca solo lectura, bloquea acciones y Tomar control reabre y devuelve la escritura', async () => {
  const manager = createFakeLockManager()
  const bus = createBroadcastBus()
  const store = createMemoryProjectStore()
  const storage = createMemoryStorage()
  const writer = createProjectsSession(baseOptions({ store, storage, lockManager: manager, broadcastChannelFactory: bus.factory }))
  const reader = createProjectsSession(baseOptions({ store, storage, lockManager: manager, broadcastChannelFactory: bus.factory }))

  try {
    await writer.start()
    assert.equal(writer.getState().lock.status, 'writer')
    const created = await writer.createProject('Proyecto W', { payload: sampleInputs })
    assert.ok(created?.id)

    await reader.start()
    const readState = reader.getState()
    assert.equal(readState.loaded, true)
    assert.equal(readState.lock.status, 'read-only')
    assert.equal(readState.readOnly, true)
    assert.equal(readState.projects.some(project => project.name === 'Proyecto W'), true)

    const bytesBefore = await store.loadBytes()
    assert.equal(await reader.createProject('Proyecto R'), null)
    assert.equal(await reader.renameProject(created.id, 'Otro'), null)
    assert.equal(await reader.duplicateProject(created.id), null)
    assert.equal(await reader.deleteProject(created.id), false)
    assert.equal(await reader.setActiveProject(created.id), false)
    assert.deepEqual(await store.loadBytes(), bytesBefore)
    assert.equal(writer.getState().readOnly, false)

    await reader.takeControl()
    const afterTake = reader.getState()
    assert.equal(afterTake.lock.status, 'writer')
    assert.equal(afterTake.readOnly, false)
    assert.equal(afterTake.projects.some(project => project.name === 'Proyecto W'), true)
    assert.equal(writer.getState().lock.status, 'read-only')
    assert.equal(writer.getState().readOnly, true)

    assert.ok(await reader.createProject('Proyecto R'))
    assert.equal(await writer.createProject('Proyecto W2'), null)
    assert.notDeepEqual(await store.loadBytes(), bytesBefore)
  } finally {
    await reader.dispose()
    await writer.dispose()
  }
})

test('sin IndexedDB informa el fallback y las acciones no lanzan', async () => {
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
    assert.equal(state.loaded, true)
    assert.equal(state.loading, false)
    assert.equal(state.fallback.active, true)
    assert.equal(state.fallback.reason, reason)
    assert.deepEqual(state.projects, [])
    assert.equal(state.activeProjectId, null)
    assert.equal(state.activeProject, null)

    assert.equal(await session.createProject('Proyecto X'), null)
    assert.equal(await session.renameProject('missing', 'Y'), null)
    assert.equal(await session.duplicateProject('missing'), null)
    assert.equal(await session.deleteProject('missing'), false)
    assert.equal(await session.setActiveProject('missing'), false)
    await session.takeControl()
  } finally {
    await session.dispose()
  }
})
