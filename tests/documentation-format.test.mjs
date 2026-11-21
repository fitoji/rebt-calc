import assert from 'node:assert/strict'
import test from 'node:test'
import { COUNT_LABEL, formatGroupComparison, formatGroupLimit, formatGroupValue } from '../lib/documentation-format.mjs'

const threshold = { id: 'e', applies: true, value: 66900, limit: 100000 }
const count = { id: 'h', applies: true, value: 12, limit: 5 }
const criterion = { id: 'g', applies: true, value: 'ventilación forzada', limit: 'cualquiera que sea su ocupación' }

test('un umbral se lee con su unidad y su comparación', () => {
  assert.equal(formatGroupValue(threshold, 'W'), '66.900 W')
  assert.equal(formatGroupLimit(threshold), '100,00 kW')
  assert.equal(formatGroupComparison(threshold, 'W'), '66.900 W ≤ 100,00 kW')
})

test('el grupo h se mide en plazas, no en vatios', () => {
  assert.equal(COUNT_LABEL.h, 'plazas')
  assert.equal(formatGroupValue(count), '12 plazas')
  assert.equal(formatGroupComparison(count), '12 plazas · 5 W')
})

test('un criterio cualitativo conserva las palabras de la instrucción', () => {
  assert.equal(formatGroupValue(criterion), 'ventilación forzada')
  assert.equal(formatGroupLimit(criterion), 'cualquiera que sea su ocupación')
  assert.equal(formatGroupComparison(criterion), 'ventilación forzada · cualquiera que sea su ocupación')
})

test('un grupo que no aplica no muestra valor ni umbral inventados', () => {
  const inactive = { ...threshold, applies: false }
  assert.equal(formatGroupValue(inactive), '—')
  assert.equal(formatGroupComparison(inactive), 'no aplica')
})
