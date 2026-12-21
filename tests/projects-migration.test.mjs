import assert from 'node:assert/strict'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import {
  CALCULATOR_INPUTS_STORAGE_KEY,
  CALCULATOR_SNAPSHOT_VERSION,
  DOCUMENTATION_SNAPSHOT_STORAGE_KEY,
} from '../lib/calculator-storage.ts'
import { openDatabase } from '../lib/projects-db.ts'
import { migrateLegacyProject } from '../lib/projects-migration.ts'

const locateWasm = () => fileURLToPath(new URL('../node_modules/sql.js/dist/sql-wasm.wasm', import.meta.url))

const PROJECT_INFO_KEY = 'electrocalc-project-info'
const MIGRATION_FLAG = 'migrated_from_v1'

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

const otherInputs = {
  housing: [{ id: 'e1f2a3b4', level: 'Elevada', power: 9200, homes: 2, area: 120 }],
  locals: [],
  garages: [],
  elevators: [],
  motors: [],
  otherLoads: [],
  parking: 0,
  irveOption: 1,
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

function legacyEntries({ inputs = sampleInputs, projectInfo = sampleProjectInfo, snapshot = sampleSnapshot } = {}) {
  return {
    [CALCULATOR_INPUTS_STORAGE_KEY]: JSON.stringify({ version: CALCULATOR_SNAPSHOT_VERSION, ...inputs }),
    [PROJECT_INFO_KEY]: JSON.stringify(projectInfo),
    [DOCUMENTATION_SNAPSHOT_STORAGE_KEY]: JSON.stringify({ version: 1, ...snapshot }),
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
      return Object.fromEntries(values)
    },
  }
}

test('migra el proyecto único v6 con sus tres slices sin tocar localStorage', async () => {
  const db = await openDatabase(null, locateWasm)
  try {
    const storage = createMemoryStorage(legacyEntries())
    const before = storage.snapshot()

    const result = migrateLegacyProject(db, storage)
    assert.equal(result.migrated, true)

    const list = db.listProjects()
    assert.equal(list.length, 1)
    assert.equal(list[0].name, 'Proyecto 1')
    assert.equal(db.getActiveProjectId(), list[0].id)

    const project = db.getProject(list[0].id)
    assert.deepEqual(project.payload, sampleInputs)
    assert.deepEqual(project.projectInfo, sampleProjectInfo)
    assert.deepEqual(project.documentationSnapshot, sampleSnapshot)
    assert.equal(db.getMeta(MIGRATION_FLAG), '1')

    assert.deepEqual(storage.snapshot(), before)
  } finally {
    db.close()
  }
})

test('correr la migración dos veces sigue dejando un solo proyecto', async () => {
  const db = await openDatabase(null, locateWasm)
  try {
    const storage = createMemoryStorage(legacyEntries())

    migrateLegacyProject(db, storage)
    const firstId = db.listProjects()[0].id
    const second = migrateLegacyProject(db, storage)

    assert.equal(second.migrated, false)
    const list = db.listProjects()
    assert.equal(list.length, 1)
    assert.equal(list[0].id, firstId)
    assert.equal(db.getMeta(MIGRATION_FLAG), '1')
  } finally {
    db.close()
  }
})

test('si ya hay proyectos no migra y solo marca la bandera', async () => {
  const db = await openDatabase(null, locateWasm)
  try {
    const existing = db.createProject({
      name: 'Proyecto existente',
      payload: otherInputs,
      projectInfo: null,
      documentationSnapshot: null,
    })
    const storage = createMemoryStorage(legacyEntries())
    const before = storage.snapshot()

    const result = migrateLegacyProject(db, storage)
    assert.equal(result.migrated, false)
    assert.equal(result.projectId, null)

    const list = db.listProjects()
    assert.equal(list.length, 1)
    assert.equal(list[0].id, existing.id)
    assert.equal(list[0].name, 'Proyecto existente')
    assert.equal(db.getActiveProjectId(), existing.id)
    assert.equal(db.getMeta(MIGRATION_FLAG), '1')
    assert.deepEqual(storage.snapshot(), before)
  } finally {
    db.close()
  }
})

test('con la bandera ya marcada no migra aunque la DB esté vacía', async () => {
  const db = await openDatabase(null, locateWasm)
  try {
    db.setMeta(MIGRATION_FLAG, '1')
    const storage = createMemoryStorage(legacyEntries())
    const before = storage.snapshot()

    const result = migrateLegacyProject(db, storage)
    assert.equal(result.migrated, false)
    assert.deepEqual(db.listProjects(), [])
    assert.equal(db.getMeta(MIGRATION_FLAG), '1')
    assert.deepEqual(storage.snapshot(), before)
  } finally {
    db.close()
  }
})

test('entradas ausentes o inválidas no crean proyecto, marcan la bandera y no lanzan', async () => {
  const cases = [
    ['ausentes', {}],
    ['JSON roto', { [CALCULATOR_INPUTS_STORAGE_KEY]: '{roto' }],
    ['versión equivocada', { [CALCULATOR_INPUTS_STORAGE_KEY]: JSON.stringify({ version: CALCULATOR_SNAPSHOT_VERSION + 1, ...sampleInputs }) }],
    ['snapshot inválido', { [CALCULATOR_INPUTS_STORAGE_KEY]: JSON.stringify({ version: CALCULATOR_SNAPSHOT_VERSION, parking: -1 }) }],
  ]

  for (const [label, entries] of cases) {
    const db = await openDatabase(null, locateWasm)
    try {
      const storage = createMemoryStorage(entries)
      const before = storage.snapshot()

      assert.doesNotThrow(() => migrateLegacyProject(db, storage), label)
      assert.deepEqual(db.listProjects(), [], label)
      assert.equal(db.getMeta(MIGRATION_FLAG), '1', label)
      assert.deepEqual(storage.snapshot(), before, label)
    } finally {
      db.close()
    }
  }
})

test('project-info o instantánea corruptos no rompen la migración ni crean una fila inválida', async () => {
  const db = await openDatabase(null, locateWasm)
  try {
    const entries = legacyEntries()
    entries[PROJECT_INFO_KEY] = '{roto'
    entries[DOCUMENTATION_SNAPSHOT_STORAGE_KEY] = '{roto'
    const storage = createMemoryStorage(entries)
    const before = storage.snapshot()

    const result = migrateLegacyProject(db, storage)
    assert.equal(result.migrated, true)

    const list = db.listProjects()
    assert.equal(list.length, 1)
    const project = db.getProject(list[0].id)
    assert.deepEqual(project.payload, sampleInputs)
    assert.equal(project.projectInfo, null)
    assert.equal(project.documentationSnapshot, null)
    assert.equal(db.getMeta(MIGRATION_FLAG), '1')
    assert.deepEqual(storage.snapshot(), before)
  } finally {
    db.close()
  }
})
