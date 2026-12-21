import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = file => readFileSync(path.join(root, file), 'utf8')

const CROQUIS_TOKENS = [
  'croquis-paper',
  'croquis-ink',
  'croquis-line',
  'croquis-muted',
  'croquis-accent',
]

test('croquis elevation is a token-only inline SVG with accessible labels', () => {
  const source = read('components/croquis-elevation.tsx')

  assert.doesNotMatch(source, /#[0-9a-f]{3,6}\b/i, 'sin colores hex en el componente')
  assert.doesNotMatch(source, /\brgb\(/i, 'sin rgb() en el componente')
  assert.doesNotMatch(source, /\boklch\(/i, 'sin oklch() en el componente')
  assert.match(source, /var\(--croquis-/, 'los colores salen de los tokens --croquis-*')

  assert.match(source, /role="img"/, 'el SVG se anuncia como imagen')
  assert.match(source, /<title/, 'el SVG lleva <title>')
  assert.match(source, /<desc/, 'el SVG lleva <desc>')
  assert.match(source, /Croquis orientativo/, 'la nota fija aparece en la lámina')
  assert.match(source, /CroquisSpec/, 'el componente tipa su spec con CroquisSpec')
  assert.match(source, /croquisSpec/, 'el spec se produce con croquisSpec')

  assert.doesNotMatch(source, /ESC\s*1:100/, 'sin escala gráfica de plano')
  assert.doesNotMatch(source, /1:100/, 'sin 1:100 en ningún texto')
})

test('croquis tokens live only in the first :root block', () => {
  const themes = read('app/styles/themes.css')
  const rootStart = themes.indexOf(':root {')
  assert.notEqual(rootStart, -1, ':root block exists')
  const rootEnd = themes.indexOf('\n}', rootStart)
  assert.notEqual(rootEnd, -1, ':root block is closed')
  const rootBlock = themes.slice(rootStart, rootEnd)
  const afterRoot = themes.slice(rootEnd)

  for (const token of CROQUIS_TOKENS) {
    const declaration = new RegExp(`--${token}:`, 'g')
    assert.match(rootBlock, new RegExp(`--${token}:`), `--${token} declared in :root`)
    const occurrences = themes.match(declaration) ?? []
    assert.equal(occurrences.length, 1, `--${token} is declared once (not duplicated in .dark or tab remaps)`)
    assert.doesNotMatch(afterRoot, new RegExp(`--${token}:`), `--${token} is not redeclared outside :root`)
  }
})

test('design/system.md documents the croquis sheet tokens', () => {
  const doc = read('design/system.md')
  const sectionStart = doc.indexOf('## Croquis (lámina)')
  assert.notEqual(sectionStart, -1, 'croquis section exists')
  const section = doc.slice(sectionStart, doc.indexOf('\n## ', sectionStart + 1))
  for (const token of CROQUIS_TOKENS) {
    assert.match(section, new RegExp(`\\| \`--${token}\` \\|`), `--${token} listed in the croquis table`)
  }
})
