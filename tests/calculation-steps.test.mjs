import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = p => readFileSync(path.join(root, p), 'utf8')

const component = read('components/calculation-steps.tsx')
const panel = read('components/interior-panel.tsx')

test('el render acepta un título propio y conserva el de siempre por defecto', () => {
  assert.match(component, /title = 'Desarrollo del cálculo'/, 'el rótulo tiene un valor por defecto')
  assert.match(component, /<h3 id=\{headingId\}[^>]*>\{title\}<\/h3>/, 'el encabezado imprime el título recibido')
})

test('un desarrollo con id se etiqueta por su encabezado y no repite el aria-label', () => {
  assert.match(component, /const headingId = id == null \? undefined : `\$\{id\}-title`/, 'el id del encabezado sale del prop')
  assert.match(component, /aria-labelledby=\{headingId\}/, 'la región se etiqueta por su encabezado')
  assert.match(component, /aria-label=\{headingId == null \? title : undefined\}/, 'sin id, el rótulo sigue siendo el nombre accesible')
})

test('los pasos son una lista ordenada', () => {
  assert.match(component, /<ol[^>]*>/, 'el contenedor es una lista ordenada')
  assert.match(component, /<li[\s\S]*key=\{step\.id\}/, 'cada paso es un elemento de la lista')
  assert.doesNotMatch(component, /<article/, 'el article se retiró')
})

test('los dos desarrollos de Cuadros se distinguen en la misma pantalla', () => {
  assert.match(panel, /<CalculationSteps id="interior-steps" title=\{interiorExplanation\.title\}/, 'el desarrollo del DGMP tiene id y título propios')
  assert.match(panel, /<CalculationSteps id="points-steps" title=\{pointsExplanation\.title\}/, 'el desarrollo de puntos también')
})
