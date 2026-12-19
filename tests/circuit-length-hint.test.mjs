import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = file => readFileSync(path.join(root, file), 'utf8')
const panel = read('components/interior-circuits-section.tsx')
const source = read('components/source-note.tsx')
const help = read('components/help-doc.tsx')

// El mismo patrón que las notas de fuente: un botón con nombre accesible que
// abre una hovercard al pasar el mouse o al enfocarlo, también en táctil.
test('existe una ayuda de información reutilizable y accesible', () => {
  assert.match(source, /export function InfoHint/)
  assert.match(source, /aria-label=\{label\}/)
  assert.match(source, /<HoverCardTrigger/)
  assert.match(source, /<Info aria-hidden="true"/)
})

test('el header de Longitud de la tabla de circuitos lleva la ayuda', () => {
  assert.match(panel, /import \{[^}]*InfoHint[^}]*\} from '@\/components\/source-note'/)
  const tableStart = panel.indexOf('<Table aria-label={`Circuitos de la vivienda')
  assert.ok(tableStart > 0, 'la tabla de circuitos existe')
  const header = panel.slice(tableStart, panel.indexOf('</TableHeader>', tableStart))
  assert.match(header, /Longitud/, 'el header de Longitud existe')
  assert.match(header, /<InfoHint label="Cómo se mide la longitud del circuito">/)
  assert.match(header, /punto de utilización más alejado/, 'explica hasta dónde se mide')
  assert.match(header, /cuadro/, 'explica desde dónde se mide')
  assert.match(header, /ITC-BT-25/)
})

test('la explicación no es la suma de ramas y usa el límite del 3 %', () => {
  const start = panel.indexOf('<InfoHint label="Cómo se mide la longitud del circuito">')
  const hint = panel.slice(start, panel.indexOf('</InfoHint>', start))
  assert.match(hint, /No es la suma de las ramas/)
  assert.match(hint, /3 %/)
  assert.match(hint, /intensidad nominal del interruptor automático/)
})

test('la ayuda general describe el mismo criterio', () => {
  assert.match(help, /longitud del circuito, medida desde el cuadro hasta el punto de utilización más alejado/)
  assert.match(help, /[Cc]on ella se calcula la caída al 3 %/)
})
