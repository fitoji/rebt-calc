import assert from 'node:assert/strict'
import test from 'node:test'
import {
  EMPTY_INTERIOR_ADMINISTRATIVE,
  manualPower,
  pointCount,
  resolveInteriorInputs,
  roomLabel,
  stepLabel,
} from '../lib/interior-panel-inputs.ts'

const dwelling = (overrides = {}) => ({
  id: 'd1',
  label: 'Vivienda 1',
  powerW: 5750,
  interior: null,
  ...overrides,
})

test('resolveInteriorInputs normaliza el interior sin declaración', () => {
  const inputs = resolveInteriorInputs(dwelling())
  assert.equal(inputs.contractedPowerW, 5750, 'la potencia prevista arranca como contratada')
  assert.equal(inputs.circuits, 5, 'el grado básico trae sus circuitos por defecto')
  assert.deepEqual(inputs.rooms, [])
  assert.equal(inputs.c4Mode, 1)
  assert.equal(inputs.c4Pair, 'lavadora-lavavajillas')
  assert.deepEqual(inputs.disabledCircuits, [])
  assert.equal(inputs.c12Base, undefined)
})

test('resolveInteriorInputs conserva c12Base y respeta lo declarado', () => {
  const inputs = resolveInteriorInputs(dwelling({
    interior: { contractedPowerW: 4600, circuits: 12, hasSurge: false, c12Base: 'C4' },
  }))
  assert.equal(inputs.c12Base, 'C4')
  assert.equal(inputs.contractedPowerW, 4600)
  assert.equal(inputs.circuits, 12)
})

test('pointCount devuelve un entero no negativo y 0 si el campo está vacío o no es número', () => {
  assert.equal(pointCount(''), 0)
  assert.equal(pointCount('3'), 3)
  assert.equal(pointCount('3.9'), 3, 'trunca los decimales')
  assert.equal(pointCount('-2'), 0)
  assert.equal(pointCount('abc'), 0)
})

test('manualPower convierte a vatios y descarta vacíos, cero y valores inválidos', () => {
  assert.equal(manualPower('', 'W'), null)
  assert.equal(manualPower('   ', 'kW'), null)
  assert.equal(manualPower('1500', 'W'), 1500)
  assert.equal(manualPower('1.5', 'kW'), 1500)
  assert.equal(manualPower('0', 'W'), null)
  assert.equal(manualPower('-3', 'W'), null)
  assert.equal(manualPower('abc', 'W'), null)
})

test('roomLabel usa la etiqueta publicada y conserva el tipo desconocido', () => {
  assert.equal(roomLabel('cocina'), 'Cocina')
  assert.equal(roomLabel('bano'), 'Baño')
  assert.equal(roomLabel('desconocida'), 'desconocida')
})

test('stepLabel rotula el escalón conocido y avisa cuando queda fuera de tabla', () => {
  assert.equal(stepLabel(5750, 'W'), 'Básica · 5750 W')
  assert.equal(stepLabel(9200, 'kW'), 'Elevada · 9,20 kW')
  assert.equal(stepLabel(9999, 'W'), '9999 W · fuera de tabla')
})

test('EMPTY_INTERIOR_ADMINISTRATIVE trae las seis claves vacías', () => {
  assert.deepEqual(Object.keys(EMPTY_INTERIOR_ADMINISTRATIVE), [
    'numero',
    'piso',
    'puerta',
    'superficieLocalM2',
    'resistenciaTierraOhm',
    'titularName',
  ])
  assert.ok(Object.values(EMPTY_INTERIOR_ADMINISTRATIVE).every(value => value === ''))
})
