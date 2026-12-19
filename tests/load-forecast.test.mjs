import assert from 'node:assert/strict'
import test from 'node:test'

import { DEFAULT_CALCULATION_SETTINGS } from '../lib/calculation-settings.ts'
import { computeLoadForecast, housingPowerItems } from '../lib/load-forecast.ts'
import {
  emptyLighting,
  exampleGarages,
  exampleLighting,
  exampleLocals,
  initialHousing,
} from '../lib/load-examples.ts'
import { getSimultaneityCoefficient } from '../lib/simultaneity.ts'

const settings = { ...DEFAULT_CALCULATION_SETTINGS }

const baseInput = {
  housing: [],
  locals: [],
  garages: [],
  elevators: [],
  motors: [],
  otherLoads: [],
  lighting: [],
  parking: 0,
  irveOption: 1,
  settings,
}

test('la previsión compone P1–P5 y el total con las reglas de cada módulo', () => {
  const result = computeLoadForecast({
    ...baseInput,
    housing: [{ power: 5750, homes: 1 }, { power: 5750, homes: 1 }],
    locals: [{ area: 50, real: 0 }],
    parking: 10,
    irveOption: 3,
  })
  assert.equal(result.homes, 2)
  assert.equal(result.average, 5750)
  assert.equal(result.cs, getSimultaneityCoefficient(2))
  assert.equal(result.p1, result.average * result.cs)
  assert.equal(result.p3, 5000, 'P3 sale de la fila de locales con su regla')
  assert.equal(result.plazas, 1, 'mínimo legal: 10 % de 10 plazas al alza')
  assert.equal(result.p5, 3680, 'P5 = plazas × potencia del cargador × Cs')
  assert.equal(result.total, result.p1 + result.p2 + result.p3 + result.p4 + result.p5)
  assert.equal(result.localPowers.length, 1)
})

test('sin filas ni plazas, la previsión arranca en cero', () => {
  const result = computeLoadForecast(baseInput)
  assert.equal(result.homes, 0)
  assert.equal(result.total, 0)
  assert.equal(result.plazas, 0)
  assert.deepEqual(result.localPowers, [])
  assert.deepEqual(result.garagePowers, [])
})

test('los escalones de potencia salen del registro y respetan la cifra guardada', () => {
  const items = housingPowerItems('Básica', 5750, 'W')
  assert.ok(items.some(item => item.value === '5750'), 'el escalón de fábrica está entre las opciones')
  assert.ok(items.every(item => /W$/.test(item.label)), 'las etiquetas llevan la unidad')
  const legacy = housingPowerItems('Básica', 1234, 'kW')
  assert.equal(legacy.at(-1).value, '1234', 'una cifra antigua se conserva como opción extra')
  assert.equal(legacy.filter(item => item.value === '1234').length, 1)
})

test('los ejemplos de proyecto nacen con ids únicos generados', () => {
  const housing = initialHousing()
  assert.equal(housing.length, 11, 'ocho básicas y tres elevadas')
  assert.equal(new Set(housing.map(row => row.id)).size, 11)
  assert.equal(exampleLocals().length, 2)
  assert.equal(exampleGarages().length, 2)
  assert.equal(emptyLighting.length, 3)
  assert.equal(exampleLighting.find(row => row.id === 'known').power, 1500)
})
