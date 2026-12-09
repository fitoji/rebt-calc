import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { svgStyleBlock, unifilarSvgTokenNames } from '../lib/unifilar.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const diagram = readFileSync(path.join(root, 'components/unifilar-diagram.tsx'), 'utf8')

test('el export conoce todos los tokens que la lámina pinta en línea', () => {
  const names = unifilarSvgTokenNames()
  for (const token of ['--ink', '--ink-faint', '--brand', '--danger', '--kind-dwelling', '--kind-irve']) {
    assert.ok(names.includes(token), `el export escribe ${token}`)
  }
  assert.equal(new Set(names).size, names.length, 'sin repetidos')
})

test('un token sin valor no se escribe', () => {
  assert.equal(svgStyleBlock({}), '')
  assert.equal(svgStyleBlock({ '--ink': '' }), '')
  assert.equal(svgStyleBlock({ '--ink': '   ' }), '')
  assert.equal(svgStyleBlock({ '--ink': null }), '')
})

test('solo se escriben variables CSS, y sin poder romper la hoja', () => {
  assert.equal(svgStyleBlock({ 'background': 'red' }), '', 'una propiedad suelta no es un token')
  const block = svgStyleBlock({ '--ink': '#111', '--malo': 'a}b;c' })
  assert.match(block, /^<style>:root,svg\{/, 'el bloque aplica al SVG suelto, que no tiene html')
  assert.doesNotMatch(block, /[};][^}]*;c/, 'un valor no puede cerrar la declaración ni inyectar reglas')
  assert.equal(svgStyleBlock({ '--ink': '#111' }), '<style>:root,svg{--ink:#111}</style>')
})

test('el botón de export clona la lámina viva en vez de redibujarla', () => {
  assert.match(diagram, /svgRef/, 'la lámina expone su nodo')
  assert.match(diagram, /cloneNode\(true\)/, 'el export clona el SVG que se ve')
  assert.doesNotMatch(diagram, /function buildSvgMarkup|drawSvg\(/, 'no hay un segundo dibujo que pueda desincronizarse')
  assert.match(diagram, /setAttribute\('xmlns', 'http:\/\/www\.w3\.org\/2000\/svg'\)/, 'un SVG suelto necesita su namespace')
  assert.match(diagram, /download = 'unifilar\.svg'/, 'el archivo tiene nombre')
  assert.match(diagram, /aria-label="Descargar el esquema en SVG"/, 'el control se nombra')
  assert.match(diagram, /unifilarSvgTokenNames\(\)/, 'los tokens salen de su única fuente')
  assert.match(diagram, /svgStyleBlock\(/, 'y se escriben en el archivo exportado')
})
