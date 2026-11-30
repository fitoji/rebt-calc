import assert from 'node:assert/strict'
import test from 'node:test'

import { explainInterior, explainInteriorCircuits } from '../lib/calculation-explanations.mjs'
import { sizeInteriorCircuit } from '../lib/interior-circuits.mjs'
import { normalizeDifferentials } from '../lib/differentials.mjs'
import { housingCircuitsFor } from '../lib/housing-circuits.mjs'
import { evaluateInterior } from '../lib/interior-installation.mjs'

const state = {
  igaA: 25,
  powerW: 5750,
  contractedPowerW: 5750,
  circuits: 7,
  hasSurge: false,
  lengths: { C1: 40 },
  sectionOverride: { C1: 1.5, C2: 1.5 },
  c4Mode: 3,
  c4Pair: 'lavadora-lavavajillas',
  differentialType: 'A',
}

const circuits = housingCircuitsFor(5750, { c4Mode: 3 })
const differentialDevices = normalizeDifferentials({
  differentialType: 'A',
  circuitIds: circuits.map(circuit => circuit.id),
  minimum: 1,
}).devices
const explanation = explainInterior(state, evaluateInterior(state), { grade: 'basic', circuits, differentialDevices })
const step = id => explanation.steps.find(candidate => candidate.id === id)

test('el modo didáctico explica la subdivisión de C4', () => {
  const c4 = step('interior-c4')
  assert.ok(c4, 'hay un paso de C4')
  assert.deepEqual(c4.rows.map(row => row.label), ['C4.1', 'C4.2', 'C4.3'])
  assert.match(c4.note, /nota \(8\)/)
  assert.match(c4.note, /no (?:añade|suma) diferencial/i)
})

test('el modo didáctico explica los diferenciales declarados y sus reglas', () => {
  const differentials = step('interior-differential-devices')
  assert.ok(differentials, 'hay un paso de diferenciales')
  assert.equal(differentials.rows.length, differentialDevices.length)
  assert.match(differentials.note, /30 mA/)
  assert.match(differentials.note, /300 mA/)
  assert.match(differentials.note, /C13/)
})

test('el modo didáctico explica la sección recomendada y los overrides', () => {
  const criteria = step('interior-section-criteria')
  assert.ok(criteria, 'siempre se explica de dónde sale la sección')
  assert.match(criteria.text, /tabla 1/)
  assert.match(criteria.text, /3 %/)

  const chosen = step('interior-sections')
  assert.ok(chosen, 'se listan las secciones elegidas')
  assert.equal(chosen.rows.length, 2)
  assert.ok(chosen.rows.some(row => /no cumple la tabla 1/.test(row.value)), 'la sección bajo la tabla se explica')
  assert.ok(chosen.rows.some(row => /no cumple la caída/.test(row.value)), 'la sección que falla la caída se explica')
  assert.match(chosen.note, /no se imprime en el ELEC-3/i)
})

test('el desarrollo del DGMP respeta la unidad de potencia elegida', () => {
  const kw = explainInterior(state, evaluateInterior(state), { grade: 'basic', circuits, differentialDevices, powerUnit: 'kW' })
  const inputs = kw.steps.find(candidate => candidate.id === 'interior-inputs')
  const row = label => inputs.rows.find(entry => entry.label === label)
  assert.equal(row('Potencia prevista').value, '5,75 kW')
  assert.equal(row('Potencia contratada').value, '5,75 kW')
  assert.equal(kw.steps.find(candidate => candidate.id === 'interior-power').result, '5,75 kW')

  const w = explainInterior(state, evaluateInterior(state), { grade: 'basic', circuits, differentialDevices })
  assert.equal(w.steps.find(candidate => candidate.id === 'interior-inputs').rows.find(entry => entry.label === 'Potencia prevista').value, '5750 W',
    'sin preferencia sigue imprimiendo vatios')
})

test('el desarrollo del cuadro de locales respeta la unidad de potencia elegida', () => {
  const supply = { id: 's1', label: 'Servicios generales', system: 'single-phase', powerW: 12000, method: 'B1', insulation: 'PVC', installation: 'air', layout: 'embedded', circuits: [] }
  const board = { totalPowerW: 0, ib: 0, switchA: null, supplyIb: 52.17, supplySwitchA: 63, supplyMaxPowerW: 14490, sensitivityMa: 30, problems: [], requirements: [] }
  const size = () => ({ section: null, protection: null, dropPercent: null })

  const kw = explainInteriorCircuits(supply, board, [], size, { powerUnit: 'kW' })
  const rows = kw.steps.find(candidate => candidate.id === 'board-inputs').rows
  assert.equal(rows.find(entry => entry.label === 'Potencia prevista').value, '12,00 kW')
  assert.equal(rows.find(entry => entry.label === 'Potencia máxima con ese IGA').value, '14,49 kW')

  const w = explainInteriorCircuits(supply, board, [], size)
  const plain = w.steps.find(candidate => candidate.id === 'board-inputs').rows
  assert.equal(plain.find(entry => entry.label === 'Potencia prevista').value, '12.000 W')
})

test('el desarrollo del DGMP explica las sobretensiones declaradas y su tipo', () => {
  const withSurge = { ...state, hasSurge: true, surgeType: 'tipo2' }
  const surge = explainInterior(withSurge, evaluateInterior(withSurge), { grade: 'basic', circuits, differentialDevices, conductorType: 'H07V-K' })
    .steps.find(candidate => candidate.id === 'interior-surge')
  assert.ok(surge, 'hay un paso de sobretensiones')
  assert.match(surge.text, /Tipo 2/)
  assert.match(surge.text, /ITC-BT-23/)
  assert.match(surge.text, /no cambia el IGA/)

  const without = explainInterior(state, evaluateInterior(state), { grade: 'basic', circuits, differentialDevices })
    .steps.find(candidate => candidate.id === 'interior-surge')
  assert.match(without.text, /No se declara/)
})

test('el desarrollo del DGMP lista los datos que imprime la hoja 1 del ELEC-3', () => {
  const declared = { ...state, installationType: 'enterrado', buriedDepthM: 0.8, insulationKohm: 1.5 }
  const step = explainInterior(declared, evaluateInterior(declared), { grade: 'basic', circuits, differentialDevices, conductorType: 'H07V-R' })
    .steps.find(candidate => candidate.id === 'interior-declared')
  const value = label => step.rows.find(row => row.label === label)?.value

  assert.equal(value('Canalización'), 'Conductor enterrado')
  assert.equal(value('Profundidad de enterramiento'), '0,80 m')
  assert.equal(value('Aislamiento de la instalación'), '1,50 kΩ')
  assert.equal(value('Tipo de conductor'), 'H07V-R 450/750 V')
  assert.match(step.note, /ITC-BT-26/)

  const noBuried = explainInterior(state, evaluateInterior(state), { grade: 'basic', circuits, differentialDevices })
    .steps.find(candidate => candidate.id === 'interior-declared').rows
  assert.equal(noBuried.some(row => row.label === 'Profundidad de enterramiento'), false, 'sin enterramiento no se pide la profundidad')
})

const boardSupply = {
  id: 's1',
  label: 'Servicios generales',
  system: 'single-phase',
  powerW: 20000,
  method: 'B1',
  insulation: 'PVC',
  installation: 'air',
  layout: 'embedded',
  circuits: [
    { id: 'c1', description: 'Alumbrado portal', use: 'alumbrado', powerW: 800, lengthM: 30 },
    { id: 'c2', description: 'Motor ascensor', use: 'otros', powerW: 9000, lengthM: 25 },
  ],
}
const boardSummary = { totalPowerW: 9800, ib: 42.6, switchA: 50, supplyIb: 86.96, supplySwitchA: 100, supplyMaxPowerW: 23000, sensitivityMa: 30, problems: [], requirements: [] }
const sizeCircuit = circuit => sizeInteriorCircuit(circuit, boardSupply)

test('el desarrollo del cuadro de locales traza Ib, Iz e In de cada circuito', () => {
  const steps = explainInteriorCircuits(boardSupply, boardSummary, boardSupply.circuits, sizeCircuit).steps
  const trace = steps.find(step => step.id === 'board-circuits-trace')
  assert.ok(trace, 'hay un paso de trazabilidad')
  assert.equal(trace.rows.length, 4, 'dos filas por circuito')
  assert.match(trace.rows[0].label, /Alumbrado portal · corrientes/)
  assert.match(trace.rows[0].value, /Ib /)
  assert.match(trace.rows[0].value, /Iz /)
  assert.match(trace.rows[0].value, /In /)
  assert.match(trace.rows[1].value, /caída pide /)
  assert.match(trace.rows[1].value, /mínimo /)
})

test('el desarrollo del cuadro nombra el criterio que decide cada sección', () => {
  const rows = explainInteriorCircuits(boardSupply, boardSummary, boardSupply.circuits, sizeCircuit).steps
    .find(step => step.id === 'board-governing').rows
  assert.equal(rows.length, 2)
  for (const row of rows) {
    assert.match(row.value, /caída de tensión|mínimo de la ITC-BT-19|intensidad admisible|ninguna sección comercial/)
  }
})

test('los avisos del cuadro entran al desarrollo sin reformularse', () => {
  const withProblem = { ...boardSummary, problems: ['La suma de circuitos (20000 W) supera la potencia prevista del suministro (20000 W).'] }
  const step = explainInteriorCircuits(boardSupply, withProblem, boardSupply.circuits, sizeCircuit).steps
    .find(candidate => candidate.id === 'board-problems')
  assert.deepEqual(step.items, withProblem.problems)
})
