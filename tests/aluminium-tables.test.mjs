import assert from 'node:assert/strict'
import test from 'node:test'
import { sizeLine } from '../lib/line-sizing.mjs'
import { admissibleCurrent } from '../lib/cable-tables.mjs'
import { guideAdmissibleCurrent } from '../lib/guide-tables.mjs'

/**
 * ITC-BT-19 table A is a copper table, and the instructions that publish their
 * own tables (ITC-BT-14 for the LGA, ITC-BT-15 for the derivation) tabulate
 * copper unless they print an aluminium column. An aluminium conductor sized
 * with a copper current is overestimated, which is unsafe: the line would be
 * protected above what the cable admits.
 */

const LGA = {
  role: 'lga',
  system: 'three-phase',
  powerW: 70_000,
  voltageV: 400,
  cosPhi: 0.9,
  lengthM: 20,
  maxDropPercent: 0.5,
  gamma: 35,
  variant: { method: 'B1', loadedConductors: 3, insulation: 'XLPE' },
  installation: 'air',
}

/** @param {Array<{ section: number }>} candidates */
const bySection = candidates => new Map(candidates.map(candidate => [candidate.section, candidate]))

test('un LGA de aluminio se dimensiona con la tabla de aluminio, no con la de cobre', () => {
  const copper = bySection(sizeLine({ ...LGA, material: 'copper', sectionOverride: 25 }).candidates).get(25)
  const aluminium = bySection(sizeLine({ ...LGA, material: 'aluminium', sectionOverride: 25 }).candidates).get(25)

  assert.ok(copper && aluminium, 'las dos secciones están en las tablas')
  assert.equal(
    aluminium.tableCurrent,
    guideAdmissibleCurrent({
      role: 'lga',
      system: 'three-phase',
      insulation: 'XLPE',
      installation: 'air',
      method: 'B1',
      material: 'aluminium',
      section: 25,
    }),
    'la intensidad admisible del aluminio sale de su propia columna',
  )
  assert.ok(
    aluminium.tableCurrent < copper.tableCurrent,
    `el aluminio de 25 mm² no puede admitir lo mismo que el cobre (${aluminium.tableCurrent} A frente a ${copper.tableCurrent} A)`,
  )
})

test('el cobre conserva exactamente las tablas que ya usaba', () => {
  const guide = bySection(sizeLine({ ...LGA, material: 'copper', sectionOverride: 25 }).candidates).get(25)
  assert.equal(
    guide.tableCurrent,
    guideAdmissibleCurrent({
      role: 'lga',
      system: 'three-phase',
      insulation: 'XLPE',
      installation: 'air',
      method: 'B1',
      material: 'copper',
      section: 25,
    }),
    'un LGA de cobre en método B1 sigue leyendo la tabla de la ITC-BT-14',
  )

  const variant = { method: 'C', loadedConductors: 3, insulation: 'XLPE' }
  const fallback = bySection(
    sizeLine({ ...LGA, material: 'copper', variant, sectionOverride: 25 }).candidates,
  ).get(25)
  assert.equal(
    fallback.tableCurrent,
    admissibleCurrent(25, variant),
    'fuera de los métodos tabulados, el cobre sigue cayendo a la ITC-BT-19 tabla A',
  )
})

test('una derivación individual de aluminio no se dimensiona con la tabla de cobre', () => {
  const result = sizeLine({
    ...LGA,
    role: 'di',
    system: 'single-phase',
    voltageV: 230,
    powerW: 5_750,
    maxDropPercent: 1,
    lengthM: 15,
    variant: { method: 'B1', loadedConductors: 2, insulation: 'PVC' },
    material: 'aluminium',
  })

  assert.equal(result.candidates.length, 0, 'la ITC-BT-15 no publica columna de aluminio para la DI')
  assert.equal(result.effectiveSection, null, 'sin tabla aplicable no se entrega sección')
  const notCovered = result.issues.find(item => item.code === 'METHOD-NOT-COVERED')
  assert.ok(notCovered, 'se declara el caso no cubierto en vez de inventar una sección')
  assert.match(notCovered.message, /aluminio/, 'el motivo nombra el material')
  assert.match(notCovered.message, /no (está tabulad|publica|cubre)/i, 'el motivo dice que falta la tabla')
})

test('una derivación individual de cobre sigue resolviéndose igual', () => {
  const result = sizeLine({
    ...LGA,
    role: 'di',
    system: 'single-phase',
    voltageV: 230,
    powerW: 5_750,
    maxDropPercent: 1,
    lengthM: 15,
    variant: { method: 'B1', loadedConductors: 2, insulation: 'PVC' },
    material: 'copper',
  })

  assert.ok(result.candidates.length > 0, 'el cobre mantiene sus tablas')
  assert.ok(result.effectiveSection != null, 'y su sección')
})
