import assert from 'node:assert/strict'
import test from 'node:test'

import { POINT_CIRCUITS } from '../lib/housing-points.ts'
import {
  housingCircuitReportRows,
  housingPointReportRows,
  housingRoomReportRows,
} from '../lib/load-report-rows.ts'

const dwelling = ({ label = 'Vivienda 1', powerW = 5750, interior = {} } = {}) => ({
  label,
  powerW,
  interior: { contractedPowerW: powerW, circuits: 6, hasSurge: false, ...interior },
})

test('las filas de circuitos imprimen las seis columnas del informe', () => {
  const rows = housingCircuitReportRows([dwelling()], 0)
  assert.ok(rows.length > 0, 'una fila por circuito de la vivienda')
  for (const row of rows) assert.equal(row.length, 6, 'Vivienda · Circuito · PIA · Sección · Longitud · Caída')
  const c1 = rows.find(row => row[1].startsWith('C1 · '))
  assert.ok(c1, 'el circuito C1 está en la tabla')
  assert.equal(c1[0], 'Vivienda 1')
  assert.match(c1[2], /^(\d+ A|—)$/, 'el PIA sale con su unidad o guion')
  assert.match(c1[3], /^([\d.,]+ mm²|—)$/, 'la sección efectiva lleva mm² o guion')
  assert.equal(c1[4], '0,0 m', 'sin longitud declarada es 0,0 m')
  assert.match(c1[5], /^(—|[\d.,]+ %)$/, 'la caída lleva % o guion')
})

test('la longitud declarada de un circuito llega a la fila con un decimal', () => {
  const rows = housingCircuitReportRows([dwelling({ interior: { lengths: { C1: 12.5 } } })], 0)
  const c1 = rows.find(row => row[1].startsWith('C1 · '))
  assert.equal(c1[4], '12,5 m')
})

test('la sección forzada para un circuito reemplaza la calculada en el informe', () => {
  const rows = housingCircuitReportRows([dwelling({ interior: { sectionOverride: { C1: 100 } } })], 0)
  const c1 = rows.find(row => row[1].startsWith('C1 · '))
  assert.equal(c1[3], '100 mm²')
})

test('el escenario de recarga sólo agrega C13 a la vivienda elevada', () => {
  const basicWithParking = housingCircuitReportRows([dwelling({ powerW: 5750, interior: { contractedPowerW: 5750 } })], 1)
  const basicNoParking = housingCircuitReportRows([dwelling({ powerW: 5750 })], 0)
  assert.equal(basicWithParking.some(row => row[1].startsWith('C13 · ')), false, 'la básica no amplía circuitos por VE')
  assert.equal(basicNoParking.some(row => row[1].startsWith('C13 · ')), false)
  const elevated = housingCircuitReportRows([dwelling({ powerW: 9200 })], 1)
  assert.equal(elevated.some(row => row[1].startsWith('C13 · ')), true, 'con plazas, la elevada declara C13')
})

test('las estancias se imprimen con su etiqueta y sus medidas a un decimal', () => {
  const rows = housingRoomReportRows([
    dwelling({
      interior: {
        rooms: [
          { type: 'salon', area: 20, length: 6 },
          { type: 'salon', area: 10.5, length: 4 },
          { type: 'cocina', area: 8, length: 3.25 },
        ],
      },
    }),
  ])
  assert.deepEqual(rows, [
    ['Vivienda 1', 'Salón 1', '20,0 m²', '6,0 m'],
    ['Vivienda 1', 'Salón 2', '10,5 m²', '4,0 m'],
    ['Vivienda 1', 'Cocina', '8,0 m²', '3,3 m'],
  ])
})

test('los puntos por vivienda suman sus circuitos y el total cierra', () => {
  const rows = housingPointReportRows([dwelling({
    interior: {
      rooms: [
        { type: 'salon', area: 20, length: 6 },
        { type: 'cocina', area: 8, length: 3 },
      ],
    },
  })], 0)
  assert.equal(rows.length, 1, 'una fila por vivienda')
  const [label, ...values] = rows[0]
  assert.equal(label, 'Vivienda 1')
  assert.equal(values.length, POINT_CIRCUITS.length + 1, 'un valor por circuito y el total')
  const numbers = values.map(Number)
  assert.ok(numbers.every(Number.isFinite), 'todas las celdas son números')
  assert.equal(numbers.at(-1), numbers.slice(0, -1).reduce((sum, value) => sum + value, 0), 'el total es la suma de los circuitos')
})

test('la recarga suma C13 a los puntos cuando hay plazas y garaje', () => {
  const interior = { rooms: [{ type: 'garaje', area: 20, length: 5 }] }
  const without = housingPointReportRows([dwelling({ interior })], 0)[0]
  const withParking = housingPointReportRows([dwelling({ interior })], 1)[0]
  const index = 1 + POINT_CIRCUITS.indexOf('C13')
  assert.equal(without[index], '0', 'sin plazas no hay puntos de recarga')
  assert.notEqual(withParking[index], '0', 'con plazas el C13 tiene los puntos fijos de la regla')
})
