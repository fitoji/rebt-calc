import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = file => readFileSync(path.join(root, file), 'utf8')

const {
  DECLARED_POINT_CIRCUITS,
  declarableCircuits,
  declaredRoomPoints,
  declaredPointsWarnings,
  roomEffectivePoints,
  totalPoints,
} = await import('../lib/housing-points.ts')

// ITC-BT-25 §2.3.1: C5 alimenta las tomas de los cuartos de baño; C2 es de uso
// general. Un baño no puede declarar C2 aunque la card se lo ofreciera antes.
test('el baño declara sus tomas en C5, nunca en C2', () => {
  const offered = declarableCircuits('bano')
  assert.equal(offered.includes('C2'), false, 'C2 no se ofrece en el baño')
  assert.ok(offered.includes('C5'), 'C5 sí se ofrece en el baño')

  const declared = declaredRoomPoints({ type: 'bano', area: 4, length: 0, C1: 1, C2: 3, C5: 2 })
  assert.equal('C2' in declared, false, 'un C2 guardado en un baño deja de contar')
  assert.equal(declared.C5, 2, 'el C5 del baño sí cuenta')

  // El mínimo de tabla 2 del baño sigue siendo 1 en C5 y 0 en C2.
  assert.deepEqual(
    roomEffectivePoints({ type: 'bano', area: 4, length: 0, C2: 3 }),
    { C1: 1, C2: 0, C3: 0, C4: 0, C5: 1, C6: 0, C7: 0, C8: 0, C9: 0, C10: 0, C11: 0, C12: 0, C13: 0 },
  )
})

// ITC-BT-25 §2.3.1: C4 es el circuito de lavadora, lavavajillas y termo
// eléctrico. La tabla 2 ya daba 3 puntos mínimos en cocina, pero la estancia
// no podía declararlos: el usuario no tenía campo donde ponerlos.
test('la cocina puede declarar tomas en C4', () => {
  assert.ok(DECLARED_POINT_CIRCUITS.includes('C4'), 'C4 entra en la lista de circuitos declarables')
  assert.ok(declarableCircuits('cocina').includes('C4'), 'la cocina ofrece C4')
  assert.equal(declarableCircuits('salon').includes('C4'), false, 'C4 sigue siendo sólo de cocina')
  assert.equal(declarableCircuits('bano').includes('C4'), false, 'y nunca del baño')

  const declared = declaredRoomPoints({ type: 'cocina', area: 8, length: 0, C4: 3 })
  assert.equal(declared.C4, 3, 'los puntos de C4 declarados por la cocina se leen')
  assert.equal(roomEffectivePoints({ type: 'cocina', area: 8, length: 0, C4: 3 }).C4, 3)
  assert.equal(totalPoints([{ type: 'cocina', area: 8, length: 0, C4: 4 }]).totals.C4, 4, 'el declarado por encima del mínimo manda')

  const warning = declaredPointsWarnings([{ type: 'cocina', area: 8, length: 0, C4: 1 }])[0]
  assert.equal(warning.circuit, 'C4', 'declarar por debajo del mínimo de C4 avisa como cualquier otro circuito')
  assert.equal(warning.minimum, 3)
})

test('la cocina declara también las bases auxiliares de C5', () => {
  assert.ok(declarableCircuits('cocina').includes('C5'), 'la cocina ofrece C5')
  assert.ok(declarableCircuits('bano').includes('C5'), 'y el baño lo conserva')
  assert.equal(declarableCircuits('salon').includes('C5'), false, 'sigue siendo sólo de baño y cocina')

  const declared = declaredRoomPoints({ type: 'cocina', area: 8, length: 0, C5: 4 })
  assert.equal(declared.C5, 4, 'las bases auxiliares declaradas por la cocina se leen')
  assert.equal(roomEffectivePoints({ type: 'cocina', area: 8, length: 0, C5: 4 }).C5, 4)

  const warning = declaredPointsWarnings([{ type: 'cocina', area: 8, length: 0, C5: 2 }])[0]
  assert.equal(warning.circuit, 'C5', 'por debajo del mínimo de 3 avisa como cualquier circuito')
  assert.equal(warning.minimum, 3)
})

test('la tabla de estancias dibuja la columna C4', () => {
  const panel = read('components/interior-rooms-section.tsx')
  const inputs = read('lib/interior-panel-inputs.ts')
  assert.match(inputs, /type DeclaredCircuit = 'C1' \| 'C2' \| 'C3' \| 'C4' \| 'C5'/)
  assert.match(panel, /<TableHead[^>]*>[\s\S]{0,80}\(C4\)<\/TableHead>/, 'la columna C4 existe en la tabla')
  assert.match(panel, /<TableHead[^>]*>[\s\S]{0,80}\(C5\)<\/TableHead>/, 'la columna C5 sigue existiendo')
  assert.match(panel, /<RoomPointField room=\{room\} circuit="C4"/, 'y su campo se dibuja desde la regla compartida')
})

test('la ayuda nombra los circuitos declarables por estancia', () => {
  assert.match(read('components/help-doc.tsx'), /C3, C4 y C5 en la cocina y C5 en el baño/)
})
