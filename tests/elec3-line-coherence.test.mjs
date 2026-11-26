import assert from 'node:assert/strict'
import test from 'node:test'

import { sizeLine } from '../lib/line-sizing.mjs'
import { buildDocument, buildDwellingDocument } from '../lib/elec3.mjs'
import { dwellingDocumentInput } from '../lib/elec3-dwelling.mjs'
import { housingCircuitSizing, housingCircuitsFor } from '../lib/housing-circuits.mjs'

const close = (actual, expected, label) =>
  assert.ok(actual != null && expected != null && Math.abs(actual - expected) < 0.001,
    `${label}: expected ${expected}, got ${actual}`)

const lgaInput = overrides => ({
  role: 'lga',
  system: 'three-phase',
  powerW: 75000,
  voltageV: 400,
  cosPhi: 1,
  lengthM: 25,
  maxDropPercent: 0.5,
  gamma: 44,
  variant: { method: 'B1', loadedConductors: 3, insulation: 'PVC' },
  ...overrides,
})

const diInput = overrides => ({
  role: 'di',
  system: 'single-phase',
  powerW: 9200,
  voltageV: 230,
  cosPhi: 1,
  lengthM: 20,
  maxDropPercent: 3,
  gamma: 48.5,
  variant: { method: 'B1', loadedConductors: 2, insulation: 'PVC' },
  ...overrides,
})

test('the ELEC-3 prints the section, protection and drop of the same cable', () => {
  const input = lgaInput({ sectionOverride: 50 })
  const result = sizeLine(input)
  const document = buildDocument({ lines: { lga: { inputs: input, result } } })

  assert.equal(result.effectiveSection, 70, 'the failed 50 mm2 is replaced by the automatic section')
  assert.equal(document.lga.seccio, 70)
  assert.equal(document.lga.proteccio, result.documentable.protection)
  close(document.lga.caiguda, result.documentable.dropPercent, 'documented drop')
  assert.notEqual(document.lga.caiguda, result.dropPercent, 'the drop of the discarded cable is not printed')
})

test('a manual section that cannot carry the fixed breaker is not documentable', () => {
  const input = diInput({ protectionA: 63, sectionOverride: 10 })
  const result = sizeLine(input)
  const document = buildDocument({ lines: { di: { inputs: input, result } } })
  const automatic = result.candidates.find(candidate => candidate.section === 16)

  assert.equal(result.ok, false)
  assert.equal(result.overrideInvalidReason, 'protection', 'Iz 50 A is below In 63 A even though it covers Ib 40 A')
  assert.equal(result.effectiveSection, 16)
  assert.equal(result.documentable.protection, 63)
  close(document.files[0].seccio, 16, 'documented section')
  close(document.files[0].caigudaParcial, automatic.dropPercent, 'documented drop of 16 mm2')
})

test('the dwelling total drop adds the documented DI drop, not the discarded one', () => {
  const result = sizeLine(diInput({ sectionOverride: 6 }))
  const document = buildDwellingDocument(dwellingDocumentInput({
    derivation: { powerW: 9200, lengthM: 20, result },
    lga: { powerW: 10000, result: { dropPercent: 0.461 } },
    circuits: [],
  }))

  assert.equal(result.effectiveSection, 10)
  assert.equal(document.files[0].seccio, 10)
  close(document.files[0].caigudaParcial, result.documentable.dropPercent, 'DI partial drop')
  close(document.files[0].caigudaTotal, result.documentable.dropPercent + 0.461, 'DI total drop')
})

test('a line with no valid section stays pending in the document', () => {
  const input = diInput({ powerW: 5_000_000, maxDropPercent: 0.1, sectionOverride: 240 })
  const result = sizeLine(input)
  const document = buildDocument({ lines: { di: { inputs: input, result } } })

  assert.equal(result.effectiveSection, null)
  assert.equal(result.documentable.effectiveSection, null)
  assert.equal(document.files[0].seccio, null, 'the invalid manual 240 mm2 is not printed')
})

test('housing circuits print the drop of the effective section', () => {
  const circuit = housingCircuitsFor(9200).find(entry => entry.id === 'C1')
  const sizing = housingCircuitSizing(circuit, 60, circuit.section)
  const document = buildDwellingDocument(dwellingDocumentInput({
    derivation: { powerW: 9200, lengthM: 20, result: sizeLine(diInput()) },
    circuits: [{ ...circuit, lengthM: 60, sectionOverride: circuit.section }],
    interior: { lengths: { C1: 60 }, circuitPowerOverride: {}, sectionOverride: { C1: circuit.section } },
  }))
  const row = document.files.find(entry => entry.id === 'C1')

  assert.equal(sizing.invalidReason, 'drop')
  assert.equal(sizing.effectiveSection, 4)
  close(sizing.documentable.dropPercent, sizing.dropPercent * 1.5 / 4, 'drop recalculated on 4 mm2')
  assert.equal(row.seccio, 4)
  close(row.caigudaParcial, sizing.documentable.dropPercent, 'documented circuit drop')
})
