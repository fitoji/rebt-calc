import assert from 'node:assert/strict'
import test from 'node:test'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import {
  CALCULATOR_INPUTS_STORAGE_KEY,
  loadCalculatorInputs,
  readProjectExport,
  saveCalculatorInputs,
  validatePersistedCalculatorInputs,
} from '../lib/calculator-storage.ts'
import {
  buildDerivations,
  calculateProject,
  createRowId,
  mergeDerivations,
  migrateProjectInputs,
} from '../lib/project-model.ts'

/**
 * Identidad estable de las filas de la previsión y de sus derivaciones (S1-S8).
 *
 * Lo que sobrevive entre regeneraciones es el `id` de la derivación, y ese id
 * sale del `id` de su fila. Las pruebas usan snapshots y previsiones reales: un
 * proyecto anterior —filas sin id, derivaciones posicionales y ediciones en
 * longitudes, secciones, protecciones, cuadros, circuitos y datos
 * administrativos— se restaura y se regenera con el código de la calculadora.
 */

function createMemoryStorage(initialEntries = {}) {
  const values = new Map(Object.entries(initialEntries))

  return {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: key => values.delete(key),
  }
}

const storedSnapshot = (inputs) => createMemoryStorage({
  [CALCULATOR_INPUTS_STORAGE_KEY]: JSON.stringify(inputs),
})

const withoutId = ({ id, ...rest }) => rest

/**
 * Sustituye `globalThis.crypto` mientras corre el bloque, para reproducir un
 * despliegue `http://` (sin `randomUUID`) y un entorno sin entropía.
 */
const withGlobalCrypto = (replacement, run) => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'crypto')
  Object.defineProperty(globalThis, 'crypto', { value: replacement, configurable: true, writable: true })
  try {
    return run()
  } finally {
    if (original) Object.defineProperty(globalThis, 'crypto', original)
    else delete globalThis.crypto
  }
}

/** Relleno pseudoaleatorio: lo que la app real recibe de `getRandomValues`. */
const fillRandom = bytes => {
  for (let index = 0; index < bytes.length; index += 1) bytes[index] = Math.floor(Math.random() * 256)
  return bytes
}

const throwingGenerator = message => () => { throw new Error(message) }

const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex')

const line = {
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

const administrative = {
  titularName: 'Comunidad Roble 4',
  numero: '4',
  piso: '1',
  puerta: 'A',
  superficieLocalM2: '96',
  resistenciaTierraOhm: '8',
}

const dwellingInterior = {
  contractedPowerW: 5750,
  circuits: 5,
  hasSurge: true,
  lengths: { C1: 20, C2: 15.5 },
  rooms: [{ id: 'room-0', type: 'salon', area: 24, length: 0, C1: 4 }],
  sectionOverride: { C1: 6 },
  pointsOverride: { C2: 4 },
}

const legacyDerivation = (id, kind, sourceKey, extra = {}) => ({
  ...line,
  id,
  kind,
  label: id,
  sourceKey,
  system: 'single-phase',
  ...extra,
})

/**
 * Proyecto guardado por la versión anterior: ninguna fila lleva `id` y las
 * derivaciones llevan el esquema posicional con todas sus ediciones encima.
 */
const legacySnapshot = () => ({
  version: 6,
  housing: [
    { level: 'Básica', power: 5750, homes: 2, area: 90 },
    { level: 'Elevada', power: 9200, homes: 1, area: 130 },
    { level: 'Básica', power: 5750, homes: 1, area: 70 },
  ],
  locals: [
    { name: 'Local 1', type: 'Comercial/oficina', area: 40, real: 3450 },
    { name: 'Local 2', type: 'Industria', area: 60, real: 10350 },
  ],
  garages: [
    { name: 'Garaje 1', ventilation: 'Forzada', area: 120, plazas: 12 },
    { name: 'Garaje 2', ventilation: 'Natural', area: 80, plazas: 4 },
  ],
  elevators: [{ name: 'Ascensor 1', ita: 'ITA-1', power: 4000, unit: 'W' }],
  motors: [{ name: 'Motor 1', power: 2, unit: 'CV' }],
  otherLoads: [],
  parking: 12,
  irveOption: 2,
  lga: { ...line, powerW: 40000, voltageV: 400 },
  di: { ...line },
  derivations: [
    legacyDerivation('dwelling-0-0', 'dwelling', 'housing:0', {
      label: 'Vivienda 1',
      powerW: 5750,
      housingIgaA: 25,
      housingAreaM2: 90,
      lengthM: 14,
      maxDropPercent: 2.5,
      method: 'B2',
      insulation: 'XLPE',
      circuits: 2,
      protectionA: 25,
      neutralSection: 10,
      peSection: 10,
      sectionOverride: 6,
      gammaOverride: 56,
      administrative,
      interior: dwellingInterior,
      interiorCircuits: [{ id: 'c1', description: 'Alumbrado', use: 'alumbrado', powerW: 500, lengthM: 12 }],
    }),
    legacyDerivation('dwelling-0-1', 'dwelling', 'housing:0', { label: 'Vivienda 2', powerW: 5750, housingIgaA: 25, lengthM: 33 }),
    legacyDerivation('dwelling-1-0', 'dwelling', 'housing:1', { label: 'Vivienda 3', powerW: 9200, housingIgaA: 40, housingAreaM2: 130, lengthM: 21 }),
    legacyDerivation('dwelling-2-0', 'dwelling', 'housing:2', { label: 'Vivienda 4', powerW: 5750, housingIgaA: 25, housingAreaM2: 70, lengthM: 12 }),
    legacyDerivation('local-0', 'local', 'local:0', { label: 'Local 2', powerW: 3450, lengthM: 31, protectionA: 20 }),
    legacyDerivation('local-1', 'local', 'local:1', { label: 'Local 3', system: 'three-phase', voltageV: 400, powerW: 10350, lengthM: 27 }),
    legacyDerivation('local-5', 'local', 'local:5', { label: 'Local borrado', powerW: 3450 }),
    legacyDerivation('garage-0', 'garage', 'garage:0', { label: 'Garaje 1', powerW: 2400, lengthM: 19 }),
    legacyDerivation('garage-1', 'garage', 'garage:1', { label: 'Garaje 2', powerW: 2000, lengthM: 44 }),
    legacyDerivation('garage-7', 'garage', 'garage:7', { label: 'Garaje borrado', powerW: 2000 }),
    legacyDerivation('common-services', 'common-services', 'common-services', { label: 'Servicios generales', system: 'three-phase', voltageV: 400, powerW: 8600, lengthM: 8 }),
    legacyDerivation('irve', 'irve', 'irve', { label: 'Recarga de vehículos eléctricos', system: 'three-phase', voltageV: 400, powerW: 20000 }),
    legacyDerivation('custom-manual', 'custom', null, { label: 'Derivación declarada a mano', powerW: 4000 }),
  ],
})

const loadResult = { localPowers: [3450, 10350], garagePowers: [2400, 2000], p2: 8600, p5: 20000 }

/** La previsión tal como la arma la calculadora desde las filas restauradas. */
const loadOf = inputs => ({
  housing: inputs.housing,
  locals: inputs.locals,
  garages: inputs.garages,
  parking: inputs.parking,
  irveOption: inputs.irveOption,
})

const restoredLegacy = () => {
  const restored = loadCalculatorInputs(storedSnapshot(legacySnapshot()))
  assert.ok(restored, 'el snapshot anterior se restaura')
  return restored
}

test('S1: la identidad de una fila son `r` y doce caracteres hexadecimales, y cada fila recibe la suya', () => {
  const ids = Array.from({ length: 64 }, () => createRowId())

  for (const id of ids) assert.match(id, /^r[0-9a-f]{12}$/, `id inesperado: ${id}`)
  assert.equal(new Set(ids).size, ids.length, 'dos filas no pueden compartir identidad')
})

test('S1: el id de fila no depende de crypto.randomUUID, que sólo existe en contexto seguro', () => {
  // `crypto.randomUUID` no está en `http://`; `getRandomValues` sí. El test
  // sustituye el objeto entero, así que llamar a randomUUID lanzaría.
  const deterministic = withGlobalCrypto({ getRandomValues: bytes => bytes.fill(0xab) }, () => createRowId())
  assert.equal(deterministic, `r${'ab'.repeat(6)}`, 'seis bytes de crypto.getRandomValues, que sí funciona sin contexto seguro')

  const random = withGlobalCrypto({ getRandomValues: fillRandom }, () => Array.from({ length: 32 }, () => createRowId()))
  for (const id of random) assert.match(id, /^r[0-9a-f]{12}$/, `id inesperado sin randomUUID: ${id}`)
  assert.equal(new Set(random).size, random.length, 'sin randomUUID los ids siguen siendo distintos')

  const noCrypto = withGlobalCrypto(undefined, () => Array.from({ length: 32 }, () => createRowId()))
  for (const id of noCrypto) assert.match(id, /^r[0-9a-f]{12}$/, `id inesperado sin crypto: ${id}`)
  assert.equal(new Set(noCrypto).size, noCrypto.length, 'sin crypto se cae a Math.random y los ids siguen siendo distintos')
})

test('S1: un generador de entropía constante no cuelga la migración ni repite ids de fila', () => {
  // `crypto.getRandomValues` puede venir bloqueado o simulado y devolver siempre
  // los mismos bytes: reintentar sin límite dejaba la migración en un bucle
  // infinito. La secuencia de reserva la termina y sigue dando ids distintos.
  const { migrated, elapsed } = withGlobalCrypto({ getRandomValues: bytes => bytes.fill(0xff) }, () => {
    const started = Date.now()
    const result = migrateProjectInputs(legacySnapshot())
    return { migrated: result, elapsed: Date.now() - started }
  })

  const everyRowId = [...migrated.housing, ...migrated.locals, ...migrated.garages].map(row => row.id)
  assert.equal(everyRowId.length, 7, 'no se pierde ninguna fila')
  assert.equal(new Set(everyRowId).size, everyRowId.length, 'cada fila recibe un id distinto aunque la entropía sea constante')
  for (const id of everyRowId) assert.match(id, /^r[0-9a-f]{12}$/, `id inesperado: ${id}`)
  assert.ok(elapsed < 1000, `la migración termina en vez de reintentar sin límite (tardó ${elapsed} ms)`)
  assert.equal(migrated.derivations.some(derivation => derivation.id.includes('undefined')), false, 'y las derivaciones se renombran a esos ids')
})

test('S1: sin crypto.randomUUID el proyecto guardado se restaura con su id de fila y sus derivaciones', () => {
  const legacy = legacySnapshot()
  const restored = withGlobalCrypto({ getRandomValues: fillRandom }, () => loadCalculatorInputs(storedSnapshot(legacy)))

  assert.ok(restored, 'un despliegue http:// no pierde el proyecto guardado')
  const everyRowId = [...restored.housing, ...restored.locals, ...restored.garages].map(row => row.id)
  for (const id of everyRowId) assert.match(id, /^r[0-9a-f]{12}$/, `id inesperado: ${id}`)
  assert.equal(new Set(everyRowId).size, everyRowId.length, 'cada fila recibe un id distinto')
  for (const field of ['housing', 'locals', 'garages']) {
    restored[field].forEach((row, index) => assert.deepEqual(withoutId(row), legacy[field][index], `${field}[${index}] no cambia en nada más`))
  }

  const dwelling = restored.derivations.find(derivation => derivation.id === `dwelling-${restored.housing[0].id}-0`)
  assert.ok(dwelling, 'las derivaciones se renombran al id de su fila')
  assert.equal(dwelling.lengthM, 14, 'con sus ediciones')
  assert.deepEqual(dwelling.administrative, administrative, 'y sus datos administrativos')
  assert.equal(restored.derivations.some(derivation => derivation.id === 'local-0'), false, 'ningún id posicional sobrevive')
})

test('S3: una migración que falla deja el proyecto como estaba en vez de descartarlo', () => {
  const unusableCrypto = { getRandomValues() { throw new Error('sin entropía disponible') } }
  const legacy = legacySnapshot()

  const restored = withGlobalCrypto(unusableCrypto, () => loadCalculatorInputs(storedSnapshot(legacy)))
  assert.ok(restored, 'un proyecto que no se puede migrar sigue siendo un proyecto')
  assert.deepEqual(restored.housing, legacy.housing, 'las filas vuelven sin id, tal como estaban')
  assert.deepEqual(restored.derivations, legacy.derivations, 'y las derivaciones conservan su id posicional y todas sus ediciones')
  assert.equal(restored.derivations.find(derivation => derivation.id === 'dwelling-0-0').lengthM, 14, 'la edición sigue ahí')

  const parsed = withGlobalCrypto(unusableCrypto, () => readProjectExport(JSON.stringify({
    exportedAt: '2025-01-01T00:00:00.000Z',
    projectInfo: { companyName: 'Estudio' },
    inputs: legacy,
    settings: {},
    calculations: {},
  })))
  assert.equal(parsed.ok, true, 'la importación no rechaza el archivo por no poder migrarlo')
  assert.deepEqual(parsed.project.inputs.housing, legacy.housing, 'y entrega las filas sin migrar, no un proyecto vacío')
  assert.deepEqual(parsed.project.inputs.derivations, legacy.derivations, 'con sus derivaciones intactas')
})

test('S2: el id de la derivación sale del id de su fila', () => {
  const load = {
    housing: [
      { id: 'a1b2c3d4', level: 'Básica', power: 5750, homes: 2, area: 90 },
      { id: 'b1c2d3e4', level: 'Elevada', power: 9200, homes: 1, area: 130 },
    ],
    locals: [{ id: 'c1d2e3f4', name: 'Local 1', type: 'Comercial/oficina', area: 40, real: 0 }],
    garages: [{ id: 'd1e2f3a4', name: 'Garaje 1', ventilation: 'Forzada', area: 120, plazas: 12 }],
    parking: 12,
    irveOption: 2,
  }

  const derivations = buildDerivations(load, loadResult, line)

  assert.deepEqual(derivations.map(derivation => derivation.id), [
    'dwelling-a1b2c3d4-0',
    'dwelling-a1b2c3d4-1',
    'dwelling-b1c2d3e4-0',
    'local-c1d2e3f4',
    'common-services',
    'garage-d1e2f3a4',
    'irve',
  ], 'las derivaciones llevan el id de su fila; servicios generales e IRVE conservan el fijo')
  assert.equal(derivations[3].kind, 'local')
})

test('S3: restaurar un proyecto anterior conserva todas las ediciones y renombra las derivaciones', () => {
  const restored = restoredLegacy()
  const legacy = legacySnapshot()
  // Toda fila recibe un id; nada más de la fila cambia.
  for (const field of ['housing', 'locals', 'garages']) {
    assert.equal(restored[field].length, legacy[field].length)
    restored[field].forEach((row, index) => {
      assert.match(row.id, /^r[0-9a-f]{12}$/, `${field}[${index}] recibe un id`)
      assert.deepEqual(withoutId(row), legacy[field][index], `${field}[${index}] no cambia en nada más`)
    })
  }
  const everyRowId = [...restored.housing, ...restored.locals, ...restored.garages].map(row => row.id)
  assert.equal(new Set(everyRowId).size, everyRowId.length, 'los ids de las filas no se repiten')

  // Las derivaciones que siguen existiendo conservan cada campo y sólo cambian de id.
  const migratedIdOf = (derivation) => {
    const parts = derivation.id.split('-')
    if (derivation.kind === 'dwelling') {
      const row = restored.housing[Number(parts[1])]
      return row ? `dwelling-${row.id}-${parts[2]}` : null
    }
    if (derivation.kind === 'local') {
      const row = restored.locals[Number(parts[1])]
      return row ? `local-${row.id}` : null
    }
    if (derivation.kind === 'garage') {
      const row = restored.garages[Number(parts[1])]
      return row ? `garage-${row.id}` : null
    }
    return derivation.id
  }
  const previousById = new Map()
  for (const derivation of legacy.derivations) {
    const id = migratedIdOf(derivation)
    if (id != null) previousById.set(id, derivation)
  }

  for (const derivation of restored.derivations) {
    const previous = previousById.get(derivation.id)
    assert.ok(previous, `la derivación ${derivation.id} viene de una fila que existe`)
    assert.equal(derivation.sourceKey, previous.sourceKey, `${previous.id}: sourceKey sigue siendo posicional (L3)`)
    assert.deepEqual(withoutId(derivation), withoutId(previous), `${previous.id}: ninguna otra edición se pierde`)
  }

  const storedDwelling = restored.derivations.find(derivation => derivation.id === `dwelling-${restored.housing[0].id}-0`)
  assert.equal(storedDwelling.lengthM, 14, 'la longitud editada se conserva')
  assert.equal(storedDwelling.maxDropPercent, 2.5, 'la caída editada se conserva')
  assert.equal(storedDwelling.method, 'B2', 'el método editado se conserva')
  assert.equal(storedDwelling.insulation, 'XLPE', 'el aislamiento editado se conserva')
  assert.equal(storedDwelling.protectionA, 25, 'el calibre editado se conserva')
  assert.equal(storedDwelling.sectionOverride, 6, 'la sección fijada se conserva')
  assert.equal(storedDwelling.neutralSection, 10, 'la sección del neutro se conserva')
  assert.deepEqual(storedDwelling.administrative, administrative, 'los datos administrativos se conservan')
  assert.deepEqual(storedDwelling.interior, dwellingInterior, 'estancias, circuitos y longitudes interiores se conservan')
  assert.deepEqual(storedDwelling.interiorCircuits, legacy.derivations[0].interiorCircuits, 'los circuitos del cuadro se conservan')

  const secondUnit = restored.derivations.find(derivation => derivation.id === `dwelling-${restored.housing[0].id}-1`)
  assert.equal(secondUnit.lengthM, 33, 'la segunda vivienda de la fila conserva lo suyo')
  assert.equal(restored.derivations.find(derivation => derivation.id === `dwelling-${restored.housing[2].id}-0`).lengthM, 12, 'la última fila conserva lo suyo')

  assert.ok(restored.derivations.some(derivation => derivation.id === 'common-services'), 'servicios generales conserva su id fijo')
  assert.ok(restored.derivations.some(derivation => derivation.id === 'irve'), 'IRVE conserva su id fijo')
  assert.ok(restored.derivations.some(derivation => derivation.id === 'custom-manual'), 'una derivación declarada a mano no se renombra')

  assert.deepEqual(restored.lga, legacy.lga, 'la LGA no se toca')
  assert.deepEqual(restored.di, legacy.di, 'la DI base no se toca')
})

test('S4: la migración es idempotente: la segunda pasada no cambia nada ni crea ids', () => {
  const first = migrateProjectInputs(legacySnapshot())
  const second = migrateProjectInputs(first, () => { throw new Error('la segunda pasada no debe generar ids') })

  assert.deepEqual(second, first, 'un snapshot ya migrado se devuelve igual')
  assert.deepEqual(second.derivations.map(derivation => derivation.id), first.derivations.map(derivation => derivation.id), 'y en el mismo orden')

  const restored = restoredLegacy()
  const migrated = migrateProjectInputs(restored, () => { throw new Error('no se generan ids al reabrir') })
  assert.deepEqual(migrated, restored, 'reabrir un proyecto ya migrado tampoco lo cambia')
})

test('S4: un id de fila que sólo tiene dígitos no se confunde con un índice posicional', () => {
  const digits = ['12345678', '23456789', '34567890', '45678901', '56789012', '67890123', '78901234']
  let next = 0
  const first = migrateProjectInputs(legacySnapshot(), () => digits[next++])

  assert.ok(first.derivations.some(derivation => derivation.id === 'dwelling-12345678-0'), 'la primera vivienda lleva el id de su fila')
  const second = migrateProjectInputs(first, () => { throw new Error('un id de fila numérico ya migrado no se vuelve a generar') })
  assert.deepEqual(second, first, 'y la segunda pasada lo reconoce como identidad, no como índice')
  assert.equal(second.derivations.length, first.derivations.length, 'ninguna derivación se descarta por parecer posicional')
})

test('S4: la tercera pasada no cambia un byte, ni con un generador que lanza', () => {
  const first = migrateProjectInputs(legacySnapshot())
  const second = migrateProjectInputs(first)
  const third = migrateProjectInputs(second, throwingGenerator('la tercera pasada no debe generar ids'))

  assert.equal(digest(third), digest(second), 'el snapshot migrado se devuelve byte a byte igual')
  assert.deepEqual(third, second, 'y con la misma forma')
  assert.equal(third.derivations.length, second.derivations.length, 'ninguna derivación se descarta al reabrir')
})

test('S3: restaurar conserva campo por campo lo editado, también los puntos declarados', () => {
  const legacy = legacySnapshot()
  const original = legacy.derivations.find(derivation => derivation.id === 'dwelling-0-0')
  const restored = restoredLegacy()
  const migrated = restored.derivations.find(derivation => derivation.id === `dwelling-${restored.housing[0].id}-0`)
  assert.ok(migrated, 'la primera vivienda se restaura con el id de su fila')

  const expected = {
    lengthM: 14,
    sectionOverride: 6,
    gammaOverride: 56,
    protectionA: 25,
    administrative,
    interior: dwellingInterior,
    interiorCircuits: original.interiorCircuits,
  }
  for (const [field, value] of Object.entries(expected)) {
    assert.deepEqual(migrated[field], value, `${field} se conserva`)
    assert.deepEqual(migrated[field], original[field], `${field} llega idéntico al original`)
  }
  assert.deepEqual(migrated.interior.pointsOverride, { C2: 4 }, 'los puntos declarados del cuadro se conservan')
  assert.deepEqual(migrated.interior.sectionOverride, { C1: 6 }, 'y las secciones declaradas de su cuadro')
  assert.deepEqual(migrated.interior.rooms, original.interior.rooms, 'las estancias se conservan')
})

test('S3: un id de fila numérico escrito a mano no impide renombrar sus derivaciones', () => {
  const numeric = {
    version: 6,
    housing: [{ id: '1', level: 'Básica', power: 5750, homes: 2, area: 90 }],
    locals: [{ id: '12345678', name: 'Local 1', type: 'Comercial/oficina', area: 40, real: 3450 }],
    garages: [],
    derivations: [
      legacyDerivation('dwelling-0-0', 'dwelling', 'housing:0', { label: 'Vivienda 1', lengthM: 14, protectionA: 25, administrative }),
      legacyDerivation('dwelling-0-1', 'dwelling', 'housing:0', { label: 'Vivienda 2', lengthM: 33 }),
      legacyDerivation('local-0', 'local', 'local:0', { label: 'Local 1', lengthM: 31, protectionA: 20 }),
    ],
  }

  const migrated = migrateProjectInputs(numeric, throwingGenerator('las filas ya traen id: no se genera ninguno'))
  assert.deepEqual(migrated.derivations.map(derivation => derivation.id), [
    'dwelling-1-0',
    'dwelling-1-1',
    'local-12345678',
  ], 'el índice posicional se renombra al id de su fila aunque ese id sea numérico')
  assert.equal(migrated.derivations[0].lengthM, 14, 'la primera vivienda conserva su longitud')
  assert.deepEqual(migrated.derivations[0].administrative, administrative, 'y sus datos administrativos')
  assert.equal(migrated.derivations[1].lengthM, 33, 'la segunda conserva la suya')
  assert.equal(migrated.derivations[2].protectionA, 20, 'y el local su calibre editado')

  const again = migrateProjectInputs(migrated, throwingGenerator('la segunda pasada no debe generar ids'))
  assert.deepEqual(again, migrated, 'la segunda pasada reconoce el id por su forma y no lo descarta')

  // La prueba de que no se pierde nada: al regenerar, el id empareja con su edición.
  const built = buildDerivations(
    { housing: migrated.housing, locals: migrated.locals, garages: [], parking: 0, irveOption: 1 },
    loadResult,
    line,
  )
  const merged = new Map(mergeDerivations(migrated.derivations, built).map(derivation => [derivation.id, derivation]))
  assert.equal(merged.get('dwelling-1-0').lengthM, 14, 'regenerar conserva la longitud de la primera vivienda')
  assert.equal(merged.get('dwelling-1-1').lengthM, 33, 'y la de la segunda, que es la que la guarda vieja daba por migrada')
  assert.deepEqual(merged.get('dwelling-1-0').administrative, administrative, 'y sus datos administrativos')
  assert.equal(merged.get('local-12345678').lengthM, 31, 'el local también conserva lo suyo')
})

test('S3: un id generado que ya está tomado recibe otro distinto, sin rechazar el archivo', () => {
  const taken = ['rdeadbeefcafe', 'rfeedfacebabe']
  const snapshot = legacySnapshot()
  snapshot.housing[0] = { ...snapshot.housing[0], id: taken[0] }
  snapshot.locals[0] = { ...snapshot.locals[0], id: taken[1] }

  let calls = 0
  const generator = () => {
    calls += 1
    if (calls <= taken.length) return taken[calls - 1]
    return `r${calls.toString(16).padStart(12, '0')}`
  }
  const migrated = migrateProjectInputs(snapshot, generator)

  const everyRowId = [...migrated.housing, ...migrated.locals, ...migrated.garages].map(row => row.id)
  assert.equal(everyRowId.length, snapshot.housing.length + snapshot.locals.length + snapshot.garages.length, 'el archivo no se rechaza ni pierde filas')
  assert.equal(new Set(everyRowId).size, everyRowId.length, 'ninguna fila comparte id con otra: los generados esquivaron los tomados')
  assert.equal(migrated.housing[0].id, taken[0], 'el id escrito a mano se conserva')
  assert.equal(migrated.locals[0].id, taken[1], 'también el segundo')
  for (const generated of everyRowId.filter(id => !taken.includes(id))) {
    assert.equal(taken.includes(generated), false, `el id generado ${generated} no repite uno ya tomado`)
  }

  const derivationIds = migrated.derivations.map(derivation => derivation.id)
  assert.equal(new Set(derivationIds).size, derivationIds.length, 'y las derivaciones tampoco se pisan entre sí')
  assert.ok(derivationIds.includes(`dwelling-${migrated.housing[0].id}-0`), 'la fila con id escrito a mano conserva sus derivaciones')
  assert.ok(derivationIds.includes(`local-${migrated.locals[0].id}`), 'y el local también')
})

test('S5: una derivación cuya fila ya no existe se descarta', () => {
  const restored = restoredLegacy()
  const ids = restored.derivations.map(derivation => derivation.id)

  assert.equal(ids.includes('local-5'), false, 'el local posicional sin fila desaparece')
  assert.equal(ids.includes('garage-7'), false, 'el garaje posicional sin fila desaparece')
  assert.equal(restored.derivations.filter(derivation => derivation.kind === 'local').length, 2, 'los locales con fila siguen')
  assert.equal(restored.derivations.filter(derivation => derivation.kind === 'garage').length, 2, 'los garajes con fila siguen')
})

test('S1/S6: borrar una fila intermedia no traspasa las ediciones a la vecina', () => {
  const restored = restoredLegacy()
  const previous = restored.derivations
  const [removed] = restored.housing.splice(1, 1)

  const built = buildDerivations(loadOf(restored), loadResult, line)
  const merged = mergeDerivations(previous, built)
  const byId = new Map(merged.map(derivation => [derivation.id, derivation]))

  assert.equal(byId.has(`dwelling-${removed.id}-0`), false, 'la derivación de la fila borrada desaparece')
  assert.equal(merged.some(derivation => derivation.lengthM === 21), false, 'su longitud no se hereda')
  assert.equal(byId.get(`dwelling-${restored.housing[0].id}-0`).lengthM, 14, 'la fila de arriba conserva la suya')
  assert.equal(byId.get(`dwelling-${restored.housing[0].id}-1`).lengthM, 33, 'la segunda vivienda de esa fila también')
  assert.equal(byId.get(`dwelling-${restored.housing[1].id}-0`).lengthM, 12, 'la fila que ocupa el hueco conserva la suya, no la de la eliminada')
  assert.deepEqual(byId.get(`dwelling-${restored.housing[1].id}-0`).administrative, undefined, 'y no hereda los datos administrativos de la eliminada')

  // Lo mismo con un local: borrar el primero no mueve lo editado del segundo.
  const [removedLocal] = restored.locals.splice(0, 1)
  const localsBuilt = buildDerivations(loadOf(restored), loadResult, line)
  const localsMerged = mergeDerivations(merged, localsBuilt)
  const localsById = new Map(localsMerged.map(derivation => [derivation.id, derivation]))

  assert.equal(localsById.has(`local-${removedLocal.id}`), false, 'la DI del local borrado desaparece')
  assert.equal(localsById.get(`local-${restored.locals[0].id}`).lengthM, 27, 'el local que queda conserva su longitud, no la del borrado')
  assert.equal(localsMerged.some(derivation => derivation.lengthM === 31), false, 'la longitud del local borrado no aparece en ninguna otra DI')
})

test('S1/S6: agregar una fila por encima no desplaza a ninguna', () => {
  const restored = restoredLegacy()
  const before = restored.derivations.map(derivation => ({ ...derivation }))

  restored.housing.unshift({ id: 'e1f2a3b4', level: 'Básica', power: 5750, homes: 1, area: 60 })
  const built = buildDerivations(loadOf(restored), loadResult, line)
  const merged = mergeDerivations(before, built)
  const byId = new Map(merged.map(derivation => [derivation.id, derivation]))

  for (const previous of before) {
    if (previous.kind === 'local' || previous.kind === 'garage' || previous.kind === 'dwelling') {
      assert.ok(byId.has(previous.id), `${previous.id} sigue existiendo`)
    }
  }
  assert.equal(byId.get(`dwelling-${restored.housing[1].id}-0`).lengthM, 14, 'la primera fila de antes conserva lo suyo')
  assert.equal(byId.get(`dwelling-${restored.housing[1].id}-1`).lengthM, 33, 'y su segunda vivienda')
  assert.equal(byId.get(`dwelling-${restored.housing[2].id}-0`).lengthM, 21, 'la del medio también')
  assert.equal(byId.get(`dwelling-${restored.housing[3].id}-0`).lengthM, 12, 'y la última')
  assert.equal(byId.get('dwelling-e1f2a3b4-0').lengthM, 20, 'la fila nueva entra con los valores por defecto')
})

test('S1: una fila nueva no reutiliza el id de la fila eliminada', () => {
  const restored = restoredLegacy()
  const [removed] = restored.housing.splice(1, 1)
  restored.housing.push({ id: createRowId(), level: 'Básica', power: 5750, homes: 1, area: 55 })

  assert.notEqual(restored.housing[restored.housing.length - 1].id, removed.id, 'el id borrado no vuelve')
})

test('S7: importar el JSON de un proyecto anterior aplica la misma migración', () => {
  const legacy = legacySnapshot()
  const parsed = readProjectExport(JSON.stringify({
    exportedAt: '2025-01-01T00:00:00.000Z',
    projectInfo: { companyName: 'Estudio' },
    inputs: legacy,
    settings: {},
    calculations: {},
  }))

  assert.equal(parsed.ok, true, 'el archivo exportado antes del cambio se abre')
  const inputs = parsed.project.inputs
  for (const field of ['housing', 'locals', 'garages']) {
    assert.equal(inputs[field].length, legacy[field].length, `${field} no pierde filas`)
    inputs[field].forEach((row, index) => {
      assert.match(row.id, /^r[0-9a-f]{12}$/)
      assert.deepEqual(withoutId(row), legacy[field][index], `${field}[${index}] llega intacta`)
    })
  }
  assert.ok(inputs.derivations.some(derivation => derivation.id === `dwelling-${inputs.housing[0].id}-0`), 'las derivaciones se renombran')
  assert.equal(inputs.derivations.find(derivation => derivation.id === `dwelling-${inputs.housing[0].id}-0`).lengthM, 14, 'y conservan sus ediciones')
  assert.equal(inputs.derivations.some(derivation => derivation.id === 'local-5'), false, 'la derivación sin fila se descarta')
})

test('S8: un proyecto creado desde cero calcula lo mismo que antes del cambio', () => {
  const rows = {
    housing: [
      { id: createRowId(), level: 'Básica', power: 5750, homes: 2, area: 90 },
      { id: createRowId(), level: 'Elevada', power: 9200, homes: 1, area: 130 },
    ],
    locals: [{ id: createRowId(), name: 'Local 1', type: 'Comercial/oficina', area: 40, real: 3450 }],
    garages: [{ id: createRowId(), name: 'Garaje 1', ventilation: 'Forzada', area: 120, plazas: 12 }],
    parking: 12,
    irveOption: 2,
  }
  const built = buildDerivations(rows, loadResult, line)
  const lga = { ...line, powerW: 40000, voltageV: 400, protectionA: 10 }

  // Mismos cálculos con los ids posicionales de antes: la identidad no entra en el motor.
  const legacyIds = new Map()
  rows.housing.forEach((row, index) => {
    for (let unit = 0; unit < row.homes; unit += 1) legacyIds.set(`dwelling-${row.id}-${unit}`, `dwelling-${index}-${unit}`)
  })
  rows.locals.forEach((row, index) => legacyIds.set(`local-${row.id}`, `local-${index}`))
  rows.garages.forEach((row, index) => legacyIds.set(`garage-${row.id}`, `garage-${index}`))
  const asBefore = built.map(derivation => ({ ...derivation, id: legacyIds.get(derivation.id) ?? derivation.id }))

  const now = calculateProject({ loadTotal: 50000, lga, derivations: built })
  const before = calculateProject({ loadTotal: 50000, lga, derivations: asBefore })

  assert.deepEqual(
    now.derivations.map(({ id, ...rest }) => rest),
    before.derivations.map(({ id, ...rest }) => rest),
    'las mismas secciones, calibres y caídas',
  )
  assert.deepEqual(now.summary, before.summary, 'los mismos totales y avisos')
  assert.deepEqual(now.lga.result, before.lga.result, 'la misma LGA')
  assert.equal(now.summary.derivationCount, 7, 'las derivaciones del proyecto son las de siempre')
  assert.ok(now.summary.warnings.some(warning => warning.includes('LGA')), 'el aviso de selectividad sigue emitiéndose')
  assert.equal(JSON.stringify({ summary: now.summary, lga: now.lga.result }), JSON.stringify({ summary: before.summary, lga: before.lga.result }), 'ningún id de fila entra en el cálculo')
  assert.equal(JSON.stringify([now.summary, now.lga.result]).includes(rows.housing[0].id), false, 'ni aparece en los totales ni en la LGA')
})

test('S1: el validador acepta una fila antigua sin id y una fila nueva con id', () => {
  const old = legacySnapshot()
  assert.equal(validatePersistedCalculatorInputs(storedSnapshot(old)), null, 'sin id es válido')
  assert.equal(loadCalculatorInputs(storedSnapshot(old)) !== null, true)

  const identified = legacySnapshot()
  identified.housing = identified.housing.map((row, index) => ({ ...row, id: `a1b2c3d${index}` }))
  identified.locals = identified.locals.map((row, index) => ({ ...row, id: `b1c2d3e${index}` }))
  identified.garages = identified.garages.map((row, index) => ({ ...row, id: `c1d2e3f${index}` }))
  assert.equal(validatePersistedCalculatorInputs(storedSnapshot(identified)), null, 'con id no vacío también')
  assert.deepEqual(loadCalculatorInputs(storedSnapshot(identified)).housing.map(row => row.id), ['a1b2c3d0', 'a1b2c3d1', 'a1b2c3d2'], 'y el id se conserva tal cual')
})

test('S1: un id de fila inservible se normaliza al cargar en vez de descartar el proyecto', () => {
  const snapshot = legacySnapshot()
  snapshot.housing[0] = { ...snapshot.housing[0], id: 42 }
  snapshot.locals[0] = { ...snapshot.locals[0], id: '' }
  snapshot.garages[0] = { ...snapshot.garages[0], id: null }

  // Un id que no sirve es un id que falta, no un proyecto inválido: rechazarlo
  // hacía que la app lo leyera como «no hay proyecto guardado» y el efecto de
  // guardado escribiera el edificio de ejemplo encima del snapshot.
  assert.equal(validatePersistedCalculatorInputs(storedSnapshot(snapshot)), null, 'el validador no rechaza el proyecto por un id inservible')
  const restored = loadCalculatorInputs(storedSnapshot(snapshot))
  assert.ok(restored, 'el snapshot con un id inservible se carga igual')

  for (const field of ['housing', 'locals', 'garages']) {
    restored[field].forEach((row, index) => {
      assert.match(row.id, /^r[0-9a-f]{12}$/, `${field}[${index}] recibe un id nuevo`)
      assert.deepEqual(withoutId(row), withoutId(snapshot[field][index]), `${field}[${index}] no cambia en nada más`)
    })
  }

  const dwelling = restored.derivations.find(derivation => derivation.id === `dwelling-${restored.housing[0].id}-0`)
  assert.ok(dwelling, 'la derivación de la fila renombrada sigue emparejando con su fila')
  assert.equal(dwelling.lengthM, 14, 'con su longitud editada')
  assert.equal(dwelling.protectionA, 25, 'y su calibre')
  assert.deepEqual(dwelling.administrative, administrative, 'y sus datos administrativos')
  assert.equal(restored.derivations.find(derivation => derivation.id === `local-${restored.locals[0].id}`).lengthM, 31, 'el local conserva lo suyo')
  assert.equal(restored.derivations.some(derivation => derivation.id === 'dwelling-0-0'), false, 'el id inservible no sobrevive como identidad')

  // La importación usa la misma costura: el mismo archivo tampoco se rechaza.
  const parsed = readProjectExport(JSON.stringify({
    exportedAt: '2025-01-01T00:00:00.000Z',
    projectInfo: { companyName: 'Estudio' },
    inputs: snapshot,
    settings: {},
    calculations: {},
  }))
  assert.equal(parsed.ok, true, 'un archivo con un id inservible se importa')
  const imported = parsed.project.inputs
  assert.match(imported.housing[0].id, /^r[0-9a-f]{12}$/, 'la importación también normaliza el id')
  assert.equal(imported.derivations.find(derivation => derivation.id === `dwelling-${imported.housing[0].id}-0`).lengthM, 14, 'y conserva las ediciones')
})

test('S3: una migración que no puede correr degrada al esquema posicional, sin ids repetidos', () => {
  const unusableCrypto = { getRandomValues() { throw new Error('sin entropía disponible') } }
  const restored = withGlobalCrypto(unusableCrypto, () => loadCalculatorInputs(storedSnapshot(legacySnapshot())))
  assert.ok(restored, 'el proyecto se restaura sin migrar')
  assert.equal(restored.housing.some(row => 'id' in row), false, 'las filas siguen sin id')

  const built = buildDerivations(loadOf(restored), loadResult, line)
  const ids = built.map(derivation => derivation.id)
  assert.equal(ids.some(id => id.includes('undefined')), false, 'ninguna derivación se llama `dwelling-undefined-0`')
  assert.equal(new Set(ids).size, ids.length, 'dos derivaciones no comparten id, así que editar una no parchea otra')
  assert.deepEqual(ids, [
    'dwelling-0-0',
    'dwelling-0-1',
    'dwelling-1-0',
    'dwelling-2-0',
    'local-0',
    'local-1',
    'common-services',
    'garage-0',
    'garage-1',
    'irve',
  ], 'se degrada al esquema posicional anterior al cambio')

  const merged = new Map(mergeDerivations(restored.derivations, built).map(derivation => [derivation.id, derivation]))
  assert.equal(merged.get('dwelling-0-0').lengthM, 14, 'la edición de la primera vivienda sigue emparejando')
  assert.equal(merged.get('dwelling-0-0').protectionA, 25, 'y su calibre')
  assert.deepEqual(merged.get('dwelling-0-0').administrative, administrative, 'y sus datos administrativos')
  assert.equal(merged.get('dwelling-0-1').lengthM, 33, 'la segunda vivienda de la fila conserva lo suyo')
  assert.equal(merged.get('dwelling-1-0').lengthM, 21, 'la fila del medio conserva la suya')
  assert.equal(merged.get('local-0').lengthM, 31, 'y el local también')
})

test('S2: un id de fila numérico escrito a mano no choca con el índice de otra fila sin id', () => {
  const load = {
    housing: [
      { id: '1', level: 'Básica', power: 5750, homes: 1, area: 90 },
      { level: 'Básica', power: 5750, homes: 1, area: 60 },
    ],
    locals: [
      { id: '1', name: 'Local A', type: 'Comercial/oficina', area: 40, real: 0 },
      { name: 'Local B', type: 'Comercial/oficina', area: 20, real: 0 },
    ],
    garages: [
      { id: '0', name: 'Garaje A', ventilation: 'Forzada', area: 120, plazas: 12 },
      { name: 'Garaje B', ventilation: 'Natural', area: 80, plazas: 4 },
    ],
    parking: 12,
    irveOption: 2,
  }

  const ids = buildDerivations(load, loadResult, line).map(derivation => derivation.id)
  assert.equal(new Set(ids).size, ids.length, 'ninguna derivación comparte id con otra')
  assert.ok(ids.includes('dwelling-1-0'), 'la fila con id escrito a mano conserva el suyo (S2)')
  assert.ok(ids.includes('local-1'), 'también el local')
  assert.ok(ids.includes('garage-0'), 'y el garaje')
  // La fila sin id no puede quedarse el hueco del id real de otra fila: se
  // nombra por posición, en el primer hueco que nadie ocupe.
  assert.ok(ids.includes('dwelling-0-0'), 'la vivienda sin id se nombra por posición, sin chocar con el id 1')
  assert.ok(ids.includes('local-0'), 'y el local sin id tampoco choca con el id 1 de su compañero')
  assert.ok(ids.includes('garage-1'), 'y el garaje sin id no repite el id 0 de su compañero')
  assert.equal(ids.filter(id => id.startsWith('dwelling-')).length, 2, 'las dos viviendas siguen ahí')
  assert.equal(ids.filter(id => id.startsWith('local-')).length, 2, 'y los dos locales')
  assert.equal(ids.filter(id => id.startsWith('garage-')).length, 2, 'y los dos garajes')
})

test('PRESERVE: un proyecto ya identificado se guarda y se restaura tal cual', () => {
  const storage = createMemoryStorage()
  const restored = restoredLegacy()

  saveCalculatorInputs(storage, restored)

  assert.deepEqual(loadCalculatorInputs(storage), restored, 'guardar y cargar no toca un proyecto ya migrado')
})

import { readCalculatorUi } from './calculator-source.mjs'

test('S1: los botones de añadir y el edificio de ejemplo crean la fila con su id', () => {
  const component = readCalculatorUi()
  const types = readFileSync(new URL('../components/load-calculator-types.ts', import.meta.url), 'utf8')

  assert.match(component, /import \{[^}]*createRowId[^}]*\} from '\.\.\/lib\/project-model\.ts'/, 'la calculadora usa el generador de ids')
  for (const label of ['Añadir vivienda', 'Añadir local', 'Añadir garaje']) {
    const at = component.indexOf(`> Añadir ${label.split(' ')[1]}`)
    assert.ok(at > 0, `existe el botón «${label}»`)
    const handler = component.slice(Math.max(0, at - 400), at)
    assert.match(handler, /id: createRowId\(\)/, `«${label}» crea la fila con su id`)
  }

  const examples = readFileSync(new URL('../lib/load-examples.ts', import.meta.url), 'utf8')
  assert.equal((examples.match(/id: createRowId\(\)/g) ?? []).length, 6, 'las filas de ejemplo también nacen con su id')

  assert.match(types, /type HousingRow = \{ id: string;/, 'la fila de vivienda lleva su id')
  assert.match(types, /type LocalRow = \{ id: string;/, 'la fila de local lleva su id')
  assert.match(types, /type GarageRow = \{ id: string;/, 'la fila de garaje lleva su id')
})
