import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { readAppCss } from './css-source.mjs'

import { COPPER_CONDUCTIVITY } from '../lib/normative-tables.ts'
import { lineInputFromState } from '../lib/line-state.ts'
import { sizeLine } from '../lib/line-sizing.ts'
import { explainLineCalculation } from '../lib/calculation-explanations.ts'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

const diState = overrides => ({
  powerW: 9200,
  voltageV: 230,
  cosPhi: 1,
  lengthM: 20,
  maxDropPercent: 3,
  method: 'B1',
  insulation: 'PVC',
  circuits: 1,
  protectionA: 0,
  neutralSection: 16,
  peSection: 16,
  controlSection: 1.5,
  tubeDiameter: 40,
  installation: 'air',
  layout: 'embedded',
  layers: 1,
  tubes: 1,
  ...overrides,
})

const lgaState = overrides => ({
  powerW: 75000,
  voltageV: 400,
  cosPhi: 1,
  lengthM: 25,
  maxDropPercent: 0.5,
  method: 'B1',
  insulation: 'XLPE',
  circuits: 1,
  protectionA: 0,
  neutralSection: 35,
  peSection: 35,
  controlSection: 1.5,
  tubeDiameter: 140,
  installation: 'air',
  layout: 'embedded',
  layers: 1,
  tubes: 1,
  ...overrides,
})

test('the anexo 2 conductivity table keeps the three reference temperatures', () => {
  assert.deepEqual(COPPER_CONDUCTIVITY, { 20: 56, 70: 48, 90: 44 })
})

test('PVC sizes with 48 and XLPE with 44, the maximum service temperature of each', () => {
  assert.equal(lineInputFromState(diState({ insulation: 'PVC' }), 'single-phase', 'di').gamma, 48)
  assert.equal(lineInputFromState(diState({ insulation: 'XLPE' }), 'single-phase', 'di').gamma, 44)
})

test('the LGA always sizes at 90 °C because ITC-BT-14 only admits XLPE', () => {
  assert.equal(lineInputFromState(lgaState(), 'three-phase', 'lga').gamma, 44)
  assert.equal(lineInputFromState(lgaState({ insulation: 'PVC' }), 'three-phase', 'lga').gamma, 44)
})

test('a gamma stored by an older snapshot cannot reach the engine', () => {
  const clean = sizeLine(lineInputFromState(diState(), 'single-phase', 'di'))
  const stale = sizeLine(lineInputFromState(diState({ gamma: 56 }), 'single-phase', 'di'))
  const warm = sizeLine({ ...lineInputFromState(diState(), 'single-phase', 'di'), gamma: 48 })

  assert.equal(stale.sectionByDrop, clean.sectionByDrop, 'the stored 56 is ignored')
  assert.equal(clean.sectionByDrop, warm.sectionByDrop, '48 is the value actually applied')
})

test('the DI adopts the conductivity the project chooses', () => {
  assert.equal(lineInputFromState(diState({ gammaOverride: 56 }), 'single-phase', 'di').gamma, 56)
  assert.equal(lineInputFromState(diState({ gammaOverride: 44 }), 'single-phase', 'di').gamma, 44)
})

test('without a choice of its own the DI keeps the value the insulation recommends', () => {
  assert.equal(lineInputFromState(diState({ gammaOverride: 0 }), 'single-phase', 'di').gamma, 48)
  assert.equal(lineInputFromState(diState({ insulation: 'XLPE', gammaOverride: 0 }), 'single-phase', 'di').gamma, 44)
})

test('a value outside the anexo 2 table falls back to the recommended one', () => {
  assert.equal(lineInputFromState(diState({ gammaOverride: 52 }), 'single-phase', 'di').gamma, 48)
})

test('the LGA ignores the choice because ITC-BT-14 only admits XLPE', () => {
  assert.equal(lineInputFromState(lgaState({ gammaOverride: 56 }), 'three-phase', 'lga').gamma, 44)
})

test('the chosen conductivity sizes the line', () => {
  const base = { maxDropPercent: 1, lengthM: 35 }
  const chosen = sizeLine(lineInputFromState(diState({ ...base, gammaOverride: 56 }), 'single-phase', 'di'))
  const recommended = sizeLine(lineInputFromState(diState(base), 'single-phase', 'di'))

  assert.equal(chosen.gamma, 56, 'the sizing echoes the chosen value')
  assert.ok(chosen.sectionByDrop < recommended.sectionByDrop, '56 asks for a smaller section than 48')
})

test('the didactic step warns when the conductivity is not the one the insulation fixes', () => {
  const state = diState({ gammaOverride: 56 })
  const explanation = explainLineCalculation(state, sizeLine(lineInputFromState(state, 'single-phase', 'di')), { system: 'single-phase', line: 'di' })
  const inputs = explanation.steps.find(step => step.id === 'inputs')
  const rows = Object.fromEntries(inputs.rows.map(row => [row.label, row.value]))

  assert.equal(rows['Conductividad (γ)'], '56,00 m/(Ω·mm²)')
  assert.match(inputs.note, /elegida a mano/, 'the note owns the value as a project decision')
})

test('the didactic step cites the anexo and the temperature of each insulation', () => {
  const state = diState()
  const explanation = explainLineCalculation(state, sizeLine(lineInputFromState(state, 'single-phase', 'di')), { system: 'single-phase', line: 'di' })
  const inputs = explanation.steps.find(step => step.id === 'inputs')
  const rows = Object.fromEntries(inputs.rows.map(row => [row.label, row.value]))

  assert.equal(rows['Conductividad (γ)'], '48,00 m/(Ω·mm²)', 'the applied value, not the stored one')
  assert.match(inputs.note, /anexo 2/i, 'the anexo that fixes the value is named')
  assert.match(inputs.note, /ITC-BT-07/, 'the instruction that fixes the maximum temperature is named')
  assert.match(inputs.note, /70 °C/, 'PVC maximum service temperature')
  assert.match(inputs.note, /90 °C/, 'XLPE maximum service temperature')
  assert.match(inputs.note, /56/, 'the 20 °C value is named as the one the guide rules out')
  assert.doesNotMatch(inputs.note, /≈ 52/, 'the superseded 40 °C reference is gone')
})

test('the DI offers the conductivity as a select and the LGA keeps the guide value', () => {
  const panels = readFileSync(path.join(root, 'components/line-panels.tsx'), 'utf8')
  const fields = readFileSync(path.join(root, 'components/line-fields.tsx'), 'utf8')

  assert.match(panels, /<ConductivityField idPrefix="di" state=\{state\} role="di" onChange=\{onChange\} \/>/, 'the DI wires the change handler')
  assert.match(panels, /<ConductivityField idPrefix="lga" state=\{state\} role="lga" \/>/, 'the LGA stays informative')
  assert.match(fields, /<LineConductivitySelect/, 'the DI uses the shared select')
  assert.match(fields, /recommendedGammaFor\(/, 'the panel knows the recommended value')
})

test('the conductivity select lists the three anexo 2 values and marks the recommended one', () => {
  const select = readFileSync(path.join(root, 'components/line-conductivity-select.tsx'), 'utf8')

  assert.match(select, /20 °C/, 'the 20 °C value is offered')
  assert.match(select, /70 °C/, 'the 70 °C value is offered')
  assert.match(select, /90 °C/, 'the 90 °C value is offered')
  assert.match(select, /<SelectOptions items=\{items\} recommendedValue="auto" \/>/, 'the options come from the shared select')
  assert.match(readFileSync(path.join(root, 'components/select-options.tsx'), 'utf8'), /Recomendada/, 'the recommended option keeps its mark')
})

test('the symbols keep their case inside the uppercased labels', () => {
  const fields = readFileSync(path.join(root, 'components/line-fields.tsx'), 'utf8')
  const panels = readFileSync(path.join(root, 'components/line-panels.tsx'), 'utf8')
  const css = readAppCss()

  assert.match(css, /\.label-symbol \{\s*text-transform: none;/, 'the symbol is exempt from the uppercase label')
  assert.match(fields, /Conductividad \(<span className="label-symbol">γ<\/span>\)/, 'gamma stays lowercase, not Γ')
  assert.equal([...panels.matchAll(/<span className="label-symbol">φ<\/span>/g)].length, 2, 'both cos φ labels')
})

test('the anexo 2 PDF is tracked next to the other guides', () => {
  const pdfPath = path.join(root, 'data/documentacion/guia_bt_anexo_2_sep03R1.pdf')

  assert.equal(readFileSync(pdfPath).subarray(0, 5).toString('latin1'), '%PDF-', 'the source document is a real PDF')

  const tables = readFileSync(path.join(root, 'lib/normative-tables.ts'), 'utf8')
  assert.match(tables, /guia_bt_anexo_2_sep03R1\.pdf/, 'the data file names the PDF it was transcribed from')
})

test('the help page explains the worst-case rule with its sources', () => {
  const help = readFileSync(path.join(root, 'components/help-doc.tsx'), 'utf8')

  assert.match(help, /anexo 2/i, 'the help cites the anexo')
  assert.match(help, /ITC-BT-07/, 'the help cites the maximum service temperature')
  assert.match(help, /48/, 'the PVC value is stated')
  assert.match(help, /44/, 'the XLPE value is stated')
  assert.doesNotMatch(help, /≈ 52 m\/\(Ω·mm²\)/, 'the superseded 40 °C reference is gone')
})
