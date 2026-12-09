import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  CALCULATOR_INPUTS_STORAGE_KEY,
  saveCalculatorInputs,
  saveDocumentationSnapshot,
} from '../lib/calculator-storage.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

const inputs = {
  housing: [{ id: 'a1b2c3d4', level: 'Básica', power: 5750, homes: 2, area: 90 }],
  locals: [],
  garages: [],
  elevators: [],
  motors: [],
  otherLoads: [],
  lighting: [],
  installationType: 'centralized',
  meterCenter: {},
  documentation: {},
  parking: 0,
  irveOption: 1,
  interiorConductor: 'copper',
  lga: null,
  lgaPowerMode: 'auto',
  di: null,
}

/** Un almacenamiento que siempre rechaza la escritura. */
function rejectingStorage(error) {
  return {
    getItem() { return null },
    setItem() { throw error },
    removeItem() {},
  }
}

const quotaError = () => Object.assign(new Error('quota'), { name: 'QuotaExceededError' })

test('un guardado correcto devuelve el estado guardado', () => {
  const values = new Map()
  const storage = {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: key => values.delete(key),
  }

  assert.deepEqual(saveCalculatorInputs(storage, inputs), { ok: true })
  assert.ok(storage.getItem(CALCULATOR_INPUTS_STORAGE_KEY), 'la instantánea quedó escrita')
})

test('un almacenamiento lleno no se declara guardado', () => {
  const result = saveCalculatorInputs(rejectingStorage(quotaError()), inputs)
  assert.equal(result.ok, false, 'el técnico no puede creer que guardó')
  assert.equal(result.reason, 'quota')
  assert.match(result.message, /espacio|cuota|lleno/i, 'el motivo se puede leer')
})

test('un almacenamiento deshabilitado no se declara guardado', () => {
  const result = saveCalculatorInputs(rejectingStorage(new Error('denied')), inputs)
  assert.equal(result.ok, false)
  assert.equal(result.reason, 'unavailable')
})

test('un almacenamiento ausente no rompe la calculadora', () => {
  const result = saveCalculatorInputs(undefined, inputs)
  assert.equal(result.ok, false)
  assert.equal(result.reason, 'unavailable')
})

test('la instantánea de /requisitos informa su estado igual que el proyecto', () => {
  assert.deepEqual(saveDocumentationSnapshot(rejectingStorage(quotaError()), { totalW: 1 }), {
    ok: false,
    reason: 'quota',
    message: saveDocumentationSnapshot(rejectingStorage(quotaError()), { totalW: 1 }).message,
  })
})

test('la calculadora muestra el estado real y ofrece el JSON de emergencia', () => {
  const calc = readFileSync(path.join(root, 'components/load-calculator.tsx'), 'utf8')

  assert.match(calc, /saveStatus/, 'el componente guarda el estado del guardado')
  assert.match(calc, /'guardado'|"guardado"/, 'hay un estado de guardado correcto')
  assert.match(calc, /No se pudo guardar|no se pudo guardar/, 'un fallo se dice en pantalla')
  assert.match(calc, /downloadJson/, 'y el JSON de emergencia es el mismo export del proyecto')
  assert.match(calc, /downloadJson[\s\S]{0,400}emergencia/i, 'el botón de emergencia descarga el JSON')
})
