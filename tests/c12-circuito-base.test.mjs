import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  C12_BASE_IDS,
  ELEVATED_CIRCUIT_IDS,
  housingCircuitForecastW,
  housingCircuitIb,
  housingCircuitSizing,
  housingCircuitsFor,
  resolveC12Base,
  withC12Base,
} from '../lib/housing-circuits.ts'
import { MAX_POINTS } from '../lib/housing-points.ts'
import { HOUSING_CIRCUITS, HOUSING_DERIVED_CIRCUITS } from '../lib/normative-tables.ts'
import { dwellingDocumentInput } from '../lib/elec3-dwelling.ts'
import { buildDwellingDocument } from '../lib/elec3.ts'
import { CALCULATOR_INPUTS_STORAGE_KEY, loadCalculatorInputs, readProjectExport, saveCalculatorInputs } from '../lib/calculator-storage.ts'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = file => readFileSync(path.join(root, file), 'utf8')

const ELEVATED_POWER_W = 9200

/** La fila de C12 tal como la publicaba la app antes de que la vivienda declare el base (S1, L3). */
const legacyC12 = {
  ...HOUSING_CIRCUITS.C3,
  id: 'C12',
  base: null,
  name: HOUSING_DERIVED_CIRCUITS.C12.name,
  note: HOUSING_DERIVED_CIRCUITS.C12.note,
  powerPerPointW: null,
  fs: null,
  fu: null,
  socket: '—',
  breakerA: null,
  maxPoints: null,
  section: null,
  tube: null,
}

const c12Of = options => housingCircuitsFor(ELEVATED_POWER_W, options).find(circuit => circuit.id === 'C12')
const circuitOf = id => housingCircuitsFor(ELEVATED_POWER_W).find(circuit => circuit.id === id)

test('without a declared base C12 is the same row it was before, field by field (S1, S6)', () => {
  assert.deepEqual(c12Of(), legacyC12, 'sin declaración no se hereda nada', { strict: true })
  for (const c12Base of [null, undefined, '', 'C9', 'C12', 'c3', 3, {}, ['C3']]) {
    assert.deepEqual(c12Of({ c12Base }), legacyC12, `una declaración imposible (${JSON.stringify(c12Base)}) se lee como no declarada`)
  }
})

test('the base a dwelling may declare is exactly C3, C4 or C5 (S1)', () => {
  assert.deepEqual(C12_BASE_IDS, ['C3', 'C4', 'C5'])
  assert.equal(resolveC12Base('C3'), 'C3')
  assert.equal(resolveC12Base('C4'), 'C4')
  assert.equal(resolveC12Base('C5'), 'C5')
  for (const value of [null, undefined, '', 'C1', 'C12', 'c3', 3, true]) {
    assert.equal(resolveC12Base(value), null, `${JSON.stringify(value)} is not a base of C12`)
  }
})

test('C12 inherits power per point, socket, PIA, section and tube from its declared base (S2)', () => {
  for (const baseId of C12_BASE_IDS) {
    const base = circuitOf(baseId)
    const c12 = c12Of({ c12Base: baseId })

    assert.equal(c12.id, 'C12', 'sigue siendo el adicional')
    assert.equal(c12.powerPerPointW, base.powerPerPointW, `${baseId}: hereda la potencia por toma`)
    assert.equal(c12.socket, base.socket, `${baseId}: hereda la base de enchufe`)
    assert.equal(c12.breakerA, base.breakerA, `${baseId}: hereda el calibre del PIA`)
    assert.equal(c12.section, base.section, `${baseId}: hereda la sección`)
    assert.equal(c12.tube, base.tube, `${baseId}: hereda el tubo`)
    assert.ok(base.maxPoints != null, `${baseId} sí publica un tope de puntos: el contraste tiene sentido`)
    assert.equal(c12.maxPoints, null, `${baseId}: el tope no se hereda`)
  }
})

test('the cap of C12 stays unpublished whatever the dwelling declares (S2)', () => {
  assert.equal(MAX_POINTS.C12, null)
  for (const baseId of C12_BASE_IDS) assert.equal(c12Of({ c12Base: baseId }).maxPoints, null)
})

test('the name of C12 says which circuit it expands (S4)', () => {
  for (const baseId of C12_BASE_IDS) {
    const base = circuitOf(baseId)
    assert.equal(c12Of({ c12Base: baseId }).name, `Adicional de ${baseId} · ${base.name}`)
  }
  assert.equal(c12Of({ c12Base: 'C3' }).name, 'Adicional de C3 · Cocina y horno', 'el rótulo de la tabla y de los documentos')
  assert.equal(c12Of().name, 'Adicional de C3, C4 o C5', 'sin declaración no nombra ningún base')
})

test('C12 is sized with the PIA, section and tube of its base (S2)', () => {
  const c3 = circuitOf('C3')
  const c12 = c12Of({ c12Base: 'C3' })
  const sizing = housingCircuitSizing(c12, 20)

  assert.equal(sizing.tableSection, c3.section)
  assert.equal(c12.tube, c3.tube)
  assert.equal(sizing.requiredSection, housingCircuitSizing(c3, 20).requiredSection, 'la misma caída que su base')
  assert.equal(housingCircuitSizing(c12Of(), 20).tableSection, null, 'sin declaración no hay sección que verificar')
})

test('the forecast power of C12 comes from its own per-point power and its declared points (S3)', () => {
  const points = 2
  for (const baseId of C12_BASE_IDS) {
    const c12 = c12Of({ c12Base: baseId })
    // La tabla 1 no publica fs ni fu para el adicional: el coeficiente aplicado es 1.
    const forecastW = housingCircuitForecastW({ powerPerPointW: c12.powerPerPointW, points, fs: c12.fs, fu: c12.fu })

    assert.equal(forecastW, c12.powerPerPointW * points, `${baseId}: P/toma · puntos`)
    assert.equal(housingCircuitIb(forecastW), (c12.powerPerPointW * points) / 230, `${baseId}: la potencia llega a Ib`)
  }
  assert.equal(housingCircuitForecastW({ powerPerPointW: c12Of().powerPerPointW, points, fs: null, fu: null }), null, 'sin declaración no hay potencia prevista')
})

test('the power of C12 reaches the ELEC-3 row with the characteristics of its base (S3)', () => {
  const interior = {
    contractedPowerW: ELEVATED_POWER_W,
    circuits: 12,
    hasSurge: false,
    c12Base: 'C4',
    pointsOverride: { C12: 2 },
    lengths: { C12: 10 },
  }
  const document = buildDwellingDocument(dwellingDocumentInput({ derivation: { powerW: ELEVATED_POWER_W }, interior }))
  const row = document.files.find(file => file.id === 'C12')

  assert.ok(row, 'la fila de C12 llega al impreso')
  assert.equal(row.nom, 'C12 · Adicional de C4 · Lavadora, lavavajillas y termo eléctrico')
  assert.equal(row.potencia, 6.9, '3450 W/toma × 2 puntos')
  assert.equal(row.intensitat, 20, 'el PIA heredado de C4')
  assert.equal(row.seccio, 4, 'la sección heredada de C4')
  assert.equal(row.longitud, 10)
  assert.ok(Math.abs(row.moment - 6.9 * 10) < 1e-9, 'el momento usa la potencia de C12')
  assert.ok(Math.abs(row.caigudaParcial - (2 * 20 * 10 * 100) / (48 * 4 * 230)) < 1e-9, 'la caída se calcula con su PIA y su sección')
})

test('the ELEC-3 honours the declaration even when the caller resolved the roster (S3, S4)', () => {
  const interior = { contractedPowerW: ELEVATED_POWER_W, circuits: 12, hasSurge: false, c12Base: 'C5', pointsOverride: { C12: 1 } }
  const document = buildDwellingDocument(dwellingDocumentInput({
    derivation: { powerW: ELEVATED_POWER_W },
    interior,
    circuits: housingCircuitsFor(ELEVATED_POWER_W),
  }))
  const row = document.files.find(file => file.id === 'C12')

  assert.equal(row.nom, 'C12 · Adicional de C5 · Baño y cuarto de cocina')
  assert.equal(row.potencia, 3.45)
  assert.equal(row.intensitat, 16, 'el PIA de C5')
  assert.equal(row.seccio, 2.5, 'la sección de C5')
})

test('a document of a dwelling that declares no base keeps C12 pending, as before (S1)', () => {
  const interior = { contractedPowerW: ELEVATED_POWER_W, circuits: 12, hasSurge: false, pointsOverride: { C12: 2 } }
  const document = buildDwellingDocument(dwellingDocumentInput({
    derivation: { powerW: ELEVATED_POWER_W },
    interior,
    circuits: housingCircuitsFor(ELEVATED_POWER_W),
  }))
  const row = document.files.find(file => file.id === 'C12')

  assert.equal(row.nom, 'C12 · Adicional de C3, C4 o C5')
  assert.equal(row.potencia, null, 'sin P/toma no hay potencia prevista')
  assert.equal(row.intensitat, null, 'sin PIA heredado no hay calibre que imprimir')
  assert.equal(row.seccio, null)
})

test('binding the declared base to a roster is pure and idempotent (S2, S4)', () => {  const roster = housingCircuitsFor(ELEVATED_POWER_W)
  assert.equal(withC12Base(roster, null), roster, 'sin declaración devuelve la misma lista')
  assert.equal(withC12Base(roster, 'C9'), roster, 'una declaración imposible tampoco cambia nada')

  const bound = withC12Base(roster, 'C3')
  assert.notEqual(bound, roster, 'la lista se rearma con la declaración')
  assert.deepEqual(bound.map(circuit => circuit.id), ELEVATED_CIRCUIT_IDS, 'el grado no cambia')
  assert.equal(bound.find(circuit => circuit.id === 'C12').section, 6)
  assert.deepEqual(withC12Base(bound, 'C3'), bound, 'aplicarla dos veces da el mismo resultado')
})

test('declaring a base changes only the C12 row of the roster (PRESERVE)', () => {
  for (const options of [{}, { hasIrve: true }, { c4Mode: 2, c4Pair: 'lavadora-termo' }, { c4Mode: 3 }]) {
    const before = housingCircuitsFor(ELEVATED_POWER_W, options)
    const after = withC12Base(before, 'C4')

    assert.deepEqual(after.map(circuit => circuit.id), before.map(circuit => circuit.id), 'ni el grado ni las ramas de C4 cambian')
    for (const circuit of before) {
      if (circuit.id === 'C12') continue
      assert.deepEqual(after.find(row => row.id === circuit.id), circuit, `${circuit.id} sigue igual`)
    }
  }
})

const line = {
  powerW: ELEVATED_POWER_W,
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
  sectionOverride: 0,
}

const projectWith = interior => ({
  housing: [{ level: 'Elevada', power: ELEVATED_POWER_W, homes: 1, area: 120 }],
  locals: [],
  garages: [],
  elevators: [],
  motors: [],
  otherLoads: [],
  parking: 0,
  irveOption: 1,
  derivations: [{ ...line, id: 'dwelling-0-0', kind: 'dwelling', label: 'Vivienda 1', sourceKey: 'housing:0', system: 'single-phase', interior }],
})

const baseInterior = { contractedPowerW: ELEVATED_POWER_W, circuits: 12, hasSurge: false }

function createMemoryStorage() {
  const values = new Map()
  return {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: key => values.delete(key),
  }
}

test('the declared base travels in the snapshot and comes back (S6)', () => {
  const storage = createMemoryStorage()
  saveCalculatorInputs(storage, projectWith({ ...baseInterior, c12Base: 'C5' }))

  const snapshot = JSON.parse(storage.getItem(CALCULATOR_INPUTS_STORAGE_KEY))
  assert.equal(snapshot.derivations[0].interior.c12Base, 'C5', 'la declaración se guarda')
  assert.equal(loadCalculatorInputs(storage).derivations[0].interior.c12Base, 'C5', 'y se restaura')
})

test('an interior saved without the declaration stays valid and behaves as before (S6)', () => {
  const storage = createMemoryStorage()
  saveCalculatorInputs(storage, projectWith(baseInterior))

  const restored = loadCalculatorInputs(storage)
  assert.ok(restored != null, 'el snapshot viejo sigue cargando')
  assert.equal(restored.derivations[0].interior.c12Base, undefined, 'no declara nada')
  assert.deepEqual(c12Of({ c12Base: restored.derivations[0].interior.c12Base }), legacyC12, 'y C12 se comporta como antes')
})

test('an unknown base is rejected instead of changing the circuits (S6)', () => {
  for (const c12Base of ['C9', 'c3', '', 3, ['C3']]) {
    const storage = createMemoryStorage()
    saveCalculatorInputs(storage, projectWith({ ...baseInterior, c12Base }))
    assert.equal(loadCalculatorInputs(storage), null, `el snapshot con ${JSON.stringify(c12Base)} no se carga`)
  }

  const exported = text => JSON.stringify({ exportedAt: '2026-11-03T00:00:00.000Z', projectInfo: {}, inputs: projectWith({ ...baseInterior, c12Base: text }), settings: {} })
  assert.equal(readProjectExport(exported('C9')).ok, false, 'un archivo importado con un base imposible se rechaza')
  assert.equal(readProjectExport(exported('C3')).ok, true, 'un base declarado se importa')
})

test('the C12 row of the dwelling card offers the base selector (S5)', () => {
  const panel = read('components/interior-panel.tsx')
  const circuits = read('components/interior-circuits-section.tsx')

  assert.match(circuits, /C12_BASE_IDS/, 'las opciones salen del registro normativo')
  assert.match(circuits, /circuit\.id === 'C12'[\s\S]{0,600}<Select/, 'el selector vive en la fila de C12: sólo existe con electrificación elevada')
  assert.match(circuits, /aria-label=\{`Circuito base · C12 · \$\{circuit\.name\}`\}/, 'el lector de pantalla sabe que el selector es de C12')
  assert.match(circuits, /onValueChange=\{value => setInput\(\{ c12Base:[\s\S]{0,200}undefined/, 'elegir «sin declarar» borra la declaración')
  assert.match(panel, /resolveC12Base\(inputs\.c12Base\)/, 'la declaración se lee con la misma regla que el resto')
  assert.match(panel, /housingCircuitsFor\(dwelling\.powerW, \{ hasIrve, c4Mode, c4Pair, c12Base, disabledCircuits: inputs\.disabledCircuits \}\)/, 'la tabla se arma con el base declarado y los circuitos activos')
})

test('the guide describes the selector and what C12 inherits (S7)', () => {
  const help = read('components/help-doc.tsx')

  assert.match(help, /selector de C12/, 'la ayuda nombra el selector')
  assert.match(help, /Adicional de C3 · Cocina y horno/, 'la ayuda escribe el rótulo que hereda el nombre')
  assert.match(help, /hereda del circuito base que amplía la potencia por toma, la base de enchufe, el PIA, la sección y el tubo/, 'la ayuda enumera lo heredado')
  assert.match(help, /nunca hereda el tope de puntos/, 'la ayuda dice qué no se hereda')
})

// El informe imprime su propia tabla de circuitos: si no recibe la declaración,
// el documento dice «—» donde la pantalla dice 25 A.
test('S3/S4: la tabla de circuitos del informe recibe el circuito base declarado', () => {
  const report = read('lib/load-report-rows.ts')
  assert.match(
    report,
    /housingCircuitsFor\(dwelling\.powerW, \{ hasIrve: parking > 0, c4Mode, c4Pair, c12Base: resolveC12Base\(dwelling\.interior\?\.c12Base\), disabledCircuits: dwelling\.interior\?\.disabledCircuits \?\? \[\] \}\)/,
    'la fila del informe resuelve el base igual que la card',
  )
})
