import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = file => readFileSync(path.join(root, file), 'utf8')
const { housingCircuitsFor } = await import('../lib/housing-circuits.ts')

// Un circuito desactivado deja de existir para la vivienda: no se dibuja, no
// cuenta para diferenciales y no llega a los documentos.
test('los circuitos desactivados salen de la lista de la vivienda', () => {
  const all = housingCircuitsFor(9200, { hasIrve: true })
  assert.ok(all.some(circuit => circuit.id === 'C10'), 'C10 existe en elevada')

  const off = housingCircuitsFor(9200, { hasIrve: true, disabledCircuits: ['C10'] })
  assert.equal(off.some(circuit => circuit.id === 'C10'), false, 'C10 desaparece')
  assert.equal(off.length, all.length - 1, 'y la lista pierde una sola fila')

  const split = housingCircuitsFor(9200, { c4Mode: 3, disabledCircuits: ['C4'] })
  assert.equal(split.some(circuit => circuit.id === 'C4' || circuit.baseId === 'C4'), false, 'desactivar C4 quita sus ramas')

  assert.deepEqual(
    housingCircuitsFor(5750, { disabledCircuits: ['C10'] }).map(circuit => circuit.id),
    ['C1', 'C2', 'C3', 'C4', 'C5'],
    'la básica sigue con sus cinco circuitos obligatorios',
  )
})

test('el estado de la vivienda guarda qué circuitos están desactivados', () => {
  const inputs = read('lib/interior-panel-inputs.ts')
  const installation = read('lib/interior-installation.ts')
  assert.match(inputs, /disabledCircuits\?: string\[\]/, 'el tipo de la vivienda lo admite')
  assert.match(inputs, /disabledCircuits: string\[\]/, 'el estado del panel lo admite')
  assert.match(installation, /disabledCircuits: \[\]/, 'y el estado por defecto lo inicializa')
})

test('la tabla de circuitos ofrece el check de uso en elevada', () => {
  const panel = read('components/interior-panel.tsx')
  const circuits = read('components/interior-circuits-section.tsx')
  const tableStart = circuits.indexOf('<Table aria-label={`Circuitos de la vivienda')
  const table = circuits.slice(tableStart, circuits.indexOf('</TableHeader>', tableStart))
  assert.match(table, /grade === 'elevated' && <TableHead/, 'la columna aparece sólo en elevada')
  assert.match(circuits, /aria-label=\{`Usar circuito \$\{circuit\.id\}/)
  assert.match(circuits, /setCircuitEnabled\(circuit\.id, checked === true\)/)
  assert.match(panel, /disabledCircuits: inputs\.disabledCircuits/, 'la tabla usa la lista filtrada')
})

test('la ayuda describe el check de uso', () => {
  assert.match(read('components/help-doc.tsx'), /check «Usar circuito»/)
  assert.match(read('components/help-doc.tsx'), /no aparece en el informe ni en las hojas ELEC-2 y ELEC-3/)
})

test('ELEC-2, ELEC-3 y el informe filtran con la misma lista', () => {
  const calc = read('components/load-calculator.tsx')
  const report = read('lib/load-report-rows.ts')
  assert.equal(((calc + report).match(/disabledCircuits: dwelling\.interior\?\.disabledCircuits \?\? \[\]/g) ?? []).length, 2, 'documento e informe')
  const unifilar = read('lib/unifilar.ts')
  assert.match(unifilar, /disabledCircuits: interior\.disabledCircuits \?\? \[\]/, 'el esquema unifilar usa la misma lista')
  const explanation = read('lib/dwelling-explanation.ts')
  assert.match(explanation, /disabledCircuits/, 'y la explicación también')
})
