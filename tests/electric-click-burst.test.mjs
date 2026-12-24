import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { readAppCss } from './css-source.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = file => readFileSync(path.join(root, file), 'utf8')

const source = read('components/electric-click-burst.tsx')
const calculator = read('components/load-calculator.tsx')
const css = readAppCss()

test('la chispa al clic solo se enciende en modo didáctico', () => {
  assert.match(
    calculator,
    /<ElectricClickBurst enabled=\{explanationMode === 'didactic'\} \/>/,
    'the app enables the layer only in didactic mode',
  )
  assert.match(source, /useEffect\(\(\) => \{\s*if \(!enabled\) return/, 'no listener exists while disabled')
  assert.match(source, /document\.addEventListener\('pointerdown', onPointerDown/, 'the click starts a burst')
  assert.match(source, /if \(target\?\.closest\('#explanation-mode'\)\) return/, 'the mode switch does not spark')
  assert.match(
    source,
    /document\.removeEventListener\('pointerdown', onPointerDown\)/,
    'the listener is removed when the mode changes',
  )
})

test('la capa es decorativa y no bloquea la interfaz', () => {
  assert.match(
    css,
    /\.electric-click-layer\s*\{[^}]*position:\s*fixed;[^}]*pointer-events:\s*none;/,
    'the canvas is fixed and transparent to the pointer',
  )
  assert.match(css, /\.electric-click-layer\s*\{[^}]*z-index:\s*100;/, 'the effect paints over dialogs')
  assert.match(source, /createPortal\([\s\S]*document\.body\)/, 'it escapes the main stacking context')
  assert.match(source, /aria-hidden="true"/, 'the decorative canvas is hidden from assistive tech')
  assert.match(source, /getPropertyValue\('--brand'\)/, 'it takes colours from the live theme token')
})

test('la ráfaga dura dos ciclos y se apaga sola', () => {
  assert.match(source, /const DURATION = 1800/, 'total lifetime is ~1.8 s')
  assert.match(source, /const CYCLE = 560/, 'two cycles of 560 ms')
  assert.match(source, /const MAX_BURSTS = 5/, 'at most five bursts at once')
  assert.match(source, /if \(bursts\.length\) \{\s*rafId = requestAnimationFrame\(tick\)/, 'animates while bursts live')
  assert.match(source, /else \{\s*clearSurface\(\)/, 'clears the canvas once the last burst expires')
})

test('respeta prefers-reduced-motion con un anillo estático', () => {
  assert.match(source, /matchMedia\('\(prefers-reduced-motion: reduce\)'\)/, 'it reads the system preference')
  assert.match(source, /if \(reduceMq\.matches\) \{\s*drawStaticBurst/, 'reduced motion skips the animation')
  assert.match(source, /const STATIC_RING_MS = 1100/, 'the static ring fades after ~1.1 s')
  assert.match(source, /drawBurst\(context, b, 120, true\)/, 'the static ring is drawn once')
  assert.match(source, /if \(reduceMq\.matches\) stopAll\(\)/, 'turning reduced motion on stops live bursts')
})
