import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'

// Plan 009 · la previsión deja nombrar locales y viviendas con la misma
// interacción que las estancias. Sin DOM en la suite, el contrato que se puede
// fijar es el del fuente: el campo accesible, su tope y el nombre numerado que
// sigue visible mientras se edita.
const root = new URL('../', import.meta.url)
const calculator = readFileSync(new URL('components/load-calculator.tsx', root), 'utf8')
const occurrences = pattern => (calculator.match(new RegExp(pattern, 'g')) ?? []).length

test('el campo de nombre es el mismo que el de las estancias', () => {
  assert.match(calculator, /import \{ ROOM_NAME_MAX_LENGTH \} from '@\/lib\/housing-points\.mjs'|ROOM_NAME_MAX_LENGTH[^\n]*from '\.\.\/lib\/housing-points\.mjs'/)
  assert.ok(occurrences('placeholder="Nombre \\(opcional\\)"') >= 2, 'local y vivienda comparten el placeholder de estancia')
  assert.ok(occurrences('maxLength=\\{ROOM_NAME_MAX_LENGTH\\}') >= 2, 'local y vivienda comparten el tope de 40')
})

test('el local conserva su número visible y añade el nombre al lado', () => {
  assert.match(calculator, /<span className="text-sm font-medium">\{localRowLabel\(row, i\)\}<\/span>/)
  assert.match(calculator, /aria-label=\{`Nombre \(opcional\) · \$\{localRowLabel\(row, i\)\}`\}/)
  assert.match(calculator, /customName/)
})

test('cada vivienda del grupo tiene su propio campo, sin partir el grupo', () => {
  assert.match(calculator, /aria-label=\{`Nombre \(opcional\) · Vivienda \$\{number\}`\}/)
  assert.match(calculator, /value=\{names\?\.\[slot\] \?\? ''\}/)
  // El campo escribe el nombre en el hueco de su vivienda, sin tocar `homes` ni el id.
  assert.match(calculator, /onChange=\{\(slot, value\) => setDwellingName\(i, slot, value\)\}/)
  assert.match(calculator, /const setDwellingName = \(index: number, slot: number, value: string\)/)
  assert.match(calculator, /Math\.max\(slot \+ 1, house\.dwellingNames\?\.length \?\? 0\)/, 'el hueco crece, nunca se trunca')
})

test('las etiquetas de la previsión salen del módulo de proyecto, no del componente', () => {
  assert.match(calculator, /import \{[^}]*localRowLabel[^}]*\} from '\.\.\/lib\/project-model\.mjs'/)
  assert.match(calculator, /import \{[^}]*unitLabel[^}]*\} from '\.\.\/lib\/project-model\.mjs'/)
})
