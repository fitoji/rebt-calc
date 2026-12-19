import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = file => readFileSync(path.join(root, file), 'utf8')

const calc = read('components/load-calculator.tsx')
const fields = read('components/line-fields.tsx')
const panels = read('components/line-panels.tsx')

// La card resumen de la pestaña DI: desde su título hasta el panel de la derivación.
const card = calc.slice(calc.indexOf('Derivaciones del proyecto'), calc.indexOf('<DiPanel'))

test('la card de derivaciones del proyecto no muestra la columna Método', () => {
  assert.ok(card.length > 0, 'la card existe en la pestaña DI')
  assert.doesNotMatch(card, /<TableHead[^>]*>Método</, 'la columna Método salió de la tabla resumen')
  assert.doesNotMatch(card, /label=\{`Método · /, 'tampoco queda el selector de método por fila')
})

test('la card de derivaciones del proyecto conserva las demás columnas', () => {
  for (const column of ['Tipo', 'Elemento', 'Sistema', 'Potencia', 'Longitud', 'Sección', 'Caída']) {
    assert.match(card, new RegExp(`<TableHead[^>]*>${column}<`), `la columna ${column} sigue en la tabla`)
  }
  // Sigue el orden de siempre: la columna que salió era la del calibre.
  const order = ['Tipo', 'Elemento', 'Sistema', 'Potencia', 'Longitud', 'Sección', 'Caída']
    .map(column => card.search(new RegExp(`<TableHead[^>]*>${column}<`)))
  assert.deepEqual([...order].sort((a, b) => a - b), order, 'las siete columnas conservan su orden')
  assert.equal((card.match(/<TableHead /g) ?? []).length, 7, 'la tabla queda con siete columnas')
})

// S1 (L8): el calibre no se edita en la tabla resumen del proyecto; su campo
// vive en la card individual de la derivación, junto a la potencia prevista.
test('la card de derivaciones del proyecto no tiene columna de calibre ni input por fila', () => {
  assert.doesNotMatch(
    card,
    /<TableHead[^>]*>\{diDeviceColumnLabel\(calculatedDerivations\)\}<\/TableHead>/,
    'el encabezado del calibre salió de la tabla',
  )
  assert.doesNotMatch(card, /deviceLabelFor\(/, 'la card ya no rotula ninguna celda con la clase de la derivación')
  assert.doesNotMatch(card, /protectionA/, 'ni queda el input ni el escritor del calibre por fila')
})

test('el método sigue presente y editable en la card individual de la derivación', () => {
  assert.match(fields, /label="Método de instalación"/, 'el panel de la DI expone el método')
  assert.match(fields, /options=\{METHODS\.map/, 'el método se elige con un select de METHODS')
})

// S1 (L8): el campo del calibre abre el bloque «Cables» junto a la potencia
// prevista, antes del factor de potencia.
test('el calibre de la DI va inmediatamente después de la potencia prevista', () => {
  const di = panels.slice(panels.indexOf('export function DiPanel'))
  assert.ok(di.length > 0, 'el panel de la DI existe')

  const power = di.indexOf('id="di-power"')
  const forecast = di.indexOf('<PowerFromForecastField')
  const protection = di.indexOf('id="di-protection"')
  const cosphi = di.indexOf('id="di-cosphi"')

  assert.ok(power > 0, 'la potencia prevista se edita en el panel')
  assert.ok(forecast > 0, 'o se lee de la previsión cuando la manda la carga')
  assert.ok(protection > 0, 'el campo del calibre sigue en el panel')
  assert.ok(cosphi > 0, 'el factor de potencia se conserva')
  assert.ok(Math.max(power, forecast) < protection, 'el calibre va después de la potencia prevista')
  assert.ok(protection < cosphi, 'y antes del factor de potencia: comparten la primera fila')

  assert.match(
    di,
    /<ProtectionSelect\n\s*id="di-protection"\n\s*ariaLabel=\{editingLabel \? `\$\{deviceLabel\} · \$\{editingLabel\}` : deviceLabel\}\n\s*recommended=\{recommendedProtection \?\? null\}\n\s*value=\{state\.protectionA\}\n\s*onChange=\{value => onChange\(\{ protectionA: value \}\)\}/,
    'el campo no cambia de sitio: selector de la serie sobre el mismo calibre, rótulo por clase y escritura del valor del desplegable',
  )
})
