import assert from 'node:assert/strict'
import test from 'node:test'
import { validateLineInput } from '../lib/line-input-validation.mjs'
import { sizeLine } from '../lib/line-sizing.mjs'

const valid = {
  role: 'lga',
  system: 'three-phase',
  powerW: 70_000,
  voltageV: 400,
  cosPhi: 0.9,
  lengthM: 20,
  maxDropPercent: 0.5,
  gamma: 56,
  variant: { method: 'B1', loadedConductors: 3, insulation: 'XLPE' },
}

/** @param {ReturnType<typeof validateLineInput>} result */
const fields = result => result.issues.map(issue => issue.field)

test('una entrada correcta no declara nada', () => {
  const result = validateLineInput(valid)
  assert.deepEqual(result.issues, [])
  assert.equal(result.blocks, false)
})

test('un cos φ fuera del intervalo admisible se rechaza, no se corrige en silencio', () => {
  // cos φ = 0 es un cortocircuito ideal, no un dato de proyecto; > 1 no existe.
  for (const cosPhi of [0, -0.3, 1.2, Number.NaN, Number.POSITIVE_INFINITY]) {
    const result = validateLineInput({ ...valid, cosPhi })
    assert.equal(result.blocks, true, `cos φ «${String(cosPhi)}» bloquea el dimensionamiento`)
    assert.ok(fields(result).includes('cosPhi'), 'el aviso nombra el campo')
  }
})

test('un cos φ de 1 es válido y no se confunde con dato ausente', () => {
  const result = validateLineInput({ ...valid, cosPhi: 1 })
  assert.deepEqual(result.issues, [], 'cos φ = 1 es una carga resistiva, no un error')
})

test('un campo pendiente se distingue de un valor cero válido', () => {
  const pending = validateLineInput({ ...valid, lengthM: undefined })
  assert.deepEqual(pending.pending, ['lengthM'], 'un largo sin declarar está pendiente')
  assert.equal(pending.blocks, true, 'sin largo no se puede dimensionar')

  const zero = validateLineInput({ ...valid, lengthM: 0 })
  assert.deepEqual(zero.pending, [], 'un largo de 0 está declarado, aunque no caiga tensión')
  assert.equal(zero.blocks, false)
})

test('valores no finitos, negativos o fuera de rango físico se rechazan', () => {
  for (const [field, value] of [
    ['voltageV', -230],
    ['voltageV', 0],
    ['gamma', 0],
    ['gamma', -56],
    ['powerW', -1],
    ['powerW', Number.NaN],
    ['maxDropPercent', 0],
    ['maxDropPercent', Number.POSITIVE_INFINITY],
    ['lengthM', -20],
  ]) {
    const result = validateLineInput({ ...valid, [field]: value })
    assert.equal(result.blocks, true, `${field} = ${String(value)} bloquea el dimensionamiento`)
    assert.ok(fields(result).includes(field), `el aviso nombra ${field}`)
  }
})

test('el sistema y el número de circuitos también se validan', () => {
  assert.equal(validateLineInput({ ...valid, system: 'bifasico' }).blocks, true)
  assert.equal(validateLineInput({ ...valid, circuits: 0 }).blocks, true)
  assert.equal(validateLineInput({ ...valid, circuits: 2.5 }).blocks, true)
  assert.equal(validateLineInput({ ...valid, circuits: 3 }).blocks, false)
})

test('sizeLine no entrega sección cuando la entrada es inválida', () => {
  const result = sizeLine({ ...valid, cosPhi: 1.4 })
  assert.equal(result.ok, false, 'un resultado con datos imposibles nunca es conforme')
  assert.equal(result.effectiveSection, null, 'la sección queda pendiente')
  assert.equal(result.finalSection, null)
  assert.equal(result.documentable.effectiveSection, null, 'y el documento no imprime un cable')
  const issue = result.issues.find(item => item.code === 'INPUT-INVALID')
  assert.ok(issue, 'se informa el motivo en vez de devolver un número plausible')
  assert.match(issue.message, /cos/, 'el mensaje nombra el campo')
})

test('sizeLine sigue dimensionando con una entrada correcta', () => {
  const result = sizeLine(valid)
  assert.equal(result.ok, true)
  assert.ok(result.effectiveSection != null)
})
