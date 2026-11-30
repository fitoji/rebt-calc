import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { explainDwelling, resolveInteriorInputs } from '../lib/dwelling-explanation.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = p => readFileSync(path.join(root, p), 'utf8')

const dwelling = (overrides = {}) => ({
  id: 'd1',
  label: 'Vivienda 1',
  powerW: 5750,
  housingIgaA: 25,
  housingAreaM2: 90,
  interior: null,
  ...overrides,
})

test('resolveInteriorInputs normaliza el interior igual que la card', () => {
  const inputs = resolveInteriorInputs(dwelling())
  assert.equal(inputs.c4Mode, 1)
  assert.equal(inputs.c4Pair, 'lavadora-lavavajillas')
  assert.deepEqual(inputs.rooms, [])
})

test('explainDwelling devuelve las dos explicaciones de la vivienda', () => {
  const explained = explainDwelling(dwelling(), { powerUnit: 'kW', conductorType: 'H07V-K' })
  assert.ok(explained.interior.steps.length > 0, 'hay desarrollo del DGMP')
  assert.equal(explained.interior.title, 'Instalaciones interiores')
  assert.ok(explained.points.steps.length > 0, 'hay desarrollo de puntos')
  assert.equal(explained.points.title, 'Puntos de utilización')
  const inputs = explained.interior.steps.find(step => step.id === 'interior-inputs')
  assert.match(inputs.rows.find(row => row.label === 'Potencia prevista').value, /kW$/, 'respeta la unidad pedida')
})

test('el panel y el informe entran por el mismo módulo', () => {
  const panel = read('components/interior-panel.tsx')
  const calc = read('components/load-calculator.tsx')
  assert.match(panel, /explainDwelling\(dwelling, \{/, 'la card usa el módulo compartido')
  assert.doesNotMatch(panel, /explainInterior\(/, 'la card no llama al explicador directamente')
  assert.doesNotMatch(panel, /explainHousingPoints\(/, 'ni al de puntos')
  assert.match(calc, /explainDwelling\(dwelling, \{ hasIrve: parking > 0/, 'el informe usa el mismo módulo')
  assert.match(calc, /10\.1 Desarrollo del cálculo · \$\{dwelling\.label\}/, 'hay página 10.1 por vivienda')
  assert.match(calc, /14\.1 Desarrollo del cálculo · \$\{dwelling\.label\}/, 'hay página 14.1 por vivienda')
})
