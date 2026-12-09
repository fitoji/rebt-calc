import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const diagram = readFileSync(path.join(root, 'components/unifilar-diagram.tsx'), 'utf8')

/**
 * La selección es comportamiento de navegador: sin Playwright estas pruebas solo
 * fijan el contrato del código. La interacción real se verifica a mano y queda
 * como deuda declarada del §10 de la auditoría.
 */

test('la lámina no calcula geometría propia: la pide a la escena', () => {
  assert.match(diagram, /buildUnifilarScene\(\{/, 'la escena sale del módulo puro')
  assert.match(diagram, /derivationSlots\(derivation\)/, 'las alturas de la columna también')
  assert.doesNotMatch(
    diagram,
    /const meterY = L\.busY \+ 40/,
    'el componente no vuelve a escribir las alturas a mano',
  )
})

test('los elementos inspeccionables son controles de teclado', () => {
  assert.match(diagram, /role="button"/, 'cada elemento seleccionable es un botón')
  assert.match(diagram, /tabIndex=\{0\}/, 'y entra en el orden de tabulación')
  assert.match(diagram, /aria-pressed=\{selected\}/, 'el estado de selección se anuncia')
  assert.match(diagram, /aria-label=\{nameFor\(node\)\}/, 'cada control tiene nombre accesible')
  assert.match(diagram, /event\.key === 'Enter' \|\| event\.key === ' '/, 'Enter y Espacio seleccionan')
  assert.match(diagram, /if \(event\.key === 'Escape'\) setSelectedId\(null\)/, 'Escape suelta la selección')
})

test('el SVG deja de ser una imagen opaca y describe la escena', () => {
  assert.match(diagram, /role="group"/, 'un role="img" escondería los controles a los lectores')
  assert.match(diagram, /aria-roledescription="esquema unifilar"/, 'la escena se nombra')
  assert.match(diagram, /elementos se pueden seleccionar/, 'la región anuncia que hay elementos seleccionables')
  assert.doesNotMatch(diagram, /role="img"/, 'no queda el rol que bloquea los descendientes')
})

test('el detalle se anuncia como región con su encabezado', () => {
  assert.match(diagram, /<section[\s\S]{0,120}aria-labelledby="unifilar-detail-title"/, 'el detalle es una región con nombre')
  assert.match(diagram, /<h4 id="unifilar-detail-title"/, 'y el nombre es su encabezado')
  assert.match(diagram, /const issues = res\?\.issues \?\? \[\]/, 'los avisos salen del resultado, sin recalcular')
})

test('la selección no se guarda en el proyecto', () => {
  assert.doesNotMatch(diagram, /localStorage|saveCalculatorInputs|saveDocumentationSnapshot/, 'la lámina no toca la persistencia')
  assert.match(diagram, /useState<string \| null>\(null\)/, 'es estado local de la lámina')
})

test('la numeración sale del orden de la escena y se comparte', () => {
  const scene = readFileSync(path.join(root, 'lib/unifilar.mjs'), 'utf8')
  assert.match(scene, /index, /, 'cada nodo lleva su lugar en la escena')
  assert.match(diagram, /'DI-'\}\{index \+ 1\}/, 'la lámina numera la columna con ese lugar')
  assert.match(diagram, /const number = `DI-\$\{\(node\.index \?\? 0\) \+ 1\}`/, 'los nombres accesibles usan el mismo número')
  assert.match(diagram, /DI-\$\{\(node\.index \?\? 0\) \+ 1\} · \$\{derivation\?\.label\}/, 'y el detalle también')
})
