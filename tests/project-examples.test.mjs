import assert from 'node:assert/strict'
import test from 'node:test'

import { readProjectExport } from '../lib/calculator-storage.ts'
import { croquisInputsFromProject } from '../lib/croquis-inputs.ts'
import { croquisSpec } from '../lib/croquis.ts'
import { exampleProjects } from '../lib/project-examples.ts'

const examples = exampleProjects()

test('cuatro ejemplos con slugs y nombres únicos', () => {
  assert.equal(examples.length, 4)
  assert.equal(new Set(examples.map(example => example.slug)).size, 4)
  assert.equal(new Set(examples.map(example => example.name)).size, 4)
  assert.deepEqual(
    examples.map(example => example.slug),
    ['vivienda-unifamiliar', 'edificio-colon-24', 'comunidad-rambla-nova', 'nave-industrial-poligon-nord'],
  )
  assert.deepEqual(
    examples.map(example => example.name),
    [
      'Vivienda unifamiliar aislada',
      'Edificio Colón 24 · 11 viviendas',
      'Comunidad Rambla Nova · garaje + IRVE',
      'Nave industrial Polígon Nord · 6 locales',
    ],
  )
})

test('cada ejemplo pasa la validación real de readProjectExport', () => {
  for (const example of examples) {
    const result = readProjectExport(JSON.stringify({ inputs: example.payload, projectInfo: example.projectInfo }))
    assert.equal(result.ok, true, `${example.slug}: ${result.ok ? '' : result.error}`)
  }
})

test('recuentos de viviendas, locales, garajes, plazas e IRVE de cada ejemplo', () => {
  const homes = examples.map(example => example.payload.housing.reduce((sum, row) => sum + row.homes, 0))
  const locals = examples.map(example => example.payload.locals.length)
  const garages = examples.map(example => example.payload.garages.length)
  const parking = examples.map(example => example.payload.parking)
  const irve = examples.map(example => example.payload.irveOption)

  assert.deepEqual(homes, [1, 11, 6, 0])
  assert.deepEqual(locals, [0, 2, 2, 7])
  assert.deepEqual(garages, [0, 2, 1, 0])
  assert.deepEqual(parking, [2, 30, 40, 8])
  assert.deepEqual(irve, [3, 3, 2, 3])
})

test('el croquis de cada ejemplo sale con su tipología, plantas y ventanas', () => {
  const specs = examples.map(example => croquisSpec(
    croquisInputsFromProject(example.payload, { total: 0 }, example.projectInfo),
  ))

  assert.deepEqual(specs.map(spec => spec.tipologia), ['aislada', 'edificio', 'edificio', 'edificio'])
  assert.deepEqual(specs.map(spec => spec.geometry.levels), [2, 4, 3, 1])
  assert.equal(specs[3].hasDwellingWindows, false, 'la nave sin viviendas no dibuja ventanas de vivienda')
  assert.equal(specs[3].windowsPerFloor, 0)
})

test('el #2 trae 16 derivaciones, interior con diferenciales en Vivienda 1 y floors 4', () => {
  const colon = examples[1]
  assert.equal(colon.projectInfo.floors, '4')
  const derivations = colon.payload.derivations ?? []
  assert.equal(derivations.length, 16)

  const first = derivations.find(derivation => derivation.kind === 'dwelling' && derivation.label === 'Vivienda 1')
  assert.ok(first, 'existe la derivación Vivienda 1')
  assert.ok(Array.isArray(first.interior?.differentials) && first.interior.differentials.length > 0)
})

test('projectInfo.floors es texto de un entero mayor o igual que 1 en los cuatro', () => {
  for (const example of examples) {
    const floors = example.projectInfo.floors
    assert.equal(typeof floors, 'string', example.slug)
    assert.match(floors, /^[1-9]\d*$/, `${example.slug}: floors debe ser texto de entero ≥ 1`)
  }
})

test('exampleProjects() es puro: dos llamadas devuelven datos equivalentes', () => {
  assert.deepEqual(exampleProjects(), exampleProjects())
})
