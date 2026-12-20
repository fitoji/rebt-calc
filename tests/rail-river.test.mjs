import assert from 'node:assert/strict'
import test from 'node:test'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { readAppCss } from './css-source.mjs'

/**
 * El río de luz del card de resultado: una capa decorativa que acompaña al
 * modo didáctico, como el fondo cálido de la página. Sólo vive en didáctico y
 * respeta la preferencia de menos movimiento.
 */

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = relative => readFileSync(path.join(root, relative), 'utf8')
const riverPath = 'components/rail-river.tsx'
const river = () => read(riverPath)
const railResult = () => read('components/rail-result.tsx')
const css = readAppCss()

test('el río es una pieza propia, decorativa y sin colores literales', () => {
  assert.ok(existsSync(path.join(root, riverPath)), `${riverPath} exists`)
  const source = river()
  assert.match(source, /export function RailRiver\(/, 'exports the river layer')
  assert.match(source, /aria-hidden="true"/, 'the river is decorative for assistive tech')
  assert.match(source, /<svg/, 'draws the strands as vector paths')
  assert.match(source, /preserveAspectRatio="none"/, 'the river stretches with the card height')
  assert.doesNotMatch(source, /#[0-9a-fA-F]{3,8}\b/, 'no hex colours')
  assert.doesNotMatch(source, /rgba?\(/, 'no rgb() colours')
  assert.doesNotMatch(source, /bg-\[\S+\]/, 'no arbitrary colour utilities')
})

test('la tarjeta de resultado monta el río dentro de RailCard', () => {
  const source = railResult()
  const start = source.indexOf('function RailCard(')
  assert.ok(start > 0, 'RailCard exists')
  const card = source.slice(start, source.indexOf('\nfunction ', start + 1))
  assert.match(source, /import \{ RailRiver \} from '\.\/rail-river'/, 'imports the river piece')
  assert.match(card, /<RailRiver \/>/, 'the card mounts the river once')
  assert.match(card, /relative isolate overflow-hidden rounded-panel bg-panel text-panel-foreground shadow-panel/,
    'the card isolates the river behind its content and keeps the rail recipe')
})

test('el río sólo se enciende en modo didáctico y vive detrás del contenido', () => {
  assert.match(css, /\.rail-river\s*\{[^}]*position: absolute;[^}]*inset: 0;[^}]*pointer-events: none;[^}]*opacity: 0;/,
    'the layer is absolute, non-interactive and hidden by default')
  assert.match(css, /html\[data-explanation-mode='didactic'\] \.rail-river\s*\{[^}]*opacity: 1;/,
    'didactic mode reveals the river')
  assert.match(css, /\.rail-river-path\s*\{[^}]*stroke: color-mix\(in oklab, var\(--panel-foreground\)[^}]*vector-effect: non-scaling-stroke/,
    'the strands are drawn with the panel ink token')
  assert.match(css, /\.rail-river-pulse\s*\{[^}]*stroke-dasharray:[^}]*animation: rail-river-flow/,
    'the light pulses travel along the strands')
  assert.match(css, /@keyframes rail-river-flow\s*\{/, 'the pulse motion is named')
  assert.match(css, /@keyframes rail-river-sway\s*\{/, 'the sway motion is named')
})

test('el footer monta el río horizontal sin volver oscuro el papel', () => {
  const footer = read('components/site-footer.tsx')
  assert.match(footer, /import \{ RailRiver \} from '\.\/rail-river'/, 'imports the river piece')
  assert.match(footer, /<RailRiver variant="footer" \/>/, 'the footer mounts the horizontal variant')
  assert.match(footer, /relative isolate overflow-hidden border-t border-line bg-paper/,
    'the footer keeps the light paper surface and isolates the river behind the content')
  assert.match(footer, /className="relative z-10 mx-auto/, 'the footer content stays above the river')
  assert.doesNotMatch(footer, /bg-panel/, 'the footer does not reuse the dark panel surface')
  assert.match(river(), /FOOTER_STRANDS/, 'the footer has its own horizontal strands')
  assert.match(river(), /viewBox=\{footer \? '0 0 1200 120' : '0 0 320 560'\}/, 'the footer uses a wide viewBox')

  // El footer es discreto: sólo dos hileras y un pulso por hilera.
  const footerStrands = river().slice(river().indexOf('const FOOTER_STRANDS'), river().indexOf('const FOOTER_PULSES'))
  assert.equal((footerStrands.match(/d: 'M/g) ?? []).length, 2, 'the footer draws exactly two rows')
  const footerPulses = river().slice(river().indexOf('const FOOTER_PULSES'), river().indexOf('const strandStyle'))
  assert.equal((footerPulses.match(/\{ strand: \d+/g) ?? []).length, 2, 'the footer keeps one pulse per row')
})

test('la variante del footer usa la tinta del tema y los acentos normales', () => {
  assert.match(css, /\.rail-river-footer \.rail-river-path\s*\{[^}]*stroke: color-mix\(in oklab, var\(--ink\) 30%, transparent\)/,
    'the strands take the theme ink, so light mode stays light')
  assert.match(css, /\.rail-river-footer \.rail-river-tone-a\s*\{[^}]*stroke: var\(--brand\)/,
    'the primary pulse uses the normal brand token on paper')
  assert.match(css, /\.rail-river-footer \.rail-river-tone-b\s*\{[^}]*stroke: var\(--secondary\)/,
    'the secondary pulse stays on the normal secondary token')
  assert.match(css, /\.rail-river-footer \.rail-river-tone-c\s*\{[^}]*stroke: var\(--accent\)/,
    'the warm pulse stays on the normal accent token')
})

test('el río respeta prefers-reduced-motion', () => {
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)\s*\{[^@]*\.rail-river-path,[^}]*\.rail-river-pulse\s*\{[^}]*animation: none;/,
    'the strands and pulses stop moving when the system asks for less motion')
})
