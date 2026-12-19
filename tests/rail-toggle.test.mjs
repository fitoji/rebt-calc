import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { readAppCss } from './css-source.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const calc = readFileSync(path.join(root, 'components/load-calculator.tsx'), 'utf8')
const css = readAppCss()

const tabsAt = calc.indexOf('<Tabs ')
const tabsEnd = calc.indexOf('</Tabs>', tabsAt)
const tabBarAt = calc.indexOf('function LoadCalculatorTabBar(')
const tabBarEnd = calc.indexOf('\nfunction ', tabBarAt + 10)
const tabBar = calc.slice(tabBarAt, tabBarEnd < 0 ? undefined : tabBarEnd)
const tabsListEnd = tabBar.indexOf('</TabsList>')
const controlAt = tabBar.indexOf('aria-expanded={!railCollapsed}')

// El control vive junto al de ancho, fuera del tablist: sigue alcanzable cuando
// el rail está minimizado y el reorden sigue midiendo sólo las pestañas.
test('el control del rail está en la fila de pestañas, fuera del tablist', () => {
  assert.ok(controlAt > 0, 'the rail control exists')
  assert.ok(controlAt > tabsListEnd, 'it sits after TabsList, never inside it')
  assert.ok(tabsAt < calc.indexOf('<LoadCalculatorTabBar') && calc.indexOf('<LoadCalculatorTabBar') < tabsEnd, 'and inside the tabs container')
})

// Un botón que muestra/oculta contenido es un disclosure: aria-expanded y
// aria-controls, con nombre estable y pista de acción en el título.
test('el control es un disclosure accesible', () => {
  assert.match(calc, /aria-label="Panel de proyecto"/)
  assert.match(calc, /aria-controls="project-rail"/)
  assert.match(calc, /aria-expanded=\{!railCollapsed\}/)
  assert.match(calc, /title=\{railCollapsed \? 'Mostrar el panel de proyecto' : 'Minimizar el panel de proyecto'\}/)
  assert.match(calc, /<PanelRightClose aria-hidden="true" \/>/)
  assert.match(calc, /<PanelRightOpen aria-hidden="true" \/>/)
})

test('el aside tiene id, estado de plegado y sale del árbol accesible', () => {
  assert.match(calc, /<aside id="project-rail" data-collapsed=\{railCollapsed \? 'true' : undefined\}/)
  assert.match(calc, /aria-hidden=\{railCollapsed \? true : undefined\}/)
  assert.match(calc, /inert=\{railCollapsed\}/)
  assert.match(calc, /rail-panel flex min-w-0 flex-col gap-4/)
})

test('el grid mantiene dos columnas y anima su ancho al minimizar', () => {
  assert.match(calc, /'grid min-w-0 items-start gap-6 shell-grid'/)
  assert.match(calc, /railCollapsed \? 'xl:grid-cols-\[minmax\(0,1fr\)_0px\] xl:gap-0' : 'xl:grid-cols-\[minmax\(0,1fr\)_320px\]'/)
})

test('la columna, el hueco y la tarjeta se animan con el mismo ritmo', () => {
  assert.match(css, /\.shell-grid\s*\{[\s\S]*?grid-template-columns var\(--dur-slow\) var\(--ease-in-out\)[\s\S]*?gap var\(--dur-slow\) var\(--ease-in-out\)/)
  assert.match(css, /\.rail-panel\s*\{[\s\S]*?opacity var\(--dur-slow\) var\(--ease-in-out\)[\s\S]*?translate var\(--dur-slow\) var\(--ease-in-out\)/)
  // visibility se retrasa al final: el contenido no desaparece antes de la transición.
  assert.match(css, /\.rail-panel\[data-collapsed='true'\]\s*\{[\s\S]*?visibility 0s linear var\(--dur-slow\)/)
})

test('el movimiento reducido desactiva la animación del plegado', () => {
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)[\s\S]*?\.shell-grid,\s*\.rail-panel,[\s\S]*?transition:\s*none;/)
})

test('el rail arranca visible', () => {
  assert.match(calc, /const \[railCollapsed, setRailCollapsed\] = useState\(false\)/)
})
