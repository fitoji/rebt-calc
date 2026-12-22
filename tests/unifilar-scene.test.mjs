import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  UNIFILAR_LAYOUT as L,
  buildUnifilarScene,
  busEndX,
  columnX,
  derivationSlots,
  diagramWidth,
} from '../lib/unifilar.ts'

/**
 * El esquema unifilar se inspecciona seleccionando elementos, así que la
 * geometría deja de vivir en el componente: la escena es la única fuente de las
 * cajas, y el dibujo, el detalle y —más adelante— las marcas de incumplimiento y
 * el export leen lo mismo.
 */

const lga = {
  powerW: 70_000,
  voltageV: 400,
  lengthM: 20,
  cosPhi: 0.9,
  protectionA: 125,
  result: { effectiveSection: 95, protection: 160, cableType: 'RZ1-K 0,6/1 kV', dropPercent: 0.4, ok: true },
}

const derivation = (id, extra = {}) => ({
  id,
  kind: 'dwelling',
  label: `Vivienda ${id}`,
  powerW: 9_200,
  voltageV: 230,
  lengthM: 15,
  cosPhi: 0.9,
  protectionA: 40,
  system: 'single-phase',
  // Un cuadro con un solo diferencial deja el receptor a 48 px; con dos o más,
  // la fila de dispositivos necesita 58. El helper fija el caso simple.
  interior: { circuits: 5, contractedPowerW: 9_200, hasSurge: false, differentials: 1 },
  result: { effectiveSection: 10, protection: 40, cableType: 'ES07Z1-K 450/750 V', dropPercent: 1.1, ok: true },
  ...extra,
})

const scene = (derivations, installationType = 'centralized') =>
  buildUnifilarScene({ lga, derivations, installationType })

/** Las cajas son rectángulos; cada símbolo queda centrado en su conductor. */
const centerX = node => node.box.x + node.box.width / 2
const centerY = node => node.box.y + node.box.height / 2

test('la escena conserva exactamente la geometría que dibuja hoy el componente', () => {
  // Los cuatro escalones de la columna, tal como estaban escritos en
  // components/unifilar-diagram.tsx. Si el refactor los mueve, se ve acá.
  const withOneRcd = derivationSlots({ result: {}, interior: { differentials: 1 } })
  assert.equal(withOneRcd.meterY, L.busY + 40)
  assert.equal(withOneRcd.inY, L.busY + 84)
  assert.equal(withOneRcd.rcdY, L.busY + 124)
  assert.equal(withOneRcd.loadY, withOneRcd.rcdY + 48, 'un diferencial deja el receptor a 48 px')
})

test('la escena mide la lámina como el módulo de geometría', () => {
  const one = scene([derivation('a')])
  assert.equal(one.width, diagramWidth(1))
  assert.equal(one.height, L.height)
  assert.deepEqual(one.bus, { x1: L.lgaX, y1: L.busY, x2: busEndX(1), y2: L.busY })

  const none = scene([])
  assert.equal(none.width, diagramWidth(0))
  assert.equal(none.bus.x2, busEndX(0), 'sin derivaciones el embarrado termina en un muñón')
})

test('cada derivación aporta sus nodos en su columna', () => {
  const { nodes } = scene([derivation('a'), derivation('b')])
  const at = (role, index) => nodes.filter(node => node.role === role && node.index === index)

  const protection = at('protection', 1)[0]
  assert.equal(protection.selectable, true, 'la protección se puede inspeccionar')
  assert.equal(centerX(protection), columnX(1), 'vive en la columna de su derivación')
  assert.equal(centerY(protection), L.busY + 84, 'y en la altura de la protección')
  assert.equal(protection.derivationId, 'b', 'la escena sabe a qué derivación pertenece')

  const load = at('load', 1)[0]
  assert.equal(centerY(load), L.busY + 124 + 48, 'el receptor cuelga del diferencial')
  assert.equal(load.selectable, true)
})

test('el origen y el embarrado son parte de la escena', () => {
  const { nodes } = scene([derivation('a')])
  const origin = nodes.find(node => node.role === 'origin')
  assert.ok(origin, 'la acometida y la LGA son un elemento de la escena')
  assert.equal(origin.selectable, true, 'y se puede inspeccionar')
  assert.equal(centerX(origin), L.lgaX, 'la acometida se centra en su conductor')
  assert.ok(nodes.some(node => node.role === 'bus'), 'el embarrado también se declara')
})

test('un cuadro con varios diferenciales baja el receptor', () => {
  const single = derivationSlots(derivation('a'))
  const several = derivationSlots(derivation('a', { interior: { circuits: 10, contractedPowerW: 9_200, hasSurge: false, differentials: 3 } }))
  assert.equal(single.devices, 1)
  assert.ok(several.devices > 1, 'tres diferenciales declarados se dibujan')
  assert.equal(several.loadY, several.rcdY + 58, 'la fila de dispositivos ocupa 58 px')
})

test('la escena no depende del DOM ni del proyecto guardado', () => {
  const first = scene([derivation('a')])
  const second = scene([derivation('a')])
  assert.deepEqual(first, second, 'la misma entrada da la misma escena')
  assert.equal(typeof first.nodes[0].box.x, 'number', 'las cajas son números, no medidas del navegador')
})

test('sin derivaciones la escena sigue siendo válida', () => {
  const { nodes, width } = scene([])
  assert.ok(width > 0)
  assert.equal(nodes.filter(node => node.role === 'protection').length, 0)
  assert.ok(nodes.some(node => node.role === 'origin'))
})

test('el suministro de único usuario no dibuja contador de centralización', () => {
  const single = scene([derivation('a')], 'single-user')
  assert.equal(single.singleUser, true)
  assert.equal(single.nodes.filter(node => node.role === 'meter' && node.index === 0).length, 0, 'sin medida centralizada no hay contador en la columna')
})

test('la lámina del supuesto sin LGA cubre uno o dos suministros y nombra la caja de protección y medida', () => {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
  const diagram = readFileSync(path.join(root, 'components/unifilar-diagram.tsx'), 'utf8')
  assert.match(diagram, /title="CGP" sub="Sin LGA · uno o dos usuarios"/, 'la etiqueta de la acometida cubre uno y dos suministros')
  assert.match(diagram, /singleUser \? 'caja de protección y medida' : 'LGA'/, 'el nombre accesible de la lámina nombra la caja de protección y medida')
  assert.doesNotMatch(diagram, /medida individual/, 'la lámina ya no llama individual a la medida del supuesto sin LGA')
})
