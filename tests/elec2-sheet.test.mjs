import assert from 'node:assert/strict'
import test from 'node:test'

import { ELEC2_CIRCUIT_X, ELEC2_TRUNK_X, branchXs, buildElec2Sheet } from '../lib/elec2-sheet.mjs'

/** Un documento ELEC-3 mínimo: la DI y los circuitos, con lo que el ELEC-2 imprime. */
function documentFor(overrides = {}) {
  return {
    obra: 'Carrer Major 1',
    data: '01/01/2026',
    totalKw: 5.75,
    lga: null,
    files: [
      { nom: 'Derivación individual', potencia: 5.75, seccio: 10, proteccio: 10, intensitat: 25, conductor: 'RZ1-K' },
      { nom: 'C1 · Iluminación', potencia: 1.15, seccio: 1.5, proteccio: 1.5, intensitat: 10 },
      { nom: 'C2 · Tomas de uso general', potencia: 3.45, seccio: 2.5, proteccio: 2.5, intensitat: 16 },
    ],
    administrative: {
      igaA: 40,
      diferenciales: [{ circuito: 'C1, C2', inA: null, sensibilidadMa: 30 }],
    },
    elec2: { icpA: 25, surge: { present: true, label: null } },
    ...overrides,
  }
}

test('las doce columnas del impreso se llenan con las doce filas de circuito, en orden', () => {
  const sheet = buildElec2Sheet(documentFor())

  assert.equal(sheet.circuits.length, 12, 'la plantilla tiene doce columnas')
  assert.deepEqual(sheet.circuits.map(circuit => circuit.x), ELEC2_CIRCUIT_X)
  assert.equal(sheet.circuits[0].code, 'C1')
  assert.equal(sheet.circuits[0].name, 'Iluminación')
  assert.equal(sheet.circuits[1].name, 'Tomas de uso general')
  assert.equal(sheet.circuits[2].code, null, 'sin fila no se inventa un circuito')
  assert.equal(sheet.circuits[0].piaA, 10, 'el PIA es la intensidad de la fila')
})

test('la sección se escribe como los ELEC-2 rellenos: dos conductores por su sección más la tierra', () => {
  const sheet = buildElec2Sheet(documentFor())

  assert.equal(sheet.circuits[0].seccion, '2x1,5+1,5T')
  assert.equal(sheet.circuits[1].seccion, '2x2,5+2,5T')
  assert.equal(sheet.circuits[2].seccion, null, 'sin sección la celda queda pendiente')
})

test('el tramo se parte en código y receptor: el impreso escribe el receptor solo', () => {
  const sheet = buildElec2Sheet(documentFor())

  assert.equal(sheet.circuits[0].code, 'C1')
  assert.equal(sheet.circuits[0].name, 'Iluminación')
  assert.equal(sheet.circuits[1].name, 'Tomas de uso general')
})

test('la derivación individual y el aparamenta salen del mismo documento', () => {
  const sheet = buildElec2Sheet(documentFor())

  assert.deepEqual(sheet.di, { potenciaKw: 5.75, seccion: 10, intensidadA: 25, cable: 'RZ1-K', seccionTexto: '2x10+10T mm2' })
  assert.equal(sheet.igaA, 40)
  assert.equal(sheet.icpA, 25)
})

test('una rama por diferencial: el tronco cuando hay uno, los dos tiros de la plantilla cuando hay dos', () => {
  assert.deepEqual(branchXs(0), [])
  assert.deepEqual(branchXs(1), [ELEC2_TRUNK_X])
  assert.deepEqual(branchXs(2), [517, 1150])
  const three = branchXs(3)
  assert.equal(three.length, 3)
  assert.ok(three[0] < three[1] && three[1] < three[2], 'se reparten en orden')
})

test('el protector se dibuja aunque el tipo siga sin declarar, y el rótulo lo dice', () => {
  const sheet = buildElec2Sheet(documentFor())

  assert.equal(sheet.surge.present, true)
  assert.equal(sheet.surge.label, null, 'sin tipo el símbolo no inventa un rótulo')

  const typed = buildElec2Sheet(documentFor({ elec2: { icpA: 25, surge: { present: true, label: 'Tipo 2' } } }))
  assert.equal(typed.surge.label, 'Tipo 2')
})

test('sin documento no hay hoja: el diálogo muestra el modelo en blanco', () => {
  assert.equal(buildElec2Sheet(null), null)
  assert.equal(buildElec2Sheet({ files: [] }), null)
})
