import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = file => readFileSync(path.join(root, file), 'utf8')
const { suggestedLengthFor } = await import('../lib/housing-points.ts')

const rooms = [
  { type: 'salon', area: 24, length: 0 },
  { type: 'pasillo', area: 0, length: 8 },
  { type: 'cocina', area: 10, length: 4 },
  { type: 'bano', area: 4, length: 6 },
]

test('sugiere el mayor length de las estancias que alimentan el circuito', () => {
  assert.deepEqual(suggestedLengthFor(rooms, 'C2'), { length: 8, roomIndex: 1 }, 'C2 toma el pasillo')
  assert.deepEqual(suggestedLengthFor(rooms, 'C5'), { length: 6, roomIndex: 3 }, 'C5 toma el baño, no la cocina')
  assert.deepEqual(suggestedLengthFor(rooms, 'C6'), { length: 8, roomIndex: 1 }, 'C6 hereda los puntos de C1')
  assert.deepEqual(suggestedLengthFor(rooms, 'C7'), { length: 8, roomIndex: 1 }, 'C7 los de C2')
  assert.equal(suggestedLengthFor(rooms, 'C8'), null, 'sin estancias que declaren C8 no hay sugerencia')
})

test('ignora longitudes vacías o no positivas', () => {
  assert.deepEqual(
    suggestedLengthFor([{ type: 'pasillo', area: 0, length: 0 }, { type: 'pasillo', area: 0, length: -3 }], 'C1'),
    null,
  )
  assert.equal(suggestedLengthFor([], 'C1'), null)
})

test('C12 sigue al circuito base declarado', () => {
  assert.deepEqual(suggestedLengthFor(rooms, 'C12', 'elevated', 'C4'), { length: 4, roomIndex: 2 })
  assert.equal(suggestedLengthFor(rooms, 'C12', 'elevated'), null, 'sin base no se inventa')
})

test('el campo de longitud ofrece el chip con la estancia y lo aplica con un clic', () => {
  const panel = read('components/interior-circuits-section.tsx')
  assert.match(panel, /suggestedLengthFor\(rooms, circuit\.id, grade, c12Base \?\? undefined\)/)
  assert.match(panel, /Usar \{fmtDec\(suggestion\.length\)\} m · \{labels\[suggestion\.roomIndex\]\}/)
  assert.match(panel, /onClick=\{\(\) => setLength\(circuit\.id, suggestion\.length\)\}/)
  assert.match(panel, /Longitud sugerida desde estancias · \$\{circuit\.id\}/, 'el chip tiene nombre accesible')
})

test('la ayuda describe la sugerencia sin presentarla como cálculo', () => {
  const help = read('components/help-doc.tsx')
  assert.match(help, /sugerencia.*estancias/, 'la ayuda habla de sugerencia, no de valor calculado')
})
