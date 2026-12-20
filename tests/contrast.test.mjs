import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { readAppCss } from './css-source.mjs'
import { readCalculatorUi } from './calculator-source.mjs'

/**
 * WCAG 2.x contrast guard.
 *
 * Reads the real tokens from app/globals.css, converts oklch to sRGB and checks
 * the pairs the interface actually renders. If someone retunes the palette and
 * a pair drops below AA, this fails before the change ships.
 */

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const css = readAppCss()

function block(start) {
  const from = css.indexOf(start)
  assert.notEqual(from, -1, `${start} block exists`)
  return css.slice(from, css.indexOf('\n}', from))
}

function rawTokens(source) {
  const tokens = new Map()
  for (const match of source.matchAll(/--([a-z0-9-]+):\s*(oklch\([^)]*\)|var\(--[a-z0-9-]+\)|#[0-9a-fA-F]{3,8});/g)) {
    tokens.set(match[1], match[2])
  }
  return tokens
}

function rawTabMapping(id, dark = false) {
  const selector = dark ? `html.dark[data-active-tab='${id}']` : `html[data-active-tab='${id}']`
  const start = css.indexOf(selector)
  assert.notEqual(start, -1, `${selector} block exists`)
  const open = css.indexOf('{', start)
  return rawTokens(css.slice(open, css.indexOf('\n}', open)))
}

function resolve(tokens, name) {
  let value = tokens.get(name)
  assert.ok(value, `--${name} is declared`)
  let hops = 0
  while (value.startsWith('var(')) {
    assert.ok(hops++ < 10, `--${name} does not loop`)
    value = tokens.get(value.slice(6, -1))
    assert.ok(value, `--${name} resolves through its var() chain`)
  }
  assert.ok(value.startsWith('oklch(') || value.startsWith('#'), `--${name} resolves to a colour`)
  return value
}

function parseOklch(value) {
  const [l, c, h] = value.slice(6, -1).trim().split(/\s+/)
  const lightness = l.endsWith('%') ? Number.parseFloat(l) / 100 : Number.parseFloat(l)
  return { l: lightness, c: Number.parseFloat(c), h: Number.parseFloat(h ?? '0') }
}

function parseHex(value) {
  const hex = value.slice(1)
  const full = hex.length === 3 ? hex.split('').map(channel => channel + channel).join('') : hex
  return [0, 2, 4].map(index => Number.parseInt(full.slice(index, index + 2), 16) / 255)
}

function toSrgb(value) {
  if (typeof value === 'string') return parseHex(value)
  const { l, c, h } = value
  const rad = (h * Math.PI) / 180
  const a = c * Math.cos(rad)
  const b = c * Math.sin(rad)
  const l1 = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m1 = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s1 = (l - 0.0894841775 * a - 1.291485548 * b) ** 3
  const channels = [
    4.0767416621 * l1 - 3.3077115913 * m1 + 0.2309699292 * s1,
    -1.2684380046 * l1 + 2.6097574011 * m1 - 0.3413193965 * s1,
    -0.0041960863 * l1 - 0.7034186147 * m1 + 1.707614701 * s1,
  ]
  return channels.map(channel => {
    const clamped = Math.min(1, Math.max(0, channel))
    return clamped <= 0.0031308 ? 12.92 * clamped : 1.055 * clamped ** (1 / 2.4) - 0.055
  })
}

function luminance(value) {
  const [r, g, b] = toSrgb(value.startsWith('#') ? value : parseOklch(value)).map(channel =>
    channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function ratio(fg, bg) {
  const a = luminance(fg)
  const b = luminance(bg)
  const [hi, lo] = a > b ? [a, b] : [b, a]
  return (hi + 0.05) / (lo + 0.05)
}

const TEXT_PAIRS = [
  ['ink', 'paper'],
  ['ink-soft', 'paper'],
  ['ink-muted', 'paper'],
  ['ink-subtle', 'paper'],
  ['ink-faint', 'paper'],
  ['ink-faint', 'surface-muted'],
  ['ink', 'surface-muted'],
  // El cambio de `--surface-page` de blanco a gris no puede degradar el texto que
  // se apoya en la página en vez de en una tarjeta: header, pie y estados vacíos.
  ['ink', 'surface-page'],
  ['ink-soft', 'surface-page'],
  ['ink-muted', 'surface-page'],
  ['ink-subtle', 'surface-page'],
  ['ink-faint', 'surface-page'],
  ['brand', 'paper'],
  ['brand-strong', 'paper'],
  ['brand-ink', 'brand-soft'],
  ['warning-ink', 'warning-soft'],
  ['tab-lga-ink', 'tab-lga-soft'],
  ['tab-di-ink', 'tab-di-soft'],
  ['danger', 'paper'],
  ['note-sand-ink', 'note-sand'],
  ['panel-foreground', 'panel'],
  ['panel-muted', 'panel'],
  ['brand-on-panel', 'panel'],
]

const UI_PAIRS = [
  ['input', 'paper'],
  ['ring', 'paper'],
]

const baseTokens = rawTokens(block(':root {'))
const themes = [
  ['light', [baseTokens]],
  ['dark', [baseTokens, rawTokens(block('.dark {'))]],
  ['didactic light', [baseTokens, rawTokens(block('html[data-explanation-mode="didactic"] {'))]],
  [
    'didactic dark',
    [
      baseTokens,
      rawTokens(block('.dark {')),
      rawTokens(block('html[data-explanation-mode="didactic"] {')),
      rawTokens(block('html.dark[data-explanation-mode="didactic"] {')),
    ],
  ],
  ['calculation light', [baseTokens, rawTokens(block('html[data-explanation-mode="calculation"] {'))]],
  [
    'calculation dark',
    [
      baseTokens,
      rawTokens(block('.dark {')),
      rawTokens(block('html[data-explanation-mode="calculation"] {')),
      rawTokens(block('html.dark[data-explanation-mode="calculation"] {')),
    ],
  ],
]

for (const [name, cascade] of themes) {
  // El valor efectivo es el del bloque de mayor especificidad que declara el token:
  // :root < .dark < html[data-explanation-mode] < html.dark[data-explanation-mode].
  const tokens = new Map(cascade.flatMap(layer => [...layer]))

  test(`${name} theme: body text keeps AA contrast`, () => {
    for (const [fg, bg] of TEXT_PAIRS) {
      const value = ratio(resolve(tokens, fg), resolve(tokens, bg))
      assert.ok(value >= 4.5, `${name}: ${fg} on ${bg} is ${value.toFixed(2)}:1, needs 4.5:1`)
    }
  })

  test(`${name} theme: field borders and focus ring reach 3:1`, () => {
    for (const [fg, bg] of UI_PAIRS) {
      const value = ratio(resolve(tokens, fg), resolve(tokens, bg))
      assert.ok(value >= 3, `${name}: ${fg} on ${bg} is ${value.toFixed(2)}:1, needs 3:1`)
    }
  })
}

const TAB_IDS = ['resumen', 'cargas', 'lga', 'di', 'interiores', 'esquema', 'administrativos', 'proyectos']
const TAB_ON_PANEL = {
  resumen: '#5eead4',
  cargas: '#60a5fa',
  lga: '#fb923c',
  di: '#fa4d6a',
  interiores: '#e879f9',
  esquema: '#fbbf24',
  administrativos: '#94a3b8',
  proyectos: '#2dd4bf',
}

test('every tab repoints primary, foreground, hover, ring and legacy brand aliases in light and dark', () => {
  for (const id of TAB_IDS) {
    const expected = {
      primary: `var(--tab-${id}-primary)`,
      'primary-foreground': `var(--tab-${id}-primary-foreground)`,
      'primary-hover': `var(--tab-${id}-primary-hover)`,
      ring: `var(--tab-${id}-primary)`,
      brand: `var(--tab-${id}-primary)`,
      'brand-strong': `var(--tab-${id}-primary-hover)`,
      'brand-ink': `var(--tab-${id}-ink)`,
      'brand-soft': `var(--tab-${id}-soft)`,
      'brand-line': `var(--tab-${id}-primary)`,
      'brand-mark': `var(--tab-${id}-primary)`,
      'brand-on-panel': TAB_ON_PANEL[id],
    }
    for (const dark of [false, true]) {
      const mapping = rawTabMapping(id, dark)
      for (const [role, value] of Object.entries(expected)) {
        assert.equal(mapping.get(role), value, `${id} ${dark ? 'dark' : 'light'} maps --${role} to ${value}`)
      }
      const selector = dark ? `html.dark[data-active-tab='${id}']` : `html[data-active-tab='${id}']`
      const open = css.indexOf('{', css.indexOf(selector))
      const source = css.slice(open, css.indexOf('\n}', open))
      assert.ok(
        source.includes(`--control-hover: color-mix(in oklab, var(--tab-${id}-primary) 14%, transparent);`),
        `${id} ${dark ? 'dark' : 'light'} tints control hover with --tab-${id}-primary`,
      )
      assert.ok(
        source.includes(`--control-hover-line: color-mix(in oklab, var(--border), var(--tab-${id}-primary) 45%);`),
        `${id} ${dark ? 'dark' : 'light'} tints control hover edge with --tab-${id}-primary`,
      )
    }
  }
})

for (const [name, cascade] of themes) {
  const baseTokensForTheme = new Map(cascade.flatMap(layer => [...layer]))

  for (const id of TAB_IDS) {
    const tokens = new Map([...baseTokensForTheme, ...rawTabMapping(id)])

    test(`${name} · ${id}: tab primary keeps AA contrast`, () => {
      const textPairs = [
        ['primary-foreground', 'primary'],
        ['primary-foreground', 'primary-hover'],
        ['primary', 'paper'],
        ['brand', 'paper'],
        ['brand-strong', 'paper'],
        ['brand-ink', 'brand-soft'],
        ['brand-on-panel', 'panel'],
        [`tab-${id}-ink`, `tab-${id}-soft`],
      ]
      for (const [fg, bg] of textPairs) {
        const value = ratio(resolve(tokens, fg), resolve(tokens, bg))
        assert.ok(value >= 4.5, `${name} · ${id}: ${fg} on ${bg} is ${value.toFixed(2)}:1, needs 4.5:1`)
      }

      const paired = [
        ['primary', 'background'],
        ['ring', 'paper'],
        ['ring', 'surface-page'],
        ['ring', 'surface-muted'],
        ['ring', 'panel'],
        ['brand-line', 'paper'],
      ]
      for (const [fg, bg] of paired) {
        const value = ratio(resolve(tokens, fg), resolve(tokens, bg))
        assert.ok(value >= 3, `${name} · ${id}: ${fg} on ${bg} is ${value.toFixed(2)}:1, needs 3:1`)
      }
    })
  }
}

test('faint ink is reserved for decorative marks, never for informative text', () => {
  const calc = readCalculatorUi()
  const lines = ['line-fields', 'line-results', 'line-panels', 'line-tables-dialog']
    .map(file => readFileSync(path.join(root, `components/${file}.tsx`), 'utf8'))
    .join('\n')
  const usages = [...`${calc}\n${lines}`.matchAll(/text-ink-ghost[^"`]*/g)].map(match => match[0])

  assert.equal(usages.length, 1, 'only the empty-cell dash may use the faintest ink')
  assert.match(calc, /text-ink-ghost">—<\/span>/, 'and it is the placeholder dash')
})

test('no focus ring is rendered at half opacity', () => {
  const files = ['button', 'input', 'select', 'checkbox', 'radio-group', 'tabs', 'field']
  for (const file of files) {
    const source = readFileSync(path.join(root, `components/ui/${file}.tsx`), 'utf8')
    assert.doesNotMatch(source, /ring-ring\/\d+/, `${file} keeps a full-strength focus ring`)
  }
})

test('every editable table control carries a programmatic name', () => {
  const calc = readCalculatorUi()
  const settingsDialog = readFileSync(path.join(root, 'components/calculation-settings-dialog.tsx'), 'utf8')
  const expected = [
    'aria-label={`Superficie (m²) · ${row.name}`}',
    'aria-label={`Previsión real (${powerUnit}) · ${row.name}`}',
    'aria-label={`Potencia · ${row.name}`}',
    'aria-label={`Descripción · Ascensor ${i + 1}`}',
    'aria-label={`Descripción · Motor ${i + 1}`}',
    'aria-label={`Descripción · Carga ${i + 1}`}',
    'label={`Potencia (${powerUnit}) · Vivienda ${i + 1}`}',
    'aria-label={`Viviendas (uds.) · Vivienda ${i + 1}`}',
    'aria-label={`Potencia directa (${settings.powerUnit}) · ${LIGHTING_LABELS[row.id]}`}',
    'label={`Tipo · ${row.name}`}',
    'label={`Ventilación · ${row.name}`}',
    'label={`Tipo ITA · ${row.name}`}',
    'label={`Unidad · ${row.name}`}',
    'label={`Electrificación · Vivienda ${i + 1}`}',
    'label={`Tipo de lámpara · ${LIGHTING_LABELS[row.id]}`}',
  ]

  for (const snippet of expected) {
    assert.ok(calc.includes(snippet), `table control labelled: ${snippet}`)
  }
  assert.match(settingsDialog, /aria-label=\{label\}/, 'ChoiceSelect forwards the label to its trigger')
  assert.match(calc, /\{header\}<\/span>/, 'the visual column label stays for sighted users')
})
