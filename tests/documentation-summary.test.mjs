import assert from 'node:assert/strict'
import test from 'node:test'
import { DEFAULT_DOCUMENTATION } from '../lib/project-documentation.ts'
import { summarizeDocumentation } from '../lib/documentation-summary.ts'

const base = overrides => ({
  totalW: 5000,
  homes: 0,
  localPowers: [],
  localTypes: [],
  garages: [],
  parking: 0,
  irvePowerW: 0,
  cgpCount: 1,
  hasLiftingMachines: false,
  documentation: { ...DEFAULT_DOCUMENTATION },
  powerUnit: 'W',
  ...overrides,
})

test('una previsión sin criterios aplicables es memoria técnica y no inventa filas', () => {
  const summary = summarizeDocumentation(base())

  assert.equal(summary.documentKind, 'memoria-tecnica')
  assert.equal(summary.documentKindText, 'MEMORIA TÉCNICA')
  assert.equal(summary.classification.verdict, 'memoria-tecnica')
  assert.equal(summary.classification.source, 'ITC-BT-04 §3 y §4')
  assert.deepEqual(summary.rows, [])
  assert.equal(summary.reason, null)
  assert.equal(summary.classification.groups.length > 0, true, 'la clasificación completa se conserva')
})

test('un criterio que exige proyecto decide el veredicto y explica el motivo', () => {
  const summary = summarizeDocumentation(base({
    totalW: 60000,
    documentation: { ...DEFAULT_DOCUMENTATION, temporary: true },
  }))

  assert.equal(summary.documentKind, 'proyecto')
  assert.equal(summary.documentKindText, 'PROYECTO')
  assert.deepEqual(summary.classification.decidingGroups, ['d'])
  const deciding = summary.rows.find(row => row.id === 'd')
  assert.ok(deciding, 'la fila aplicable que decide aparece en el resumen')
  assert.equal(deciding.deciding, true)
  assert.equal(deciding.requiresProject, true)
  assert.equal(summary.reason, deciding.title, 'el motivo es el título del primer grupo que decide')
})

test('las filas aplicables que no deciden se marcan y las que no aplican no se listan', () => {
  const summary = summarizeDocumentation(base({
    garages: [{ name: 'Garaje 1', ventilation: 'Natural', plazas: 3 }],
  }))

  assert.equal(summary.documentKind, 'memoria-tecnica')
  assert.deepEqual(summary.rows.map(row => row.id), ['h'])
  assert.equal(summary.rows[0].deciding, false)
  assert.equal(summary.rows[0].requiresProject, false)
  assert.match(summary.rows[0].comparison, /3 plazas/)
  assert.equal(summary.reason, null)
})

test('la comparación del resumen sigue la unidad de potencia activa', () => {
  const documentation = { ...DEFAULT_DOCUMENTATION, temporary: true }
  const inWatts = summarizeDocumentation(base({ totalW: 60000, documentation, powerUnit: 'W' }))
  const inKilowatts = summarizeDocumentation(base({ totalW: 60000, documentation, powerUnit: 'kW' }))

  const rowWatts = inWatts.rows.find(row => row.id === 'd')
  const rowKilowatts = inKilowatts.rows.find(row => row.id === 'd')
  assert.ok(rowWatts && rowKilowatts)
  assert.ok(rowWatts.comparison.startsWith('60.000 W'))
  assert.ok(rowKilowatts.comparison.startsWith('60,00 kW'))
  assert.notEqual(rowWatts.comparison, rowKilowatts.comparison)
})

test('el número de CGP y las máquinas de elevación entran en la clasificación', () => {
  const oneCgp = summarizeDocumentation(base({ totalW: 150000, homes: 3, cgpCount: 1 }))
  assert.equal(oneCgp.documentKind, 'proyecto')
  assert.ok(oneCgp.rows.some(row => row.id === 'e' && row.deciding), 'el umbral por CGP decide con un solo CGP')

  const twoCgp = summarizeDocumentation(base({ totalW: 150000, homes: 3, cgpCount: 2 }))
  assert.equal(twoCgp.documentKind, 'memoria-tecnica', 'el mismo total repartido en dos CGP no exige proyecto')

  const lifting = summarizeDocumentation(base({ hasLiftingMachines: true }))
  assert.equal(lifting.documentKind, 'proyecto')
  assert.ok(lifting.rows.some(row => row.id === 'j' && row.deciding), 'las máquinas de elevación de P2 deciden el grupo j')
})
