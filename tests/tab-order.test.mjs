import assert from 'node:assert/strict'
import test from 'node:test'
import { applyVisibleOrder, normalizeTabOrder, orderVisibleTabs, TAB_ORDER_STORAGE_KEY } from '../lib/tab-order.ts'
import { TAB_ORDER } from '../lib/tab-visibility.ts'

test('un orden guardado válido se conserva', () => {
  const saved = ['di', 'resumen', 'cargas', 'lga', 'interiores', 'esquema', 'administrativos', 'proyectos']
  assert.deepEqual(normalizeTabOrder(saved), saved)
})

test('descarta desconocidos y repetidos, y agrega las pestañas que faltan', () => {
  assert.deepEqual(normalizeTabOrder(['di', 'fantasma', 'di', 'lga']), [
    'di', 'lga', 'resumen', 'cargas', 'interiores', 'esquema', 'administrativos', 'proyectos',
  ])
})

test('un storage ausente o malformado cae al orden por defecto', () => {
  assert.deepEqual(normalizeTabOrder(null), TAB_ORDER)
  assert.deepEqual(normalizeTabOrder('di, lga'), TAB_ORDER)
  assert.deepEqual(normalizeTabOrder(42), TAB_ORDER)
})

test('sólo las pestañas visibles se ordenan, con las ocultas en su sitio relativo', () => {
  const order = ['di', 'resumen', 'cargas', 'lga', 'interiores', 'esquema', 'administrativos', 'proyectos']
  assert.deepEqual(orderVisibleTabs(['resumen', 'cargas', 'lga', 'di', 'administrativos'], order), [
    'di', 'resumen', 'cargas', 'lga', 'administrativos',
  ])
})

test('mover una visible no altera el lugar de las ocultas', () => {
  const full = ['resumen', 'cargas', 'lga', 'di', 'interiores', 'esquema', 'administrativos', 'proyectos']
  const visible = ['di', 'resumen', 'cargas', 'lga', 'administrativos']
  assert.deepEqual(applyVisibleOrder(full, visible), [
    'di', 'resumen', 'cargas', 'lga', 'interiores', 'esquema', 'administrativos', 'proyectos',
  ])
})

test('la clave de storage es estable', () => {
  assert.equal(TAB_ORDER_STORAGE_KEY, 'electrocalc-tab-order')
})
