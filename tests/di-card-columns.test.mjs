import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = file => readFileSync(path.join(root, file), 'utf8')

const calc = read('components/load-calculator.tsx')
const modules = read('components/line-modules.tsx')

// La card resumen de la pestaña DI: desde su título hasta el panel de la derivación.
const card = calc.slice(calc.indexOf('Derivaciones del proyecto'), calc.indexOf('<DiPanel'))

test('la card de derivaciones del proyecto no muestra la columna Método', () => {
  assert.ok(card.length > 0, 'la card existe en la pestaña DI')
  assert.doesNotMatch(card, /<TableHead[^>]*>Método</, 'la columna Método salió de la tabla resumen')
  assert.doesNotMatch(card, /label=\{`Método · /, 'tampoco queda el selector de método por fila')
})

test('la card de derivaciones del proyecto conserva las demás columnas', () => {
  for (const column of ['Tipo', 'Elemento', 'Sistema', 'Potencia', 'Longitud', 'Protección', 'Sección', 'Caída']) {
    assert.match(card, new RegExp(`<TableHead[^>]*>${column}<`), `la columna ${column} sigue en la tabla`)
  }
})

test('el método sigue presente y editable en la card individual de la derivación', () => {
  assert.match(modules, /label="Método de instalación"/, 'el panel de la DI expone el método')
  assert.match(modules, /options=\{METHODS\.map/, 'el método se elige con un select de METHODS')
})
