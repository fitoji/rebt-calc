import assert from 'node:assert/strict'
import test from 'node:test'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { readAppCss } from './css-source.mjs'

/**
 * Aurora accordion del modo didáctico en Previsión de cargas.
 *
 * Al abrir un bloque P2–P5, el panel se expande con la curva con rebote del
 * modo didáctico y el item abierto se vuelve una tarjeta con un haz de aurora
 * que recorre su borde. Sólo existe en didáctico y se apaga con menos
 * movimiento.
 */

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = relative => readFileSync(path.join(root, relative), 'utf8')
const cargas = read('components/cargas-tab.tsx')
const css = readAppCss()
const stylePath = 'app/styles/aurora-accordion.css'
const aurora = () => read(stylePath)

test('el acordeón de Previsión de cargas lleva su marca para el efecto', () => {
  assert.match(cargas, /aria-label="Bloques de previsión"/, 'the section is the forecast blocks')
  assert.match(
    cargas,
    /<Accordion multiple defaultValue=\{\['p2'\]\} className="prevision-accordion">/,
    'the forecast accordion root is marked without touching other accordions',
  )
})

test('el efecto aurora vive en su hoja y sólo se enciende en modo didáctico', () => {
  assert.ok(existsSync(path.join(root, stylePath)), `${stylePath} exists`)
  assert.match(css, /\/\* app\/styles\/aurora-accordion\.css \*\//, 'globals imports the aurora stylesheet')
  assert.match(css, /@property --aurora-angle\s*\{\s*syntax: '<angle>';/, 'the beam angle is registered for smooth rotation')
  assert.match(aurora(), /html\[data-explanation-mode='didactic'\] \.prevision-accordion/, 'rules are scoped to didactic mode')
  assert.doesNotMatch(aurora(), /#[0-9a-fA-F]{3,8}\b/, 'uses semantic tokens, not literal hex colours')
  assert.match(aurora(), /var\(--brand\)/, 'brand token')
  assert.match(aurora(), /var\(--secondary\)/, 'secondary token')
  assert.match(aurora(), /var\(--accent\)/, 'accent token')
})

test('el item abierto se vuelve una tarjeta con haz de aurora en el borde', () => {
  const source = aurora()
  assert.match(source, /data-slot='accordion-item'\]\[data-open\]::after/, 'the open item draws the beam ring')
  assert.match(source, /conic-gradient\(\s*from var\(--aurora-angle\)/, 'the ring is a rotating conic gradient')
  assert.match(source, /mask-composite: exclude/, 'the conic gradient only paints the border ring')
  assert.match(source, /::before[\s\S]*radial-gradient/, 'the open item gets the soft aurora wash')
  assert.match(source, /@keyframes aurora-spin/, 'the beam travels around the border')
  assert.match(source, /@keyframes aurora-bloom/, 'the wash blooms on expansion')
  assert.match(source, /\[data-slot='accordion-item'\]\[data-open\] > \*/, 'content paints above the aurora')
})

test('la apertura usa la curva con rebote del modo didáctico', () => {
  const source = aurora()
  assert.match(source, /\.prevision-accordion \[data-slot='accordion-panel'\]\s*\{[^}]*transition: height[^;]*var\(--ease-pop\)/,
    'panel height springs open with the didactic curve')
  assert.match(source, /\.prevision-accordion \[data-slot='accordion-panel'\]\[data-starting-style\] > \*/,
    'the panel content gets its own entrance')
})

test('el cierre mantiene el halo mientras el panel se recoge', () => {
  assert.match(aurora(), /:has\(\[data-slot='accordion-panel'\]\[data-ending-style\]\)/,
    'the closing panel keeps the aurora card during collapse')
})

test('el efecto respeta prefers-reduced-motion', () => {
  const source = aurora()
  assert.match(source, /@media \(prefers-reduced-motion: reduce\)\s*\{[\s\S]*?animation: none;/, 'beam and bloom stop moving')
  assert.match(source, /@media \(prefers-reduced-motion: reduce\)\s*\{[\s\S]*?transition-duration: 1ms;/, 'expansion becomes immediate')
})
