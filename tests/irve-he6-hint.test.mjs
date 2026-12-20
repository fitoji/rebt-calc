import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const cargas = readFileSync(path.join(root, 'components/cargas-tab.tsx'), 'utf8')
const sourceNote = readFileSync(path.join(root, 'components/source-note.tsx'), 'utf8')

/** El bloque P5 de la previsión de cargas, desde su ítem hasta el cierre. */
function p5Block() {
  const start = cargas.indexOf('<AccordionItem value="p5"')
  assert.notEqual(start, -1, 'P5 sigue en la previsión de cargas')
  const end = cargas.indexOf('</AccordionItem>', start)
  assert.notEqual(end, -1, 'P5 se cierra')
  return cargas.slice(start, end)
}

test('P5 explica las dotaciones del CTE DB-HE 6 en una hover card de información', () => {
  const block = p5Block()
  const start = block.indexOf('<InfoHint label="Qué es el CTE DB-HE 6 y qué dotaciones exige">')
  assert.notEqual(start, -1, 'P5 lleva el icono de información del DB-HE 6')
  const end = block.indexOf('</InfoHint>', start)
  assert.notEqual(end, -1, 'la pista del DB-HE 6 se cierra')
  const hint = block.slice(start, end)

  assert.match(hint, /CTE DB-HE 6/, 'nombra la sección del CTE')
  assert.match(hint, /RD 450\/2022/, 'cita la norma que la añadió')
  assert.match(hint, /100 % de las plazas/, 'residencial privado: conductos para el 100 %')
  assert.match(hint, /20 %/, 'otros usos: conductos para el 20 %')
  assert.match(hint, /40 plazas/, 'otros usos: una estación cada 40 plazas')
  assert.match(hint, /20 plazas/, 'Administración General del Estado: una estación cada 20 plazas')
  assert.match(hint, /5 plazas accesibles/, 'plazas accesibles: una estación cada 5')
  assert.match(hint, /RD 542\/2020/, 'recuerda que el 15 % de la ITC-BT-52 quedó derogado')
  assert.match(hint, /<BoeLink href=\{BOE_RD_450_2022\}/, 'enlaza al BOE del RD 450/2022')
})

test('la constante del RD 450/2022 apunta al BOE', () => {
  assert.match(
    sourceNote,
    /export const BOE_RD_450_2022 = 'https:\/\/www\.boe\.es\/buscar\/doc\.php\?id=BOE-A-2022-9848'/,
    'el enlace del RD 450/2022 sale del catálogo compartido',
  )
})
