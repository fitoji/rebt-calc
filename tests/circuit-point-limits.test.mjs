import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = file => readFileSync(path.join(root, file), 'utf8')
const { pointLimitWarnings, MAX_POINTS } = await import('../lib/housing-points.ts')

// Tabla 1 de la ITC-BT-25: C3 admite 2 tomas, C4 3 y C5 6. El tope no se
// reescribe en el módulo: sale de MAX_POINTS, que ya lo lee de la tabla.
test('los topes siguen siendo los de la tabla 1', () => {
  assert.equal(MAX_POINTS.C3, 2)
  assert.equal(MAX_POINTS.C4, 3)
  assert.equal(MAX_POINTS.C5, 6)
  assert.equal(MAX_POINTS.C2, 20)
  assert.equal(MAX_POINTS.C1, 30)
})

test('avisa de cada circuito que supera su máximo de puntos', () => {
  const warnings = pointLimitWarnings({ C1: 30, C2: 20, C3: 3, C4: 4, C5: 7 })
  assert.deepEqual(warnings.map(warning => warning.circuit), ['C3', 'C4', 'C5'])
  assert.deepEqual(
    { total: warnings[1].total, max: warnings[1].max },
    { total: 4, max: 3 },
  )
  for (const warning of warnings) {
    assert.match(warning.message, /ITC-BT-25/, 'la alerta cita la instrucción')
    assert.match(warning.message, new RegExp(`${warning.max}`), 'y nombra el límite')
  }
})

test('en el límite exacto no hay alerta, y los circuitos sin tope tampoco', () => {
  assert.deepEqual(pointLimitWarnings({ C1: 30, C2: 20, C3: 2, C4: 3, C5: 6, C7: 20, C12: 99 }), [])
  assert.deepEqual(pointLimitWarnings({}), [])
})

test('la alerta vive en la fila del circuito y usa los totales efectivos', () => {
  const panel = read('components/interior-panel.tsx')
  const circuits = read('components/interior-circuits-section.tsx')
  assert.match(panel, /import \{[^}]*pointLimitWarnings[^}]*\} from '\.\.\/lib\/housing-points\.ts'/)
  assert.match(panel, /const limitWarnings = pointLimitWarnings\(effectivePoints\.totals\)/)
  assert.match(circuits, /circuitLimitWarnings\.map\(warning => \(/)
  assert.match(circuits, /circuitLimitWarnings\.map\(warning => \([\s\S]{0,300}role="alert"/, 'la alerta se anuncia como las demás')
})

test('la ayuda describe la alerta de exceso de la tabla 1', () => {
  assert.match(read('components/help-doc.tsx'), /supera el máximo de la tabla 1/)
})
