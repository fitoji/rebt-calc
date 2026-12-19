import assert from 'node:assert/strict'
import test from 'node:test'
import { readAppCss } from './css-source.mjs'

/**
 * El rail plega su columna y anima el hueco con el mismo ritmo de la card.
 *
 * Lo demás —que el control sea un disclosure, que viva fuera del tablist, que
 * el aside salga del árbol accesible al plegarse y que el grid pierda la
 * columna de 320 px— se comprueba en `e2e/rail-toggle.spec.ts` contra el DOM
 * real, no leyendo el fuente.
 */
const css = readAppCss()

test('la columna, el hueco y la tarjeta se animan con el mismo ritmo', () => {
  assert.match(css, /\.shell-grid\s*\{[\s\S]*?grid-template-columns var\(--dur-slow\) var\(--ease-in-out\)[\s\S]*?gap var\(--dur-slow\) var\(--ease-in-out\)/)
  assert.match(css, /\.rail-panel\s*\{[\s\S]*?opacity var\(--dur-slow\) var\(--ease-in-out\)[\s\S]*?translate var\(--dur-slow\) var\(--ease-in-out\)/)
  // visibility se retrasa al final: el contenido no desaparece antes de la transición.
  assert.match(css, /\.rail-panel\[data-collapsed='true'\]\s*\{[\s\S]*?visibility 0s linear var\(--dur-slow\)/)
})

test('el movimiento reducido desactiva la animación del plegado', () => {
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)[\s\S]*?\.shell-grid,\s*\.rail-panel,[\s\S]*?transition:\s*none;/)
})
