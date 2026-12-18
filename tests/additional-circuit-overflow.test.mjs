import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = file => readFileSync(path.join(root, file), 'utf8')
const { applyPointOverrides, totalPoints, MAX_POINTS } = await import('../lib/housing-points.mjs')

// Tabla 1 de la ITC-BT-25: C1 admite 30 puntos de luz y C2 20 tomas. El exceso
// se cuenta en C6 y C7, sus ampliaciones naturales (§2.3.2).
test('el exceso de C1 se cuenta en C6 y el de C2 en C7', () => {
  const base = totalPoints([
    { type: 'salon', area: 24, length: 0, C1: 35, C2: 25 },
  ], {}, 'elevated')
  assert.equal(base.totals.C1, 35, 'el total de las estancias sigue sin repartirse')
  assert.equal(base.totals.C2, 25)

  const effective = applyPointOverrides(base, {})
  assert.equal(effective.totals.C1, 30, 'C1 se queda en el máximo')
  assert.equal(effective.totals.C6, 5, 'los cinco puntos de luz sobrantes pasan a C6')
  assert.equal(effective.totals.C2, 20)
  assert.equal(effective.totals.C7, 5, 'y las cinco tomas sobrantes a C7')
  assert.deepEqual(
    { c1: effective.rawTotals.C1, c2: effective.rawTotals.C2 },
    { c1: 35, c2: 25 },
    'los totales sin repartir siguen disponibles para el aviso de grado',
  )
  assert.equal(effective.requiredCircuits.C1, 1)
  assert.equal(effective.requiredCircuits.C6, 1)
  assert.equal(effective.requiredCircuits.C7, 1)
  assert.equal(effective.totalPoints, base.totalPoints, 'el total de puntos no cambia')
})

test('el reparto es idempotente y no toca los totales dentro del límite', () => {
  const small = applyPointOverrides(totalPoints([{ type: 'salon', area: 12, length: 0 }]), {})
  assert.equal(small.totals.C6, 0)
  assert.equal(small.totals.C7, 0)

  const rawTotals = { C1: 35, C2: 25, C6: 2, C7: 3 }
  const once = applyPointOverrides({ totals: rawTotals, declaredCircuits: [] }, {})
  const twice = applyPointOverrides(once, {})
  assert.equal(once.totals.C1, MAX_POINTS.C1)
  assert.equal(once.totals.C6, 7)
  assert.equal(once.totals.C7, 8)
  assert.deepEqual(twice.totals, once.totals)
})

test('la tabla avisa de grado con el total sin repartir y muestra el repartido', () => {
  const panel = read('components/interior-panel.tsx')
  assert.match(panel, /pointsByCircuit: effectivePoints\.rawTotals/, 'el aviso ve los puntos antes de repartir')
  assert.match(panel, /pointLimitWarnings\(effectivePoints\.totals\)/, 'la alerta de tope usa el total repartido')
  assert.match(panel, /C6[\s\S]{0,120}C7/, 'el desglose de Puntos reparte hacia los dos adicionales')
})

test('la ayuda describe ambos repartos', () => {
  const help = read('components/help-doc.tsx')
  assert.match(help, /puntos de C1 por encima de 30 se cuentan en C6/)
  assert.match(help, /tomas de C2 por encima de 20 se cuentan en C7/)
})
