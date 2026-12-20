import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { readAppCss } from './css-source.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = p => readFileSync(path.join(root, p), 'utf8')

const css = readAppCss()

/**
 * El control de ancho ensancha el shell completo. El comportamiento —que las pestañas
 * ocupen su propia fila sin scroll, que el botón viva debajo y fuera del tablist, que anuncie su estado y
 * que header, contenido y footer midan lo mismo— se comprueba en
 * `e2e/width-toggle.spec.ts` contra el DOM real.
 */

// Centrado por defecto; el modo amplio usa 100% (no 100vw: ignora la barra de
// scroll y desborda). El fallback conserva el ancho de las páginas de lectura.
test('el ancho por defecto sigue centrado y el amplio llena el viewport sin 100vw', () => {
  assert.match(css, /\.mode-shell\s*\{\s*--shell-max:\s*80rem;/)
  assert.match(css, /\.mode-shell\[data-wide='true'\]\s*\{\s*--shell-max:\s*100%;/)
  assert.match(css, /\.shell-width\s*\{\s*max-width:\s*var\(--shell-max, 80rem\);/)
  assert.doesNotMatch(css, /--shell-max:\s*100vw/)
})

test('la mejora de movimiento respeta prefers-reduced-motion', () => {
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)[\s\S]*?\.shell-width\s*\{\s*transition:\s*none;/)
})

// Las páginas de lectura no se tocan: su medida de lectura es distinta.
test('las páginas de lectura mantienen su ancho', () => {
  assert.match(read('app/requisitos/page.tsx'), /mx-auto max-w-6xl/)
  assert.match(read('components/help-doc.tsx'), /mx-auto max-w-6xl/)
})
