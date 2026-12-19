import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { readAppCss } from './css-source.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = p => readFileSync(path.join(root, p), 'utf8')

const calc = read('components/load-calculator.tsx')
const css = readAppCss()
const header = read('components/site-header.tsx')
const footer = read('components/site-footer.tsx')

const tabsAt = calc.indexOf('<Tabs ')
const tabsEnd = calc.indexOf('</Tabs>', tabsAt)
const tabBarAt = calc.indexOf('function LoadCalculatorTabBar(')
const tabBarEnd = calc.indexOf('\nfunction ', tabBarAt + 10)
const tabBar = calc.slice(tabBarAt, tabBarEnd < 0 ? undefined : tabBarEnd)
const tabsListEnd = tabBar.indexOf('</TabsList>')
const contentGridAt = calc.indexOf("cn('grid min-w-0", tabsAt)
const controlAt = tabBar.indexOf('aria-pressed={wideLayout}')
const tabsRowEnd = tabBar.length

// El control de ancho es una vista del contenido, no una pestaña más: va en la
// misma fila, después del tablist y antes del grid de paneles.
test('el botón de ancho vive al lado de las pestañas, fuera del tablist', () => {
  assert.ok(controlAt > 0, 'the width control exists in the tabs row')
  assert.ok(controlAt > tabsListEnd, 'the control sits after TabsList, never inside it')
  assert.ok(controlAt < tabsRowEnd, 'and before the content grid, in the tabs row')
})

// La etiqueta no cambia: el estado lo comunica aria-pressed. El título nombra
// la acción siguiente y el icono muestra el estado de un vistazo.
test('el control es accesible: nombre estable, estado y acción', () => {
  assert.match(calc, /aria-pressed=\{wideLayout\}/)
  assert.match(calc, /title=\{wideLayout \? 'Volver al ancho centrado' : 'Ocupar todo el ancho de la pantalla'\}/)
  assert.match(calc, /<Minimize2 aria-hidden="true"/)
  assert.match(calc, /<Maximize2 aria-hidden="true"/)
  assert.match(calc, /<span>Ancho completo<\/span>/)
})

// El reorden mide los tabs dentro del ref; el botón nuevo no puede entrar ahí.
test('el reorden de pestañas sigue midiendo sólo el tablist', () => {
  assert.match(calc, /<div ref=\{tabListRef\} className="min-w-0 max-w-full flex-1">/)
})

// Centrado por defecto; el modo amplio usa 100% (no 100vw: ignora la barra de
// scroll y desborda). El fallback conserva el ancho de las páginas de lectura.
test('el ancho por defecto sigue centrado y el amplio llena el viewport sin 100vw', () => {
  assert.match(css, /\.mode-shell\s*\{\s*--shell-max:\s*80rem;/)
  assert.match(css, /\.mode-shell\[data-wide='true'\]\s*\{\s*--shell-max:\s*100%;/)
  assert.match(css, /\.shell-width\s*\{\s*max-width:\s*var\(--shell-max, 80rem\);/)
  assert.doesNotMatch(css, /--shell-max:\s*100vw/)
})

test('header, contenido y footer comparten el mismo ancho', () => {
  assert.match(header, /mx-auto flex shell-width/)
  assert.match(footer, /mx-auto flex shell-width/)
  assert.match(calc, /<div className="mx-auto shell-width px-5 py-8 lg:px-8">/)
  assert.match(calc, /data-wide=\{wideLayout \? 'true' : undefined\}/)
})

test('la mejora de movimiento respeta prefers-reduced-motion', () => {
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)[\s\S]*?\.shell-width\s*\{\s*transition:\s*none;/)
})

// Las páginas de lectura no se tocan: su medida de lectura es distinta.
test('las páginas de lectura mantienen su ancho', () => {
  assert.match(read('app/requisitos/page.tsx'), /mx-auto max-w-6xl/)
  assert.match(read('components/help-doc.tsx'), /mx-auto max-w-6xl/)
})
