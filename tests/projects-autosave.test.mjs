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
const PROJECT_INFO_KEY = 'electrocalc-project-info'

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

function projectContent({ parking = 12, companyName = sampleProjectInfo.companyName, totalW = 12000 } = {}) {
  return {
    payload: { ...sampleInputs, parking },
    projectInfo: { ...sampleProjectInfo, companyName },
    documentationSnapshot: { ...sampleSnapshot, totalW },
  }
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
    snapshot() {
      return Object.fromEntries([...values.entries()].sort(([left], [right]) => left.localeCompare(right)))
    },
  }
}

function createSpyStore(initial = null) {
  const inner = createMemoryProjectStore(initial)
  let saveCount = 0
  let failNext = null
  const store = {
    async loadBytes() {
      return inner.loadBytes()
    },
    async saveBytes(bytes) {
      saveCount += 1
      if (failNext != null) {
        const error = failNext
        failNext = null
        throw error
      }
      await inner.saveBytes(bytes)
    },
    async loadBackupBytes() {
      return inner.loadBackupBytes?.() ?? null
    },
    async saveBackupBytes(bytes) {
      await inner.saveBackupBytes?.(bytes)
    },
  }
  return {
    store,
    loadBytes: () => inner.loadBytes(),
    get saveCount() {
      return saveCount
    },
    resetSaveCount() {
      saveCount = 0
    },
    failNextSave(error) {
      failNext = error
    },
  }
}

function createFakeTimers() {
  let now = 0
  let nextId = 1
  const pending = new Map()
  return {
    setTimeout(callback, delay) {
      const id = nextId
      nextId += 1
      pending.set(id, { at: now + delay, callback })
      return id
    },
    clearTimeout(id) {
      pending.delete(id)
    },
    advance(ms) {
      now += ms
      for (;;) {
        const due = [...pending.entries()]
          .filter(([, timer]) => timer.at <= now)
          .sort((left, right) => left[1].at - right[1].at)
        if (due.length === 0) break
        const [id, timer] = due[0]
        pending.delete(id)
        timer.callback()
      }
    },
    pendingCount() {
      return pending.size
    },
  }
}

function createFakeEventTarget() {
  const listeners = new Map()
  const target = {
    visibilityState: 'visible',
    addEventListener(type, listener) {
      const set = listeners.get(type) ?? new Set()
      set.add(listener)
      listeners.set(type, set)
    },
    removeEventListener(type, listener) {
      listeners.get(type)?.delete(listener)
    },
    dispatch(type) {
      for (const listener of [...(listeners.get(type) ?? [])]) listener({ type, target })
    },
  }
  return target
}

function createExclusiveLockManager() {
  let held = false
  return {
    request(name, options, callback) {
      if (held) {
        if (options?.ifAvailable) {
          try {
            return Promise.resolve(callback(null))
          } catch (error) {
            return Promise.reject(error)
          }
        }
        return new Promise(() => {})
      }
      held = true
      const lock = { name, mode: options?.mode ?? 'exclusive' }
      let result
      try {
        result = callback(lock)
      } catch (error) {
        held = false
        return Promise.reject(error)
      }
      return Promise.resolve(result).finally(() => {
        held = false
      })
    },
  }
}

function autosaveOptions({
  spy,
  mirrorStorage,
  timers,
  doc,
  win,
  storage = null,
  lockManager = null,
  extra = {},
} = {}) {
  return {
    store: spy.store,
    storage,
    locateWasm,
    lockManager,
    broadcastChannelFactory: null,
    mirrorStorage,
    timers,
    documentTarget: doc ?? null,
    windowTarget: win ?? null,
    autosaveDelayMs: 500,
    ...extra,
  }
}

function createHarness() {
  const spy = createSpyStore()
  const mirrorStorage = createMemoryStorage()
  const timers = createFakeTimers()
  const doc = createFakeEventTarget()
  const win = createFakeEventTarget()
  return { spy, mirrorStorage, timers, doc, win }
}

const settle = () => new Promise(resolve => setImmediate(resolve))

test('debounce: varios cambios se agrupan en un solo guardado a los 500 ms con los tres slices', async () => {
  const { spy, mirrorStorage, timers, doc, win } = createHarness()
  const session = createProjectsSession(autosaveOptions({ spy, mirrorStorage, timers, doc, win }))
  try {
    await session.start()
    await session.dismissExamples()
    assert.equal(typeof session.scheduleSaveActiveProject, 'function', 'la sesión expone el guardado debounced')
    spy.resetSaveCount()

    const first = projectContent({ parking: 12 })
    const last = projectContent({ parking: 21, companyName: 'Titular final', totalW: 16000 })

    session.scheduleSaveActiveProject(first)
    assert.equal(session.getState().saveStatus.state, 'pendiente', 'un cambio programa el guardado como pendiente')
    timers.advance(200)

    session.scheduleSaveActiveProject(last)
    timers.advance(300)
    await settle()
    assert.equal(spy.saveCount, 0, 'reiniciar el debounce no guarda antes del último cambio')
    assert.equal(timers.pendingCount(), 1)

    timers.advance(200)
    await settle()
    assert.equal(spy.saveCount, 1, 'N cambios producen un solo guardado')
    const state = session.getState()
    assert.equal(state.saveStatus.state, 'guardado')
    assert.deepEqual(state.activeProject.payload, last.payload)
    assert.deepEqual(state.activeProject.projectInfo, last.projectInfo)
    assert.deepEqual(state.activeProject.documentationSnapshot, last.documentationSnapshot)
  } finally {
    await session.dispose()
  }
})

test('visibilitychange oculto y pagehide vacían el pendiente de inmediato; visible no', async () => {
  const { spy, mirrorStorage, timers, doc, win } = createHarness()
  const session = createProjectsSession(autosaveOptions({ spy, mirrorStorage, timers, doc, win }))
  try {
    await session.start()
    await session.dismissExamples()
    spy.resetSaveCount()

    const hiddenEdit = projectContent({ parking: 14 })
    session.scheduleSaveActiveProject(hiddenEdit)
    doc.dispatch('visibilitychange')
    assert.equal(spy.saveCount, 0, 'visible no dispara el flush')

    doc.visibilityState = 'hidden'
    doc.dispatch('visibilitychange')
    await settle()
    assert.equal(spy.saveCount, 1, 'ocultarse guarda sin esperar el debounce')
    assert.equal(timers.pendingCount(), 0)
    assert.deepEqual(session.getState().activeProject.payload, hiddenEdit.payload)

    const pageHideEdit = projectContent({ parking: 17, totalW: 15000 })
    session.scheduleSaveActiveProject(pageHideEdit)
    win.dispatch('pagehide')
    await settle()
    assert.equal(spy.saveCount, 2, 'pagehide guarda sin esperar el debounce')
    assert.equal(timers.pendingCount(), 0)
    assert.deepEqual(session.getState().activeProject.payload, pageHideEdit.payload)
    assert.deepEqual(session.getState().activeProject.documentationSnapshot, pageHideEdit.documentationSnapshot)
  } finally {
    await session.dispose()
  }
})

test('el estado pasa de pendiente a error con el mensaje del almacenamiento y el flush forzado lo recupera', async () => {
  const { spy, mirrorStorage, timers, doc, win } = createHarness()
  const session = createProjectsSession(autosaveOptions({ spy, mirrorStorage, timers, doc, win }))
  try {
    await session.start()
    await session.dismissExamples()
    spy.resetSaveCount()

    const failing = projectContent({ parking: 19 })
    spy.failNextSave(new Error('cuota de IndexedDB agotada'))
    session.scheduleSaveActiveProject(failing)
    assert.equal(session.getState().saveStatus.state, 'pendiente')
    timers.advance(500)
    await settle()

    const errorState = session.getState().saveStatus
    assert.equal(errorState.state, 'error')
    assert.match(errorState.message, /cuota de IndexedDB agotada/)

    const retry = projectContent({ parking: 20, totalW: 18000 })
    session.scheduleSaveActiveProject(retry)
    assert.equal(timers.pendingCount(), 1)
    const ok = await session.flushSaveActiveProject(retry)
    assert.equal(ok, true, 'el flushed forzado guarda al instante')
    assert.equal(timers.pendingCount(), 0, 'el flush cancela el temporizador pendiente')
    assert.equal(session.getState().saveStatus.state, 'guardado')
    assert.deepEqual(session.getState().activeProject.payload, retry.payload)

    const savesAfterFlush = spy.saveCount
    timers.advance(1000)
    await settle()
    assert.equal(spy.saveCount, savesAfterFlush, 'el temporizador cancelado no vuelve a guardar')
  } finally {
    await session.dispose()
  }
})

test('la pestaña de solo lectura no programa guardados ni toca el espejo', async () => {
  const storeBundle = createSpyStore()
  const mirrorStorage = createMemoryStorage()
  const lockManager = createExclusiveLockManager()
  const writerTimers = createFakeTimers()
  const readerTimers = createFakeTimers()
  const writer = createProjectsSession(autosaveOptions({
    spy: storeBundle,
    mirrorStorage,
    timers: writerTimers,
    lockManager,
  }))
  const reader = createProjectsSession(autosaveOptions({
    spy: storeBundle,
    mirrorStorage,
    timers: readerTimers,
    lockManager,
  }))

  try {
    await writer.start()
    await writer.dismissExamples()
    writer.scheduleSaveActiveProject(projectContent({ parking: 18 }))
    await writer.flushSaveActiveProject(projectContent({ parking: 18 }))
    await settle()
    const bytesBefore = await storeBundle.loadBytes()
    const mirrorBefore = mirrorStorage.snapshot()
    const savesBefore = storeBundle.saveCount

    await reader.start()
    assert.equal(reader.getState().readOnly, true)
    storeBundle.resetSaveCount()

    reader.scheduleSaveActiveProject(projectContent({ parking: 99, companyName: 'Otro' }))
    assert.equal(readerTimers.pendingCount(), 0, 'la pestaña sin lock no agenda ningún timer')
    readerTimers.advance(1000)
    await settle()

    assert.equal(await reader.flushSaveActiveProject(projectContent({ parking: 99 })), false)
    assert.equal(storeBundle.saveCount, 0, 'no se escribió la base desde la pestaña de solo lectura')
    assert.deepEqual(await storeBundle.loadBytes(), bytesBefore)
    assert.deepEqual(mirrorStorage.snapshot(), mirrorBefore, 'el espejo no se pisa desde solo lectura')
    assert.notEqual(reader.getState().saveStatus.state, 'pendiente')
  } finally {
    await reader.dispose()
    await writer.dispose()
  }
})

test('sin IndexedDB el fallback no agenda guardados ni lanza', async () => {
  const timers = createFakeTimers()
  const mirrorStorage = createMemoryStorage()
  const failingStore = {
    async loadBytes() {
      throw new Error('IndexedDB no está disponible en este navegador.')
    },
    async saveBytes() {
      throw new Error('IndexedDB no está disponible en este navegador.')
    },
  }
  const session = createProjectsSession({
    store: failingStore,
    storage: createMemoryStorage(),
    locateWasm,
    lockManager: null,
    broadcastChannelFactory: null,
    mirrorStorage,
    timers,
    documentTarget: null,
    windowTarget: null,
  })
  try {
    await session.start()
    assert.equal(session.getState().fallback.active, true)
    session.scheduleSaveActiveProject(projectContent({ parking: 13 }))
    assert.equal(timers.pendingCount(), 0)
    assert.equal(await session.flushSaveActiveProject(projectContent({ parking: 13 })), false)
    assert.deepEqual(mirrorStorage.snapshot(), {})
  } finally {
    await session.dispose()
  }
})

test('el espejo síncrono se escribe en el borde del debounce y acompaña al proyecto activo', async () => {
  const { spy, mirrorStorage, timers, doc, win } = createHarness()
  const session = createProjectsSession(autosaveOptions({ spy, mirrorStorage, timers, doc, win }))
  let secondId
  try {
    await session.start()
    await session.dismissExamples()
    spy.resetSaveCount()

    const activeA = projectContent({ parking: 12, companyName: 'Titular A', totalW: 12000 })
    session.scheduleSaveActiveProject(activeA)
    assert.equal(mirrorStorage.getItem(CALCULATOR_INPUTS_STORAGE_KEY), null, 'antes del debounce no hay nuevo espejo')
    timers.advance(500)
    await settle()

    const mirroredInputs = JSON.parse(mirrorStorage.getItem(CALCULATOR_INPUTS_STORAGE_KEY))
    assert.equal(mirroredInputs.version, CALCULATOR_SNAPSHOT_VERSION)
    assert.equal(mirroredInputs.parking, 12)
    assert.equal(JSON.parse(mirrorStorage.getItem(PROJECT_INFO_KEY)).companyName, 'Titular A')
    assert.equal(JSON.parse(mirrorStorage.getItem(DOCUMENTATION_SNAPSHOT_STORAGE_KEY)).totalW, 12000)

    const contentB = projectContent({ parking: 31, companyName: 'Titular B', totalW: 23000 })
    const createdB = await session.createProject('Proyecto B', contentB)
    assert.ok(createdB?.id)
    secondId = createdB.id

    const pendingA = projectContent({ parking: 27, companyName: 'Titular A editado', totalW: 15000 })
    session.scheduleSaveActiveProject(pendingA)
    assert.equal(await session.setActiveProject(secondId), true)
    await settle()

    const state = session.getState()
    assert.equal(state.activeProjectId, secondId)
    const rowA = state.projects.find(project => project.name === 'Proyecto 1')
    assert.ok(rowA)
    assert.equal(session.getState().activeProject.payload.parking, 31, 'el activo es el proyecto B')

    const mirroredAfterSwitch = JSON.parse(mirrorStorage.getItem(CALCULATOR_INPUTS_STORAGE_KEY))
    assert.equal(mirroredAfterSwitch.parking, 31, 'el espejo representa al nuevo proyecto activo, no al anterior')
    assert.equal(JSON.parse(mirrorStorage.getItem(PROJECT_INFO_KEY)).companyName, 'Titular B')
    assert.equal(JSON.parse(mirrorStorage.getItem(DOCUMENTATION_SNAPSHOT_STORAGE_KEY)).totalW, 23000)

    timers.advance(1000)
    await settle()
    assert.equal(JSON.parse(mirrorStorage.getItem(CALCULATOR_INPUTS_STORAGE_KEY)).parking, 31, 'un guardado tardío del proyecto anterior no pisa el espejo del activo')

    assert.equal(await session.setActiveProject(rowA.id), true)
    assert.equal(session.getState().activeProject.payload.parking, 27, 'el cambio pendiente del proyecto anterior se guardó en su propia fila')
  } finally {
    await session.dispose()
  }
})

test('recargar con el espejo restaura el último cambio del activo aunque la fila de la base haya quedado atrás', async () => {
  const spy = createSpyStore()
  const mirrorStorage = createMemoryStorage()
  const timers = createFakeTimers()
  const doc = createFakeEventTarget()
  const win = createFakeEventTarget()
  const session = createProjectsSession(autosaveOptions({ spy, mirrorStorage, timers, doc, win }))
  let activeId
  try {
    await session.start()
    await session.dismissExamples()
    activeId = session.getState().activeProjectId
    assert.ok(activeId)

    const baseline = projectContent({ parking: 12, companyName: 'Titular base', totalW: 12000 })
    assert.equal(await session.flushSaveActiveProject(baseline), true)

    const latest = projectContent({ parking: 42, companyName: 'Titular último cambio', totalW: 28000 })
    spy.failNextSave(new Error('escritura interrumpida antes de persistir bytes'))
    assert.equal(await session.flushSaveActiveProject(latest), false)
    assert.equal(session.getState().saveStatus.state, 'error')
    assert.equal(JSON.parse(mirrorStorage.getItem(CALCULATOR_INPUTS_STORAGE_KEY)).parking, 42, 'el espejo conserva el último cambio')
  } finally {
    await session.dispose()
  }

  const reloaded = createProjectsSession(autosaveOptions({
    spy,
    mirrorStorage,
    timers: createFakeTimers(),
    doc: createFakeEventTarget(),
    win: createFakeEventTarget(),
  }))
  try {
    await reloaded.start()
    const state = reloaded.getState()
    assert.equal(state.activeProjectId, activeId)
    assert.equal(state.activeProject.payload.parking, 42, 'el espejo restaura el cambio que la fila no llegó a tener')
    assert.equal(state.activeProject.projectInfo.companyName, 'Titular último cambio')
    assert.equal(state.activeProject.documentationSnapshot.totalW, 28000)
  } finally {
    await reloaded.dispose()
  }

  const persisted = createProjectsSession(autosaveOptions({
    spy: { store: spy.store },
    mirrorStorage: createMemoryStorage(),
    timers: createFakeTimers(),
    doc: createFakeEventTarget(),
    win: createFakeEventTarget(),
  }))
  try {
    await persisted.start()
    assert.equal(persisted.getState().activeProject.payload.parking, 42, 'la restauración del espejo también queda persistida en la base')
  } finally {
    await persisted.dispose()
  }
})
