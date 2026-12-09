import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { UNIFILAR_ZOOM, stepZoom } from '../lib/unifilar.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const diagram = readFileSync(path.join(root, 'components/unifilar-diagram.tsx'), 'utf8')

test('el zoom no encoge la lámina por debajo de su tamaño natural', () => {
  assert.equal(UNIFILAR_ZOOM.min, 1, 'a 100 % la lámina ya se lee y el desplazamiento cubre el ancho')
  assert.equal(stepZoom(1, -1), 1, 'alejar en el mínimo no baja de 1')
  assert.equal(stepZoom(1.25, -1), 1)
})

test('el zoom se detiene en su máximo', () => {
  assert.equal(stepZoom(UNIFILAR_ZOOM.max, 1), UNIFILAR_ZOOM.max)
  assert.equal(stepZoom(UNIFILAR_ZOOM.max - 0.1, 4), UNIFILAR_ZOOM.max)
})

test('el zoom avanza por escalones sin arrastrar el error del punto flotante', () => {
  assert.equal(stepZoom(1, 1), 1.25)
  assert.equal(stepZoom(1.5, 3), 2.25, '1,5 + 3 × 0,25 no puede quedar en 2,2500000000000005')
  assert.equal(stepZoom(2, -2), 1.5)
  assert.equal(stepZoom(1.75, 1), 2)
})

test('un nivel imposible no rompe la lámina', () => {
  assert.equal(stepZoom(Number.NaN, 1), 1.25, 'un NaN parte del mínimo y aplica el escalón')
  assert.equal(stepZoom(2, Number.NaN), 2, 'un delta inválido no mueve el zoom')
})

test('la lámina amplía su caja, no reescala el contenido', () => {
  // El ancho y el alto del SVG se multiplican y el viewBox queda igual: el
  // navegador escala el dibujo, así que las cajas de la escena siguen sirviendo
  // para la capa de interacción sin conversión.
  assert.match(diagram, /width=\{scene\.width \* zoom\}/, 'el ancho crece con el zoom')
  assert.match(diagram, /height=\{scene\.height \* zoom\}/, 'y el alto también')
  assert.match(diagram, /viewBox=\{`0 0 \$\{scene\.width\} \$\{scene\.height\}`\}/, 'el viewBox no cambia')
  assert.match(diagram, /minWidth: scene\.width \* zoom/, 'el contenedor acompaña para poder desplazarse')
})

test('el zoom tiene controles con nombre y anuncio del nivel', () => {
  assert.match(diagram, /aria-label="Alejar el esquema"/, 'el botón de alejar se nombra')
  assert.match(diagram, /aria-label="Acercar el esquema"/, 'el de acercar también')
  assert.match(diagram, /aria-label="Ajustar el esquema al ancho"/, 'y el de volver a 100 %')
  assert.match(diagram, /aria-live="polite"/, 'el nivel se anuncia sin robar el foco')
  assert.match(diagram, /disabled=\{zoom <= UNIFILAR_ZOOM\.min\}/, 'en el mínimo, alejar se deshabilita')
  assert.match(diagram, /disabled=\{zoom >= UNIFILAR_ZOOM\.max\}/, 'en el máximo, acercar se deshabilita')
})

test('el zoom es estado de la lámina y no se guarda', () => {
  assert.match(diagram, /useState\(1\)/, 'el zoom arranca en 100 %')
  assert.doesNotMatch(diagram, /localStorage/, 'la lámina no persiste su zoom')
})
