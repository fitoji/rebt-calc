import assert from 'node:assert/strict'
import test from 'node:test'
import {
  CALCULATOR_INPUTS_STORAGE_KEY,
  NEW_PROJECT_STORAGE_KEY,
  clearProjectData,
  loadCalculatorInputs,
  validatePersistedCalculatorInputs,
  marksClearedProject,
  opensWithExample,
  readProjectExport,
  saveCalculatorInputs,
  setClearedProjectMark,
} from '../lib/calculator-storage.ts'
import { DEFAULT_CALCULATION_SETTINGS } from '../lib/calculation-settings.ts'

function createMemoryStorage(initialEntries = {}) {
  const values = new Map(Object.entries(initialEntries))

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

const sampleDerivation = {
  // S2: el id de la derivación sale del id de su fila (sampleInputs.housing[0]).
  id: 'dwelling-a1b2c3d4-0',
  kind: 'dwelling',
  label: 'Vivienda 1',
  sourceKey: 'housing:0',
  system: 'single-phase',
  powerW: 5750,
  voltageV: 230,
  cosPhi: 1,
  lengthM: 20,
  maxDropPercent: 1,
  gamma: 48.5,
  method: 'B1',
  insulation: 'PVC',
  circuits: 1,
  protectionA: 0,
  neutralSection: 16,
  peSection: 16,
  controlSection: 1.5,
  tubeDiameter: 40,
  installation: 'air',
  layout: 'embedded',
  layers: 1,
  tubes: 1,
}

test('persists calculator inputs using a versioned snapshot', () => {
  const storage = createMemoryStorage()

  saveCalculatorInputs(storage, sampleInputs)

  const snapshot = JSON.parse(storage.getItem(CALCULATOR_INPUTS_STORAGE_KEY))
  assert.equal(snapshot.version, 6)
  assert.deepEqual(loadCalculatorInputs(storage), sampleInputs)
})

test('reports a field-specific diagnostic for invalid persisted project data', () => {
  const storage = createMemoryStorage({
    [CALCULATOR_INPUTS_STORAGE_KEY]: JSON.stringify({
      version: 6,
      ...sampleInputs,
      housing: [{ ...sampleInputs.housing[0], power: 6000 }],
    }),
  })
  assert.deepEqual(validatePersistedCalculatorInputs(storage), {
    field: 'inputs.housing[0].power',
    reason: 'must match a registered housing power step (5750 W, 7360 W, 9200 W, 11500 W, 14490 W)',
  })
  assert.equal(loadCalculatorInputs(storage), null)
})

test('rejects old snapshots that omit dwelling surface', () => {
  const storage = createMemoryStorage({
    [CALCULATOR_INPUTS_STORAGE_KEY]: JSON.stringify({
      version: 6,
      ...sampleInputs,
      housing: [{ level: 'Básica', power: 5750, homes: 2 }],
    }),
  })

  const loaded = loadCalculatorInputs(storage)
  assert.equal(loaded, null, 'the earlier snapshot version is rejected')
})

test('a malformed dwelling surface rejects the snapshot', () => {
  for (const area of ['wide', -20, null]) {
    const storage = createMemoryStorage({
      [CALCULATOR_INPUTS_STORAGE_KEY]: JSON.stringify({
        version: 6,
        ...sampleInputs,
        housing: [{ level: 'Básica', power: 5750, homes: 1, area }],
      }),
    })

    const loaded = loadCalculatorInputs(storage)
    assert.equal(loaded, null, `invalid dwelling area ${JSON.stringify(area)} rejects the snapshot`)
  }
})

test('a garage missing parking spaces rejects the snapshot', () => {
  const storage = createMemoryStorage({
    [CALCULATOR_INPUTS_STORAGE_KEY]: JSON.stringify({
      version: 6,
      ...sampleInputs,
      garages: [{ name: 'Garaje 1', ventilation: 'Forzada', area: 120 }],
    }),
  })

  const loaded = loadCalculatorInputs(storage)
  assert.equal(loaded, null, 'the earlier snapshot version is rejected')
})

test('a malformed parking count rejects the snapshot', () => {
  for (const plazas of ['many', -3, null]) {
    const storage = createMemoryStorage({
      [CALCULATOR_INPUTS_STORAGE_KEY]: JSON.stringify({
        version: 6,
        ...sampleInputs,
        garages: [{ name: 'Garaje 1', ventilation: 'Forzada', area: 120, plazas }],
      }),
    })

    const loaded = loadCalculatorInputs(storage)
    assert.equal(loaded, null, `invalid garage plazas ${JSON.stringify(plazas)} rejects the snapshot`)
  }
})

test('does not retain an empty calculator snapshot', () => {
  const storage = createMemoryStorage()
  saveCalculatorInputs(storage, sampleInputs)

  saveCalculatorInputs(storage, {
    housing: [], locals: [], garages: [], elevators: [], motors: [], otherLoads: [], parking: 0, irveOption: 1,
  })

  assert.equal(storage.getItem(CALCULATOR_INPUTS_STORAGE_KEY), null)
})

test('loads current snapshots without optional lighting data', () => {
  const { lighting, ...legacyInputs } = sampleInputs
  const storage = createMemoryStorage({
    [CALCULATOR_INPUTS_STORAGE_KEY]: JSON.stringify({ version: 6, ...legacyInputs }),
  })

  const loaded = loadCalculatorInputs(storage)
  assert.equal(loaded.lighting, undefined, 'missing lighting falls back to the calculator defaults')
  assert.deepEqual(loaded.housing, legacyInputs.housing)
})

test('keeps lighting rows out of the snapshot when they are empty', () => {
  const storage = createMemoryStorage()
  saveCalculatorInputs(storage, {
    housing: [], locals: [], garages: [], elevators: [], motors: [], otherLoads: [],
    lighting: [
      { id: 'portal', area: 0, lamp: 'Fluorescencia/LED', power: 0 },
      { id: 'stair', area: 0, lamp: 'Fluorescencia/LED', power: 0 },
      { id: 'known', area: 0, lamp: 'Fluorescencia/LED', power: 0 },
    ],
    parking: 0, irveOption: 1,
  })

  assert.equal(storage.getItem(CALCULATOR_INPUTS_STORAGE_KEY), null)
})

test('clears project inputs and technical data while preserving calculation settings', () => {
  const storage = createMemoryStorage({
    [CALCULATOR_INPUTS_STORAGE_KEY]: '{"version":1}',
    'electrocalc-project-info': '{"companyName":"Example"}',
    'electrocalc-settings': '{"basicHousingPower":5750}',
  })

  clearProjectData(storage)

  assert.equal(storage.getItem(CALCULATOR_INPUTS_STORAGE_KEY), null)
  assert.equal(storage.getItem('electrocalc-project-info'), null)
  assert.notEqual(storage.getItem('electrocalc-settings'), null)
})

test('ignores unsupported or malformed calculator snapshots', () => {
  const storage = createMemoryStorage({
    [CALCULATOR_INPUTS_STORAGE_KEY]: '{"version":99}',
  })
  assert.equal(loadCalculatorInputs(storage), null)

  storage.setItem(CALCULATOR_INPUTS_STORAGE_KEY, '{broken')
  assert.equal(loadCalculatorInputs(storage), null)

  storage.setItem(CALCULATOR_INPUTS_STORAGE_KEY, JSON.stringify({
    version: 6,
    ...sampleInputs,
    garages: [{ name: 'Garaje', ventilation: 'Invalid', area: 20 }],
  }))
  assert.equal(loadCalculatorInputs(storage), null)
})

test('persists and restores the enlace scenario', () => {
  const storage = createMemoryStorage()

  saveCalculatorInputs(storage, { ...sampleInputs, installationType: 'partial' })
  assert.equal(loadCalculatorInputs(storage).installationType, 'partial', 'the scenario survives a reload')

  saveCalculatorInputs(storage, { ...sampleInputs, installationType: 'invented' })
  const loaded = loadCalculatorInputs(storage)
  assert.equal(loaded, null, 'an unknown scenario rejects the snapshot')
})

test('persists the derivation list in a v6 snapshot', () => {
  const storage = createMemoryStorage()

  saveCalculatorInputs(storage, { ...sampleInputs, derivations: [sampleDerivation] })
  const snapshot = JSON.parse(storage.getItem(CALCULATOR_INPUTS_STORAGE_KEY))
  assert.equal(snapshot.version, 6)
  assert.deepEqual(snapshot.derivations, [sampleDerivation])
  assert.deepEqual(loadCalculatorInputs(storage).derivations, [sampleDerivation])
})

test('persists the conductivity chosen for a derivation', () => {
  const storage = createMemoryStorage()
  const derivation = { ...sampleDerivation, gammaOverride: 56 }

  saveCalculatorInputs(storage, { ...sampleInputs, derivations: [derivation] })
  assert.equal(loadCalculatorInputs(storage).derivations[0].gammaOverride, 56, 'the choice survives a reload')

  storage.setItem(CALCULATOR_INPUTS_STORAGE_KEY, JSON.stringify({
    version: 6,
    ...sampleInputs,
    derivations: [{ ...sampleDerivation, gammaOverride: -1 }],
  }))
  assert.equal(loadCalculatorInputs(storage), null, 'a negative conductivity rejects the snapshot')
})

test('persists the meter centre and rejects a malformed snapshot', () => {
  const meterCenter = {
    placement: 'concentrated',
    meters: null,
    concentrations: 2,
    assembly: 'local',
    cabinet: 'adosado',
    floor: 'baja',
    buildingFloors: 4,
    mainSwitchA: 250,
    hasMando: true,
    hasTelecom: false,
    exterior: false,
  }
  const storage = createMemoryStorage()

  saveCalculatorInputs(storage, { ...sampleInputs, meterCenter })
  assert.deepEqual(loadCalculatorInputs(storage).meterCenter, meterCenter, 'the centre survives a reload')

  storage.setItem(CALCULATOR_INPUTS_STORAGE_KEY, JSON.stringify({
    version: 6,
    ...sampleInputs,
    meterCenter: { ...meterCenter, assembly: 'garaje' },
  }))
  const loaded = loadCalculatorInputs(storage)
  assert.equal(loaded, null, 'a malformed registered block rejects the full snapshot')
})

test('a default meter centre is not written, so clearing the project still clears storage', () => {
  const storage = createMemoryStorage()
  const defaults = {
    placement: 'concentrated',
    meters: null,
    concentrations: 1,
    assembly: 'local',
    cabinet: 'adosado',
    floor: 'baja',
    buildingFloors: 1,
    mainSwitchA: 160,
    hasMando: false,
    hasTelecom: false,
    exterior: false,
  }

  saveCalculatorInputs(storage, { ...sampleInputs, meterCenter: defaults })
  const snapshot = JSON.parse(storage.getItem(CALCULATOR_INPUTS_STORAGE_KEY))
  assert.equal('meterCenter' in snapshot, false, 'the untouched centre is not project data')

  saveCalculatorInputs(storage, {
    housing: [], locals: [], garages: [], elevators: [], motors: [], otherLoads: [],
    parking: 0, irveOption: 1, meterCenter: defaults,
  })
  assert.equal(storage.getItem(CALCULATOR_INPUTS_STORAGE_KEY), null, 'an empty project with the default centre leaves no snapshot')
})

test('persists the interior circuits of a supply and rejects a malformed snapshot', () => {
  const circuits = [{ id: 'c1', description: 'Alumbrado', use: 'alumbrado', powerW: 500, lengthM: 12 }]
  const storage = createMemoryStorage()

  saveCalculatorInputs(storage, { ...sampleInputs, derivations: [{ ...sampleDerivation, interiorCircuits: circuits }] })
  assert.deepEqual(loadCalculatorInputs(storage).derivations[0].interiorCircuits, circuits, 'the board survives a reload')

  storage.setItem(CALCULATOR_INPUTS_STORAGE_KEY, JSON.stringify({
    version: 6,
    ...sampleInputs,
    derivations: [{ ...sampleDerivation, interiorCircuits: [{ ...circuits[0], use: 'otro' }] }],
  }))
  const loaded = loadCalculatorInputs(storage)
  assert.equal(loaded, null, 'a malformed board rejects the snapshot atomically')
})

test('persists the circuit lengths of a dwelling', () => {
  const interior = { contractedPowerW: 5750, circuits: 5, hasSurge: false, lengths: { C1: 20, C2: 15.5 } }
  const storage = createMemoryStorage()

  saveCalculatorInputs(storage, { ...sampleInputs, derivations: [{ ...sampleDerivation, interior }] })
  assert.deepEqual(loadCalculatorInputs(storage).derivations[0].interior, interior, 'the lengths survive a reload')
})

test('persists the insulation resistance declared for a dwelling', () => {
  const interior = { contractedPowerW: 5750, circuits: 5, hasSurge: false, insulationKohm: 0.5 }
  const storage = createMemoryStorage()

  saveCalculatorInputs(storage, { ...sampleInputs, derivations: [{ ...sampleDerivation, interior }] })
  assert.deepEqual(loadCalculatorInputs(storage).derivations[0].interior, interior, 'the insulation value survives a reload')
})

test('persists the general differential type declared for a dwelling', () => {
  const interior = { contractedPowerW: 5750, circuits: 5, hasSurge: false, hasDifferential: true, differentialType: 'A' }
  const storage = createMemoryStorage()

  saveCalculatorInputs(storage, { ...sampleInputs, derivations: [{ ...sampleDerivation, interior }] })
  assert.deepEqual(loadCalculatorInputs(storage).derivations[0].interior, interior, 'the differential type survives a reload')
})

test('persists the C4 split declared for a dwelling', () => {
  const interior = { contractedPowerW: 5750, circuits: 5, hasSurge: false, c4Mode: 2, c4Pair: 'lavavajillas-termo' }
  const storage = createMemoryStorage()

  saveCalculatorInputs(storage, { ...sampleInputs, derivations: [{ ...sampleDerivation, interior }] })
  assert.deepEqual(loadCalculatorInputs(storage).derivations[0].interior, interior, 'the mode and the pair survive a reload')
})

test('rejects an invalid C4 split instead of keeping it in a snapshot', () => {
  for (const patch of [{ c4Mode: 4 }, { c4Mode: '2' }, { c4Pair: 'invented' }, { c4Pair: 3 }]) {
    const interior = { contractedPowerW: 5750, circuits: 7, hasSurge: false, ...patch }
    const storage = createMemoryStorage()

    saveCalculatorInputs(storage, { ...sampleInputs, derivations: [{ ...sampleDerivation, interior }] })
    assert.equal(loadCalculatorInputs(storage), null, `rejects ${JSON.stringify(patch)}`)
  }
})

test('persists the differential devices declared for a dwelling', () => {
  const differentials = [
    { id: 'D1', type: 'A', sensitivityMa: 30, selective: false, circuits: ['C1', 'C2'] },
    { id: 'D2', type: 'B', sensitivityMa: 30, selective: false, rdcDd: false, circuits: ['C13'] },
  ]
  const interior = { contractedPowerW: 5750, circuits: 5, hasSurge: false, differentials }
  const storage = createMemoryStorage()

  saveCalculatorInputs(storage, { ...sampleInputs, derivations: [{ ...sampleDerivation, interior }] })
  assert.deepEqual(loadCalculatorInputs(storage).derivations[0].interior.differentials, differentials, 'the devices and their assignments survive a reload')
})

test('rejects a malformed differential device instead of keeping it in a snapshot', () => {
  for (const differential of [{ type: 'Z' }, { sensitivityMa: 90 }, { sensitivityMa: 300 }, { circuits: [3] }, { selective: 'yes' }]) {
    const interior = { contractedPowerW: 5750, circuits: 5, hasSurge: false, differentials: [{ id: 'D1', ...differential }] }
    const storage = createMemoryStorage()

    saveCalculatorInputs(storage, { ...sampleInputs, derivations: [{ ...sampleDerivation, interior }] })
    assert.equal(loadCalculatorInputs(storage), null, `rejects ${JSON.stringify(differential)}`)
  }
})

test('persists the section override declared for a dwelling', () => {
  const interior = { contractedPowerW: 5750, circuits: 5, hasSurge: false, sectionOverride: { C1: 6, C2: 2.5 } }
  const storage = createMemoryStorage()

  saveCalculatorInputs(storage, { ...sampleInputs, derivations: [{ ...sampleDerivation, interior }] })
  assert.deepEqual(loadCalculatorInputs(storage).derivations[0].interior.sectionOverride, interior.sectionOverride, 'the section override survives a reload')
})

test('rejects an invalid section override instead of keeping it in a snapshot', () => {
  for (const sectionOverride of [{ C1: -1 }, { C1: '2.5' }, { C1: null }]) {
    const interior = { contractedPowerW: 5750, circuits: 5, hasSurge: false, sectionOverride }
    const storage = createMemoryStorage()

    saveCalculatorInputs(storage, { ...sampleInputs, derivations: [{ ...sampleDerivation, interior }] })
    assert.equal(loadCalculatorInputs(storage), null, `rejects ${JSON.stringify(sectionOverride)}`)
  }
})

test('persists the surge protector type declared for a dwelling', () => {
  const interior = { contractedPowerW: 5750, circuits: 5, hasSurge: true, surgeType: 'tipo2' }
  const storage = createMemoryStorage()

  saveCalculatorInputs(storage, { ...sampleInputs, derivations: [{ ...sampleDerivation, interior }] })
  assert.deepEqual(loadCalculatorInputs(storage).derivations[0].interior, interior, 'the surge type survives a reload')
})

test('persists the dwelling rooms and their systems', () => {
  const interior = {
    contractedPowerW: 5750,
    circuits: 5,
    hasSurge: false,
    lengths: { C1: 20 },
    rooms: [{ id: 'room-1', type: 'salon', area: 20, length: 0 }],
    hasHeating: true,
    hasCooling: false,
    hasDryer: true,
  }
  const storage = createMemoryStorage()

  saveCalculatorInputs(storage, { ...sampleInputs, derivations: [{ ...sampleDerivation, housingAreaM2: 90, interior }] })
  assert.deepEqual(loadCalculatorInputs(storage).derivations[0].interior, interior, 'the rooms survive a reload')
  assert.equal(loadCalculatorInputs(storage).derivations[0].housingAreaM2, 90, 'the dwelling surface survives a reload')
})

test('does not migrate a prior-alpha single DI snapshot', () => {
  const { id, kind, label, sourceKey, system, ...di } = sampleDerivation
  const storage = createMemoryStorage({
    [CALCULATOR_INPUTS_STORAGE_KEY]: JSON.stringify({ version: 1, ...sampleInputs, di }),
  })

  const loaded = loadCalculatorInputs(storage)
  assert.equal(loaded, null)
})

test('rejects invalid derivations instead of discarding invalid project data', () => {
  const storage = createMemoryStorage({
    [CALCULATOR_INPUTS_STORAGE_KEY]: JSON.stringify({
      version: 6,
      ...sampleInputs,
      derivations: [{ ...sampleDerivation, system: 'invented' }],
    }),
  })

  const loaded = loadCalculatorInputs(storage)
  assert.equal(loaded, null, 'invalid derivations reject the snapshot')
})

test('persists the LGA power mode', () => {
  const storage = createMemoryStorage()

  saveCalculatorInputs(storage, { ...sampleInputs, lgaPowerMode: 'manual' })
  assert.equal(loadCalculatorInputs(storage).lgaPowerMode, 'manual')

  saveCalculatorInputs(storage, { ...sampleInputs, lgaPowerMode: 'auto' })
  assert.equal(loadCalculatorInputs(storage).lgaPowerMode, 'auto')
})

test('opens a first visit with the example building', () => {
  const storage = createMemoryStorage()

  assert.equal(opensWithExample(storage, false), true, 'no saved project and no mark means a first visit')
})

test('keeps a deliberate clear across a reload', () => {
  const storage = createMemoryStorage()

  clearProjectData(storage)
  setClearedProjectMark(storage, true)

  assert.equal(marksClearedProject(storage), true)
  assert.equal(opensWithExample(storage, false), false, 'an emptied project stays empty instead of refilling with the example')
})

test('loading the example again retires the cleared mark', () => {
  const storage = createMemoryStorage({ [NEW_PROJECT_STORAGE_KEY]: '1' })

  setClearedProjectMark(storage, false)

  assert.equal(storage.getItem(NEW_PROJECT_STORAGE_KEY), null)
  assert.equal(opensWithExample(storage, false), true)
})

test('never overwrites a restored project with the example', () => {
  const storage = createMemoryStorage()
  saveCalculatorInputs(storage, sampleInputs)

  assert.equal(opensWithExample(storage, true), false, 'saved inputs win over the example seed')
})

test('falls back to the example when storage is unavailable', () => {
  const blocked = {
    getItem() { throw new Error('blocked') },
    setItem() { throw new Error('blocked') },
    removeItem() { throw new Error('blocked') },
  }

  assert.equal(opensWithExample(blocked, false), true, 'an unreadable mark must not hide the example')
  assert.doesNotThrow(() => setClearedProjectMark(blocked, true))
})

/**
 * Hoja 2 of the ELEC-3: the project data the sheet prints. Like the letterhead it
 * lives in the project info block, outside the versioned snapshot, and every field
 * is a string. Number, floor, door, local surface and ground resistance are not
 * here: they belong to each installation and travel inside its derivation.
 */
const hojaTwoProjectInfo = {
  titularName: 'Ana Pérez Ruiz',
  uso: 'Vivienda habitual',
  addressCity: 'Girona',
  addressPostalCode: '17001',
  floors: '4',
  installType: 'reforma',
  distributorName: 'e-Distribución',
}

/** The installation data a dwelling declares, stored as text inside its derivation. */
const sampleAdministrative = {
  numero: '12',
  piso: '3º',
  puerta: 'B',
  superficieLocalM2: '84.6',
  resistenciaTierraOhm: '12.5',
  titularName: 'Ana Pérez Ruiz',
}

/**
 * La empresa instaladora también es del proyecto (S7): el NIF y el carné viajan
 * en el mismo bloque que el nombre, la dirección, el teléfono y el correo.
 */
const installerCompanyIds = {
  companyNif: 'B12345678',
  installerNumber: 'IB-01234',
}

const sampleProjectInfo = {
  companyName: 'Estudio',
  companyAddress: 'Calle 1',
  workAddress: 'Obra 2',
  phone: '600 000 000',
  email: 'obra@example.com',
  logo: 'data:image/png;base64,AAAA',
  ...hojaTwoProjectInfo,
  ...installerCompanyIds,
}

const sampleLine = {
  powerW: 5750,
  voltageV: 230,
  cosPhi: 1,
  lengthM: 20,
  maxDropPercent: 1,
  method: 'B1',
  insulation: 'PVC',
  circuits: 1,
  protectionA: 0,
  neutralSection: 16,
  peSection: 16,
  controlSection: 1.5,
  tubeDiameter: 40,
  installation: 'air',
  layout: 'embedded',
  layers: 1,
  tubes: 1,
}

const exportedInputs = {
  ...sampleInputs,
  lga: { ...sampleLine, powerW: 12000, voltageV: 400 },
  lgaPowerMode: 'manual',
  di: { ...sampleLine },
  derivations: [sampleDerivation],
}

/**
 * The shape `Descargar datos → JSON` writes: `inputs` has no `version`, and the
 * derived blocks travel alongside it.
 */
function exportedProject(overrides = {}) {
  return {
    exportedAt: '2026-11-03T00:00:00.000Z',
    projectInfo: sampleProjectInfo,
    inputs: exportedInputs,
    settings: { basicHousingPower: 9999 },
    calculations: { p1: 1 },
    lines: { lga: { inputs: {}, result: {} }, di: { inputs: {}, result: {} } },
    project: { lga: {}, derivations: [], summary: {} },
    ...overrides,
  }
}

test('a downloaded project file restores its inputs, project data and parameters', () => {
  const parsed = readProjectExport(JSON.stringify(exportedProject()))

  assert.equal(parsed.ok, true, 'a file written by the JSON export is accepted')
  assert.deepEqual(parsed.project.inputs, exportedInputs)
  assert.deepEqual(parsed.project.projectInfo, sampleProjectInfo)
  assert.deepEqual(parsed.project.settings, { ...DEFAULT_CALCULATION_SETTINGS, basicHousingPower: 9999 })
})

test('only the persisted blocks are restored, never the derived ones', () => {
  const parsed = readProjectExport(JSON.stringify(exportedProject({ extra: 'ignored' })))

  assert.equal(parsed.ok, true, 'an unknown top-level key does not discard the project')
  assert.deepEqual(
    Object.keys(parsed.project).sort(),
    ['inputs', 'projectInfo', 'settings'],
    'calculations, lines and project stay out of the restored project',
  )
})

test('a file that is not JSON is rejected with its own reason', () => {
  const parsed = readProjectExport('{ esto no es json')

  assert.equal(parsed.ok, false)
  assert.match(parsed.error, /JSON/i)
  assert.equal(parsed.project, undefined, 'a rejected file leaves nothing to apply')
})

test('an empty file is rejected instead of clearing the project', () => {
  for (const text of ['', '   ']) {
    const parsed = readProjectExport(text)

    assert.equal(parsed.ok, false, `"${text}" carries no project`)
    assert.match(parsed.error, /vac[ií]o/i)
    assert.equal(parsed.project, undefined)
  }
})

test('a raw storage snapshot is not accepted as a project file', () => {
  const parsed = readProjectExport(JSON.stringify({ version: 6, ...sampleInputs }))

  assert.equal(parsed.ok, false, 'the import reads the export, not the internal snapshot')
  assert.match(parsed.error, /proyecto/i)
  assert.equal(parsed.project, undefined)
})

test('one malformed row rejects the whole file and applies nothing', () => {
  const parsed = readProjectExport(JSON.stringify(exportedProject({
    inputs: { ...exportedInputs, housing: [{ level: 'Media', power: 5750, homes: 1, area: 90 }] },
  })))

  assert.equal(parsed.ok, false)
  assert.match(parsed.error, /Campo inputs\.housing\[0\]\.level/)
  assert.equal(parsed.project, undefined, 'the valid rows are not applied on their own')
})

test('project data from the file is sanitised field by field', () => {
  const parsed = readProjectExport(JSON.stringify(exportedProject({
    projectInfo: { companyName: 42, phone: null, email: 'obra@example.com', intruso: 'x' },
  })))

  assert.equal(parsed.ok, true, 'a malformed field never discards the calculation data')
  assert.deepEqual(parsed.project.projectInfo, {
    companyName: '',
    companyAddress: '',
    workAddress: '',
    phone: '',
    email: 'obra@example.com',
    logo: '',
    titularName: '',
    uso: '',
    addressCity: '',
    addressPostalCode: '',
    floors: '',
    installType: '',
    distributorName: '',
    companyNif: '',
    installerNumber: '',
  })
})

test('S7: el NIF y el número de instalador son datos del proyecto, vacíos por defecto', () => {
  const missing = readProjectExport(JSON.stringify(exportedProject({ projectInfo: { companyName: 'Estudio' } })))
  assert.equal(missing.ok, true)
  for (const key of ['companyNif', 'installerNumber']) {
    assert.equal(missing.project.projectInfo[key], '', `${key} is empty when the file does not declare it`)
  }

  const declared = readProjectExport(JSON.stringify(exportedProject()))
  assert.equal(declared.ok, true)
  for (const [key, value] of Object.entries(installerCompanyIds)) {
    assert.equal(declared.project.projectInfo[key], value, `${key} survives the round-trip`)
  }
})

test('S7: un NIF o un carné malformado se vacía, nunca se adivina', () => {
  const parsed = readProjectExport(JSON.stringify(exportedProject({
    projectInfo: { ...sampleProjectInfo, companyNif: 42, installerNumber: null },
  })))

  assert.equal(parsed.ok, true, 'a malformed field never discards the project')
  assert.equal(parsed.project.projectInfo.companyNif, '')
  assert.equal(parsed.project.projectInfo.installerNumber, '')
  assert.deepEqual(
    Object.keys(parsed.project.projectInfo).sort(),
    [...Object.keys(sampleProjectInfo)].sort(),
    'las dos claves nuevas entran en el bloque y ninguna otra',
  )
})

test('project data with no hoja 2 fields returns them empty, never guessed', () => {
  const empty = readProjectExport(JSON.stringify(exportedProject({ projectInfo: {} })))
  const withoutBlock = readProjectExport(JSON.stringify(exportedProject({ projectInfo: undefined })))

  assert.equal(empty.ok, true, 'a file without letterhead still loads its calculation data')
  assert.equal(withoutBlock.ok, true)
  for (const key of Object.keys(hojaTwoProjectInfo)) {
    assert.equal(empty.project.projectInfo[key], '', `${key} is empty when the file does not carry it`)
    assert.equal(withoutBlock.project.projectInfo[key], '', `${key} is empty when the file has no project data block`)
  }
  assert.deepEqual(withoutBlock.project.projectInfo, empty.project.projectInfo)
})

test('the hoja 2 fields round-trip as the strings that were stored', () => {
  const parsed = readProjectExport(JSON.stringify(exportedProject()))

  assert.equal(parsed.ok, true)
  for (const [key, value] of Object.entries(hojaTwoProjectInfo)) {
    assert.equal(parsed.project.projectInfo[key], value, `${key} survives the round-trip`)
  }
})

test('S2: el número de plantas del proyecto viaja en el JSON exportado', () => {
  const parsed = readProjectExport(JSON.stringify(exportedProject({
    projectInfo: { ...sampleProjectInfo, floors: '6' },
  })))
  assert.equal(parsed.ok, true)
  assert.equal(parsed.project.projectInfo.floors, '6')

  const missing = readProjectExport(JSON.stringify(exportedProject({
    projectInfo: { companyName: 'Estudio' },
  })))
  assert.equal(missing.ok, true)
  assert.equal(missing.project.projectInfo.floors, '', 'un archivo sin el campo lo deja vacío')
})

test('an unknown property in the stored project data is never surfaced', () => {
  const parsed = readProjectExport(JSON.stringify(exportedProject({
    projectInfo: { ...sampleProjectInfo, intruso: 'x', titular: 'otro nombre' },
  })))

  assert.equal(parsed.ok, true)
  assert.equal('intruso' in parsed.project.projectInfo, false, 'an extra key is not carried into the project')
  assert.equal('titular' in parsed.project.projectInfo, false, 'only the registered keys are read')
  assert.deepEqual(parsed.project.projectInfo, sampleProjectInfo)
})

test('a file without lines or derivations loads the load forecast only', () => {
  const { lga, lgaPowerMode, di, derivations, ...forecastOnly } = exportedInputs
  const parsed = readProjectExport(JSON.stringify(exportedProject({ inputs: forecastOnly })))

  assert.equal(parsed.ok, true)
  assert.deepEqual(parsed.project.inputs, forecastOnly)
  assert.equal('lga' in parsed.project.inputs, false)
  assert.equal('lgaPowerMode' in parsed.project.inputs, false, 'the power mode travels with the LGA')
  assert.equal('di' in parsed.project.inputs, false)
  assert.equal('derivations' in parsed.project.inputs, false)
})

test('a centre saved with the old enclosure field keeps its cabinet choice', () => {
  const legacy = {
    placement: 'concentrated',
    meters: null,
    concentrations: 1,
    cabinet: 'adosado',
    floor: 'baja',
    buildingFloors: 1,
    mainSwitchA: 160,
    hasMando: false,
    hasTelecom: false,
    exterior: false,
    enclosure: 'armario',
  }
  const storage = createMemoryStorage({
    [CALCULATOR_INPUTS_STORAGE_KEY]: JSON.stringify({ version: 6, ...sampleInputs, meterCenter: legacy }),
  })

  const migrated = loadCalculatorInputs(storage)
  assert.equal(migrated.meterCenter.assembly, 'armario', 'the legacy enclosure field is migrated')
  assert.equal('enclosure' in migrated.meterCenter, false, 'the legacy key is dropped')
  assert.equal(migrated.meterCenter.cabinet, 'adosado', 'the cabinet survives')
})

test('an imported meter centre is restored, and a malformed one rejects the whole file', () => {
  const meterCenter = {
    placement: 'concentrated',
    meters: null,
    concentrations: 2,
    assembly: 'local',
    cabinet: 'adosado',
    floor: 'intermedias',
    buildingFloors: 14,
    mainSwitchA: 160,
    hasMando: false,
    hasTelecom: true,
    exterior: true,
  }

  const ok = readProjectExport(JSON.stringify(exportedProject({ inputs: { ...exportedInputs, meterCenter } })))
  assert.equal(ok.ok, true, 'a valid centre is accepted')
  assert.deepEqual(ok.project.inputs.meterCenter, meterCenter, 'every field round-trips')

  const broken = readProjectExport(JSON.stringify(exportedProject({
    inputs: { ...exportedInputs, meterCenter: { ...meterCenter, placement: 'otra' } },
  })))
  assert.equal(broken.ok, false, 'an unknown placement rejects the file instead of losing the block')
})

test('unknown keys inside the file inputs never reach the calculator', () => {
  const parsed = readProjectExport(JSON.stringify(exportedProject({
    inputs: { ...exportedInputs, version: 9, intruso: 'x' },
  })))

  assert.equal(parsed.ok, true)
  assert.equal('version' in parsed.project.inputs, false)
  assert.equal('intruso' in parsed.project.inputs, false)
})

test('S8: the snapshot is version 6 and a v5 snapshot is discarded, not migrated', () => {
  const storage = createMemoryStorage()

  saveCalculatorInputs(storage, sampleInputs)
  assert.equal(JSON.parse(storage.getItem(CALCULATOR_INPUTS_STORAGE_KEY)).version, 6)

  storage.setItem(CALCULATOR_INPUTS_STORAGE_KEY, JSON.stringify({ version: 5, ...sampleInputs }))
  assert.equal(loadCalculatorInputs(storage), null, 'the snapshot from before the installation data moved is retired')
  assert.deepEqual(validatePersistedCalculatorInputs(storage), {
    field: 'version',
    reason: 'unsupported snapshot version; expected 6',
  })
})

test('S8: a derivation carries its installation data inside the snapshot', () => {
  const storage = createMemoryStorage()
  const dwelling = { ...sampleDerivation, administrative: sampleAdministrative }

  saveCalculatorInputs(storage, { ...sampleInputs, derivations: [dwelling] })

  const snapshot = JSON.parse(storage.getItem(CALCULATOR_INPUTS_STORAGE_KEY))
  assert.deepEqual(snapshot.derivations[0].administrative, sampleAdministrative, 'the block is written inside the derivation')

  const loaded = loadCalculatorInputs(storage)
  assert.deepEqual(loaded.derivations, [dwelling], 'every field survives a reload')
  for (const [key, value] of Object.entries(loaded.derivations[0].administrative)) {
    assert.equal(typeof value, 'string', `${key} stays declared text, converted at the edge`)
  }
})

test('S8: a malformed administrative block names the field and rejects the snapshot', () => {
  const cases = {
    'a block that is not an object': { administrative: ['12'], field: 'inputs.derivations[0].administrative' },
    'a field that is not declared text': { administrative: { ...sampleAdministrative, piso: 3 }, field: 'inputs.derivations[0].administrative.piso' },
    'a field the snapshot does not register': { administrative: { ...sampleAdministrative, altura: '3' }, field: 'inputs.derivations[0].administrative.altura' },
  }

  for (const [name, { administrative, field }] of Object.entries(cases)) {
    const storage = createMemoryStorage({
      [CALCULATOR_INPUTS_STORAGE_KEY]: JSON.stringify({
        version: 6,
        ...sampleInputs,
        derivations: [{ ...sampleDerivation, administrative }],
      }),
    })

    assert.equal(validatePersistedCalculatorInputs(storage)?.field, field, `${name}: the diagnostic names the field`)
    assert.equal(loadCalculatorInputs(storage), null, `${name}: the snapshot is rejected instead of half-read`)
  }
})

test('S8: the project data no longer carries the installation fields', () => {
  const parsed = readProjectExport(JSON.stringify(exportedProject({
    projectInfo: {
      ...sampleProjectInfo,
      addressNumber: '12',
      addressFloor: '3º',
      addressDoor: 'B',
      groundResistanceOhm: '12,5',
      localAreaM2: '84,6',
    },
  })))

  assert.equal(parsed.ok, true)
  for (const key of ['addressNumber', 'addressFloor', 'addressDoor', 'groundResistanceOhm', 'localAreaM2']) {
    assert.equal(key in parsed.project.projectInfo, false, `${key} belongs to the installation, not to the project`)
  }
  assert.deepEqual(parsed.project.projectInfo, sampleProjectInfo, 'the project keeps only what belongs to the building')
})

test('S8: the project file carries the installation data of each derivation', () => {
  const dwelling = { ...sampleDerivation, administrative: sampleAdministrative }
  const parsed = readProjectExport(JSON.stringify(exportedProject({
    inputs: { ...exportedInputs, derivations: [dwelling] },
  })))

  assert.equal(parsed.ok, true, 'the derivation travels in the export inputs, as it always has')
  assert.deepEqual(parsed.project.inputs.derivations, [dwelling], 'the per-dwelling data round-trips through the export')

  const broken = readProjectExport(JSON.stringify(exportedProject({
    inputs: { ...exportedInputs, derivations: [{ ...dwelling, administrative: { ...sampleAdministrative, numero: 12 } }] },
  })))
  assert.equal(broken.ok, false, 'a malformed block rejects the file instead of losing it silently')
  assert.match(broken.error, /inputs\.derivations\[0\]\.administrative\.numero/)
})

// ---------------------------------------------------------------------------
// Plan 009 · los nombres opcionales se guardan y se recuperan (S2-S4, S9)
// ---------------------------------------------------------------------------

const namedProject = {
  ...sampleInputs,
  housing: [{ id: 'a1b2c3d4', level: 'Básica', power: 5750, homes: 3, area: 90, dwellingNames: ['Baja', 'Ático', ''] }],
  locals: [{ id: 'b1c2d3e4', name: 'Local 1', customName: 'Panadería', type: 'Comercial/oficina', area: 40, real: 0 }],
}

test('los nombres opcionales sobreviven al guardado y a la recarga', () => {
  const storage = createMemoryStorage()
  saveCalculatorInputs(storage, namedProject)
  const restored = loadCalculatorInputs(storage)
  assert.deepEqual(restored.housing[0].dwellingNames, ['Baja', 'Ático', ''])
  assert.equal(restored.locals[0].customName, 'Panadería')
})

test('los nombres se guardan recortados, sin perder el hueco de cada vivienda', () => {
  const storage = createMemoryStorage()
  saveCalculatorInputs(storage, {
    ...namedProject,
    housing: [{ ...namedProject.housing[0], dwellingNames: ['  Baja  ', '   ', 'Ático'] }],
    locals: [{ ...namedProject.locals[0], customName: '  Panadería  ' }],
  })
  const snapshot = JSON.parse(storage.getItem(CALCULATOR_INPUTS_STORAGE_KEY))
  assert.deepEqual(snapshot.housing[0].dwellingNames, ['Baja', '', 'Ático'])
  assert.equal(snapshot.locals[0].customName, 'Panadería')
})

test('un proyecto guardado antes de los nombres carga sin inventarlos', () => {
  const storage = createMemoryStorage()
  saveCalculatorInputs(storage, sampleInputs)
  const restored = loadCalculatorInputs(storage)
  assert.equal(restored.locals[0].customName, undefined)
  assert.equal(restored.housing[0].dwellingNames, undefined)
  assert.equal(restored.locals[0].name, 'Local 1')
})

test('los nombres no tocan el resto del proyecto guardado', () => {
  const storage = createMemoryStorage()
  saveCalculatorInputs(storage, namedProject)
  const restored = loadCalculatorInputs(storage)
  assert.equal(restored.housing[0].power, 5750)
  assert.equal(restored.housing[0].homes, 3)
  assert.equal(restored.housing[0].area, 90)
  assert.equal(restored.locals[0].area, 40)
  assert.equal(restored.locals[0].type, 'Comercial/oficina')
  assert.equal(restored.locals[0].name, 'Local 1')
})

// S5: los huecos de un grupo reducido no se pierden ni se mudan de vivienda
test('los nombres de viviendas inactivas sobreviven a reducir y reampliar el grupo', () => {
  const storage = createMemoryStorage()
  const row = { id: 'a1b2c3d4', level: 'Básica', power: 5750, homes: 2, area: 90, dwellingNames: ['Baja', 'Ático', 'Tercero'] }
  saveCalculatorInputs(storage, { ...sampleInputs, housing: [row] })
  const shrunk = loadCalculatorInputs(storage)
  assert.deepEqual(shrunk.housing[0].dwellingNames, ['Baja', 'Ático', 'Tercero'], 'el hueco inactivo se guarda, no se descarta')
  saveCalculatorInputs(storage, { ...shrunk, housing: [{ ...shrunk.housing[0], homes: 3 }] })
  assert.deepEqual(loadCalculatorInputs(storage).housing[0].dwellingNames, ['Baja', 'Ático', 'Tercero'], 'reampliar devuelve cada nombre a su vivienda')
})

// S4: un nombre inservible no puede borrar el proyecto guardado
test('un nombre no textual en el snapshot no descarta el proyecto entero', () => {
  const storage = createMemoryStorage()
  saveCalculatorInputs(storage, {
    ...sampleInputs,
    housing: [{ ...sampleInputs.housing[0], dwellingNames: [null, 42, 'Ático'] }],
    locals: [{ ...sampleInputs.locals[0], customName: 42 }],
  })
  const restored = loadCalculatorInputs(storage)
  assert.notEqual(restored, null, 'el proyecto tiene que seguir cargando; el nombre inválido queda sin nombre')
  assert.deepEqual(restored.housing[0].dwellingNames, ['', '', 'Ático'])
  assert.equal(restored.locals[0].customName, undefined)
  assert.equal(restored.locals[0].area, 40, 'el resto de la previsión sobrevive')
  assert.equal(restored.locals[0].name, 'Local 1')
})
