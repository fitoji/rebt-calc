import assert from 'node:assert/strict'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import initSqlJs from 'sql.js'
import {
  openDatabase,
  validateDatabaseFile,
} from '../lib/projects-db.ts'
import { croquisSpec } from '../lib/croquis.ts'
import { DEFAULT_METER_CENTER } from '../lib/meter-center.ts'
import { createMemoryProjectStore } from '../lib/project-store.ts'
import { CALCULATOR_SNAPSHOT_VERSION } from '../lib/calculator-storage.ts'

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

const otherSnapshot = {
  totalW: 9200,
  homes: 2,
  localPowers: [],
  localTypes: [],
  garages: [],
  irvePowerW: 0,
  cgpCount: 1,
  hasLiftingMachines: false,
}

test('crea, lista, renombra, duplica, elimina y cambia el proyecto activo', async () => {
  const db = await openDatabase(null, locateWasm)
  try {
    assert.deepEqual(db.listProjects(), [])
    assert.equal(db.getActiveProjectId(), null)

    const first = db.createProject({
      name: 'Proyecto A',
      payload: sampleInputs,
      projectInfo: sampleProjectInfo,
      documentationSnapshot: sampleSnapshot,
    })
    assert.ok(first.id)
    assert.equal(first.name, 'Proyecto A')
    assert.equal(first.position, 0)
    assert.equal(first.schemaVersion, CALCULATOR_SNAPSHOT_VERSION)
    assert.deepEqual(first.payload, sampleInputs)
    assert.deepEqual(first.projectInfo, sampleProjectInfo)
    assert.deepEqual(first.documentationSnapshot, sampleSnapshot)
    assert.equal(db.getActiveProjectId(), first.id)

    const second = db.createProject({
      name: 'Proyecto B',
      payload: otherInputs,
      projectInfo: null,
      documentationSnapshot: null,
    })
    assert.equal(second.position, 1)
    assert.equal(db.getActiveProjectId(), first.id)

    let list = db.listProjects()
    assert.deepEqual(list.map(project => project.name), ['Proyecto A', 'Proyecto B'])
    assert.deepEqual(list.map(project => project.active), [true, false])

    const renamed = db.renameProject(first.id, 'Proyecto A renombrado')
    assert.equal(renamed.name, 'Proyecto A renombrado')
    assert.equal(db.getProject(first.id).name, 'Proyecto A renombrado')
    assert.equal(db.renameProject('missing', 'Nada'), null)

    const copy = db.duplicateProject(first.id)
    assert.notEqual(copy.id, first.id)
    assert.equal(copy.name, 'Proyecto A renombrado (copia)')
    assert.equal(copy.position, 2)
    assert.deepEqual(copy.payload, sampleInputs)
    assert.deepEqual(copy.projectInfo, sampleProjectInfo)
    assert.deepEqual(copy.documentationSnapshot, sampleSnapshot)
    assert.equal(db.duplicateProject('missing'), null)

    list = db.listProjects()
    assert.equal(list.length, 3)

    assert.equal(db.setActiveProject(second.id), true)
    assert.equal(db.getActiveProjectId(), second.id)
    assert.equal(db.setActiveProject('missing'), false)
    assert.equal(db.getActiveProjectId(), second.id)

    assert.equal(db.deleteProject('missing'), false)
    assert.equal(db.deleteProject(second.id), true)
    assert.equal(db.getActiveProjectId(), copy.id)
    assert.deepEqual(db.listProjects().map(project => project.name), [
      'Proyecto A renombrado',
      'Proyecto A renombrado (copia)',
    ])

    assert.equal(db.deleteProject(copy.id), true)
    assert.equal(db.getActiveProjectId(), first.id)

    assert.equal(db.deleteProject(first.id), true)
    assert.equal(db.getActiveProjectId(), null)
    assert.deepEqual(db.listProjects(), [])
  } finally {
    db.close()
  }
})

test('guardar un proyecto actualiza los tres slices juntos y rechaza payload inválido sin tocar lo guardado', async () => {
  const db = await openDatabase(null, locateWasm)
  try {
    const created = db.createProject({
      name: 'Proyecto A',
      payload: sampleInputs,
      projectInfo: sampleProjectInfo,
      documentationSnapshot: sampleSnapshot,
    })

    const saved = db.saveProject(created.id, {
      payload: otherInputs,
      projectInfo: null,
      documentationSnapshot: otherSnapshot,
    })
    assert.deepEqual(saved.payload, otherInputs)
    assert.equal(saved.projectInfo, null)
    assert.deepEqual(saved.documentationSnapshot, otherSnapshot)

    assert.throws(() => db.saveProject(created.id, {
      payload: { ...sampleInputs, parking: -1 },
      projectInfo: sampleProjectInfo,
      documentationSnapshot: sampleSnapshot,
    }))

    const intact = db.getProject(created.id)
    assert.deepEqual(intact.payload, otherInputs)
    assert.equal(intact.projectInfo, null)
    assert.deepEqual(intact.documentationSnapshot, otherSnapshot)
  } finally {
    db.close()
  }
})

test('round-trip: exportBytes y openDatabase conservan los proyectos y sus tres slices', async () => {
  const db = await openDatabase(null, locateWasm)
  let bytes
  try {
    const first = db.createProject({
      name: 'Proyecto A',
      payload: sampleInputs,
      projectInfo: sampleProjectInfo,
      documentationSnapshot: sampleSnapshot,
    })
    db.createProject({
      name: 'Proyecto B',
      payload: otherInputs,
      projectInfo: null,
      documentationSnapshot: null,
    })
    db.setActiveProject(first.id)
    bytes = db.exportBytes()
  } finally {
    db.close()
  }

  assert.ok(bytes instanceof Uint8Array)
  assert.deepEqual(await validateDatabaseFile(bytes, locateWasm), { ok: true })

  const reopened = await openDatabase(bytes, locateWasm)
  try {
    const list = reopened.listProjects()
    assert.deepEqual(list.map(project => project.name), ['Proyecto A', 'Proyecto B'])
    assert.deepEqual(list.map(project => project.active), [true, false])
    assert.equal(reopened.getActiveProjectId(), list[0].id)

    const first = reopened.getProject(list[0].id)
    assert.deepEqual(first.payload, sampleInputs)
    assert.deepEqual(first.projectInfo, sampleProjectInfo)
    assert.deepEqual(first.documentationSnapshot, sampleSnapshot)

    const second = reopened.getProject(list[1].id)
    assert.deepEqual(second.payload, otherInputs)
    assert.equal(second.projectInfo, null)
    assert.equal(second.documentationSnapshot, null)

    assert.equal(reopened.getProject('missing'), null)
  } finally {
    reopened.close()
  }
})

test('un archivo inválido se rechaza y no modifica los datos existentes', async () => {
  const store = createMemoryProjectStore()
  const db = await openDatabase(await store.loadBytes(), locateWasm)
  const created = db.createProject({
    name: 'Proyecto A',
    payload: sampleInputs,
    projectInfo: sampleProjectInfo,
    documentationSnapshot: sampleSnapshot,
  })
  await store.saveBytes(db.exportBytes())
  const savedBytes = await store.loadBytes()

  const notSqlite = await validateDatabaseFile(new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7]), locateWasm)
  assert.equal(notSqlite.ok, false)
  assert.match(notSqlite.error, /SQLite/i)

  const SQL = await initSqlJs({ locateFile: locateWasm })
  const bare = new SQL.Database()
  bare.run('CREATE TABLE other (value TEXT)')
  const bareBytes = bare.export()
  bare.close()
  const noTables = await validateDatabaseFile(bareBytes, locateWasm)
  assert.equal(noTables.ok, false)

  const truncated = savedBytes.slice(0, 100)
  const corrupted = await validateDatabaseFile(truncated, locateWasm)
  assert.equal(corrupted.ok, false)

  // La validación no toca el almacén ni la base abierta.
  assert.deepEqual(await store.loadBytes(), savedBytes)
  assert.equal(db.getProject(created.id).name, 'Proyecto A')
  db.close()

  const reopened = await openDatabase(await store.loadBytes(), locateWasm)
  try {
    assert.deepEqual(reopened.listProjects().map(project => project.name), ['Proyecto A'])
  } finally {
    reopened.close()
  }
})

test('re-abrir una DB existente conserva sus proyectos y añade el esquema que falte', async () => {
  const SQL = await initSqlJs({ locateFile: locateWasm })
  const legacy = new SQL.Database()
  legacy.run(`CREATE TABLE projects (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    schema_version INTEGER NOT NULL,
    payload TEXT NOT NULL
  )`)
  legacy.run(
    'INSERT INTO projects (id, name, created_at, updated_at, schema_version, payload) VALUES (?, ?, ?, ?, ?, ?)',
    ['p-legacy', 'Proyecto antiguo', 1000, 2000, CALCULATOR_SNAPSHOT_VERSION, JSON.stringify({ version: CALCULATOR_SNAPSHOT_VERSION, ...sampleInputs })],
  )
  const legacyBytes = legacy.export()
  legacy.close()

  const db = await openDatabase(legacyBytes, locateWasm)
  try {
    const list = db.listProjects()
    assert.equal(list.length, 1)
    assert.equal(list[0].id, 'p-legacy')
    assert.equal(list[0].name, 'Proyecto antiguo')
    assert.equal(list[0].active, true)
    assert.equal(db.getActiveProjectId(), 'p-legacy')

    const project = db.getProject('p-legacy')
    assert.deepEqual(project.payload, sampleInputs)
    assert.equal(project.projectInfo, null)
    assert.equal(project.documentationSnapshot, null)
    assert.equal(project.position, 0)

    // El esquema completado admite escrituras nuevas.
    const saved = db.saveProject('p-legacy', {
      payload: sampleInputs,
      projectInfo: sampleProjectInfo,
      documentationSnapshot: sampleSnapshot,
    })
    assert.deepEqual(saved.projectInfo, sampleProjectInfo)
    assert.deepEqual(saved.documentationSnapshot, sampleSnapshot)
  } finally {
    db.close()
  }
})

test('re-abrir una DB sin app_meta recrea la tabla y elige el primer proyecto como activo', async () => {
  const db = await openDatabase(null, locateWasm)
  let bytes
  try {
    db.createProject({ name: 'Proyecto A', payload: sampleInputs })
    db.createProject({ name: 'Proyecto B', payload: otherInputs })
    bytes = db.exportBytes()
  } finally {
    db.close()
  }

  const SQL = await initSqlJs({ locateFile: locateWasm })
  const withoutMeta = new SQL.Database(bytes)
  withoutMeta.run('DROP TABLE app_meta')
  const strippedBytes = withoutMeta.export()
  withoutMeta.close()

  const reopened = await openDatabase(strippedBytes, locateWasm)
  try {
    const list = reopened.listProjects()
    assert.deepEqual(list.map(project => project.name), ['Proyecto A', 'Proyecto B'])
    assert.equal(reopened.getActiveProjectId(), list[0].id)
    assert.deepEqual(await validateDatabaseFile(reopened.exportBytes(), locateWasm), { ok: true })
  } finally {
    reopened.close()
  }
})

test('el resumen incluye los datos del croquis: viviendas, plantas, locales, garajes, parking e IRVE', async () => {
  const db = await openDatabase(null, locateWasm)
  try {
    const payload = {
      ...sampleInputs,
      housing: [
        { id: 'a1b2c3d4', level: 'Básica', power: 5750, homes: 2, area: 90 },
        { id: 'b2c3d4e5', level: 'Elevada', power: 9200, homes: 3, area: 130 },
      ],
      locals: [
        { id: 'b1c2d3e4', name: 'Local 1', type: 'Comercial/oficina', area: 40, real: 0 },
        { id: 'c2d3e4f5', name: 'Local 2', type: 'Comercial/oficina', area: 20.5, real: 0 },
      ],
      garages: [
        { id: 'c1d2e3f4', name: 'Garaje 1', ventilation: 'Forzada', area: 120, plazas: 12 },
        { id: 'd2e3f4a5', name: 'Garaje 2', ventilation: 'Natural', area: 80, plazas: 4 },
      ],
      parking: 30,
      irveOption: 3,
      meterCenter: { ...DEFAULT_METER_CENTER, buildingFloors: 3 },
    }
    db.createProject({
      name: 'Colón 24',
      payload,
      projectInfo: { ...sampleProjectInfo, floors: '4' },
      documentationSnapshot: null,
    })

    const [summary] = db.listProjects()
    assert.deepEqual(summary.croquis, {
      homes: 5,
      floors: 4,
      locals: { count: 2, area: 60.5 },
      parking: 30,
      garages: [
        { ventilation: 'Forzada', plazas: 12, area: 120 },
        { ventilation: 'Natural', plazas: 4, area: 80 },
      ],
      irveOption: 3,
      powerW: 0,
    })

    const spec = croquisSpec(summary.croquis)
    assert.equal(spec.tipologia, 'edificio')
    assert.equal(spec.geometry.levels, 4)
    assert.equal(spec.hasLocals, true)
    assert.equal(spec.hasForcedGarage, true)
    assert.equal(spec.hasNaturalGarage, true)
    assert.equal(spec.hasEv, true)

    // Sin projectInfo.floors válido cae a meterCenter.buildingFloors.
    db.createProject({
      name: 'Sin plantas declaradas',
      payload: { ...payload, meterCenter: { ...DEFAULT_METER_CENTER, buildingFloors: 2 } },
      projectInfo: { ...sampleProjectInfo, floors: '' },
      documentationSnapshot: null,
    })
    assert.equal(db.listProjects()[1].croquis.floors, 2)

    // Sin plantas en ningún lado cae a 1.
    const { meterCenter: _dropMeterCenter, ...payloadWithoutMeterCenter } = payload
    db.createProject({
      name: 'Planta única',
      payload: payloadWithoutMeterCenter,
      projectInfo: null,
      documentationSnapshot: null,
    })
    assert.equal(db.listProjects()[2].croquis.floors, 1)
  } finally {
    db.close()
  }
})

test('un payload o project_info corrupto se resume sin lanzar y con valores seguros', async () => {
  const SQL = await initSqlJs({ locateFile: locateWasm })
  const raw = new SQL.Database()
  raw.run(`CREATE TABLE projects (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    schema_version INTEGER NOT NULL,
    payload TEXT NOT NULL,
    project_info TEXT
  )`)
  raw.run(
    'INSERT INTO projects (id, name, created_at, updated_at, schema_version, payload, project_info) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [
      'p-corrupt',
      'Proyecto corrupto',
      1000,
      2000,
      CALCULATOR_SNAPSHOT_VERSION,
      JSON.stringify({
        version: CALCULATOR_SNAPSHOT_VERSION,
        housing: 'no es una lista',
        locals: [null, { area: 'grande' }],
        garages: [null, { ventilation: 'Forzada', plazas: 'x', area: -4 }, { ventilation: 'Otra', plazas: 2, area: 10 }],
        parking: 'mucho',
        irveOption: 'x',
        meterCenter: { buildingFloors: 'x' },
      }),
      '{roto',
    ],
  )
  raw.run(
    'INSERT INTO projects (id, name, created_at, updated_at, schema_version, payload, project_info) VALUES (?, ?, ?, ?, ?, ?, ?)',
    ['p-json-roto', 'JSON roto', 1000, 2001, CALCULATOR_SNAPSHOT_VERSION, '{roto', null],
  )
  const bytes = raw.export()
  raw.close()

  const db = await openDatabase(bytes, locateWasm)
  try {
    let list
    assert.doesNotThrow(() => { list = db.listProjects() })
    assert.equal(list.length, 2)

    const corrupt = list.find(project => project.id === 'p-corrupt')
    assert.deepEqual(corrupt.croquis, {
      homes: 0,
      floors: 1,
      locals: { count: 0, area: 0 },
      parking: 0,
      garages: [],
      irveOption: 1,
      powerW: 0,
    })
    assert.equal(corrupt.titular, '')
    assert.equal(corrupt.emplazamiento, '')
    assert.equal(corrupt.derivations, 0)
    assert.equal(croquisSpec(corrupt.croquis).isEmpty, true)

    const broken = list.find(project => project.id === 'p-json-roto')
    assert.equal(broken.croquis.homes, 0)
    assert.equal(broken.croquis.floors, 1)
    assert.deepEqual(broken.croquis.locals, { count: 0, area: 0 })
    assert.deepEqual(broken.croquis.garages, [])
    assert.equal(broken.croquis.parking, 0)
    assert.equal(croquisSpec(broken.croquis).isEmpty, true)
  } finally {
    db.close()
  }
})

test('createMemoryProjectStore guarda copias de los bytes y arranca vacío', async () => {
  const store = createMemoryProjectStore()
  assert.equal(await store.loadBytes(), null)

  const bytes = new Uint8Array([1, 2, 3])
  await store.saveBytes(bytes)
  bytes[0] = 9

  const loaded = await store.loadBytes()
  assert.deepEqual(Array.from(loaded), [1, 2, 3])
  loaded[1] = 8
  assert.deepEqual(Array.from(await store.loadBytes()), [1, 2, 3])
})
