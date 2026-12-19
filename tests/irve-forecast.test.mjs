import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { irveForecastSpots } from '../lib/irve-forecast.ts'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

test('sin plazas declaradas no hay previsión de recarga, con cualquier escenario', () => {
  for (const option of [1, 2, 3]) {
    assert.equal(
      irveForecastSpots({ parking: 0, option }),
      0,
      `con cero plazas y la opción ${option} no se considera ninguna plaza`,
    )
  }

  // ITC-BT-10 §5.2: 3.680 W por el 10 % de las plazas construidas. El 10 % de
  // cero plazas es cero: no hay previsión que reservar.
  assert.equal(irveForecastSpots({ parking: undefined, option: 3 }), 0, 'un proyecto sin el dato no inventa plazas')
})

test('las opciones «todas las plazas» consideran el total declarado', () => {
  assert.equal(irveForecastSpots({ parking: 48, option: 1 }), 48)
  assert.equal(irveForecastSpots({ parking: 48, option: 2 }), 48, 'el SPL reduce la potencia, no las plazas')
})

test('el mínimo del 10 % redondea al alza y nunca queda por debajo', () => {
  assert.equal(irveForecastSpots({ parking: 30, option: 3 }), 3, 'las 30 plazas del ejemplo son 3 plazas de previsión')
  assert.equal(irveForecastSpots({ parking: 31, option: 3 }), 4, '3,1 plazas se redondean a 4: nunca menos del 10 %')
  assert.equal(irveForecastSpots({ parking: 5, option: 3 }), 1, 'media plaza es una plaza prevista, no cero')
  assert.equal(irveForecastSpots({ parking: 1, option: 3 }), 1)
  assert.equal(irveForecastSpots({ parking: 1000, option: 3 }), 100)
})

test('un recuento inválido no produce plazas', () => {
  for (const parking of [-4, Number.NaN, Number.POSITIVE_INFINITY, null, 'muchas']) {
    assert.equal(irveForecastSpots({ parking, option: 3 }), 0, `«${String(parking)}» no es un recuento de plazas`)
  }
})

test('la calculadora usa la regla del módulo, no una copia propia', () => {
  const forecast = readFileSync(path.join(root, 'lib/load-forecast.ts'), 'utf8')
  assert.match(forecast, /irveForecastSpots\(\{/, 'la previsión de plazas sale del módulo')
  assert.doesNotMatch(forecast, /Math\.max\(1, Math\.ceil\(/, 'el componente no impone una plaza por su cuenta')
})

test('la interfaz declara que el redondeo del 10 % es criterio del programa', () => {
  const cargas = readFileSync(path.join(root, 'components/cargas-tab.tsx'), 'utf8')
  assert.match(cargas, /plazas consideradas/, 'el número de plazas se muestra junto a P5')
  assert.match(cargas, /10 % al alza/, 'el redondeo se declara donde se lee el resultado')
})
