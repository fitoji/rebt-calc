import assert from 'node:assert/strict'
import test from 'node:test'

import { DEFAULT_CALCULATION_SETTINGS } from '../lib/calculation-settings.ts'
import { DEFAULT_METER_CENTER } from '../lib/meter-center.ts'
import { readFileSync } from 'node:fs'

import { buildLoadReportPdf } from '../lib/load-report-pdf.ts'
import { SINGLE_USER_SOURCE } from '../lib/normative-tables.ts'

const lineState = {
  powerW: 11500,
  peSection: 16,
  controlSection: 1.5,
  tubeDiameter: 40,
  method: 'B1',
  insulation: 'PVC',
}

const lineResult = {
  sectionByDrop: 16,
  ratedCurrent: 20,
  groupingFactor: 1,
  circuits: 1,
  minimumSection: 1.5,
  minimumTube: 20,
  cableType: 'RZ1-K 0,6/1 kV',
  neutralSection: null,
  protectiveSection: null,
  momentKwM: 0.23,
  gamma: 48,
  housingIga: null,
  maxAdmissiblePowerW: null,
  candidates: [],
  protection: 25,
  suggestedProtection: null,
  autoSection: 16,
  sectionOverride: null,
  overrideCompliance: null,
  overrideInvalidReason: null,
  effectiveSection: 16,
  finalSection: 16,
  documentable: {},
  maxDropPercent: 0.5,
  tableCurrent: 60,
  correctedCurrent: 60,
  dropPercent: 1.25,
  dropPercentIn: null,
  dropVoltLimit: 2,
  ok: true,
  problems: [],
  issues: [],
}

const inputs = {
  projectInfo: {
    companyName: 'Instalaciones Ejemplo S.L.',
    companyAddress: 'Calle Mayor 1',
    phone: '600 000 000',
    email: 'hola@ejemplo.test',
    workAddress: 'Obra 2',
    logo: '',
  },
  result: {
    p1: 11500,
    p2: 1000,
    p3: 0,
    p4: 0,
    p5: 3680,
    total: 16180,
    homes: 2,
    average: 5750,
    cs: 1,
    plazas: 1,
    motorIncrement: 0,
    lightingPower: 0,
  },
  powerUnit: 'W',
  settings: DEFAULT_CALCULATION_SETTINGS,
  elevators: [{ name: 'Ascensor 1', ita: 'ITA-1', power: 1000, unit: 'W' }],
  motors: [],
  otherLoads: [],
  lighting: [],
  locals: [],
  garages: [],
  parking: 0,
  meterCenter: DEFAULT_METER_CENTER,
  effectiveMeterCenter: { ...DEFAULT_METER_CENTER, meters: 4 },
  suggestedMeters: 4,
  meterEvaluation: { mainSwitch: { required: true, outOfRange: false } },
  installationType: 'centralized',
  lga: lineState,
  lgaResult: lineResult,
  lgaNeutral: 16,
  lgaProtective: 16,
  diReportState: lineState,
  diReportResult: lineResult,
  diReportLabel: null,
  loadExplanation: { steps: [] },
  meterExplanation: { steps: [] },
  lgaExplanation: { steps: [] },
  diExplanation: { steps: [] },
  calculatedDerivations: [],
  interiorDwellings: [],
  circuitSupplies: [],
  interiorConductor: 'H07V-K',
  documentKind: 'MEMORIA TÉCNICA',
}

test('el PDF devuelve un jsPDF con páginas y el título de la memoria', () => {
  const doc = buildLoadReportPdf(inputs)

  assert.equal(typeof doc.save, 'function', 'devuelve un documento jsPDF guardable')
  assert.equal(typeof doc.output, 'function', 'expone la salida de jsPDF')
  assert.ok(doc.getNumberOfPages() > 1, 'arma las páginas del resumen y de detalle')
  const output = Buffer.from(doc.output('arraybuffer')).toString('latin1')
  assert.ok(output.includes('Informe de previsión de cargas'), 'imprime el título')
  assert.ok(output.includes('MEMORIA TÉCNICA · PREVISIÓN DE CARGAS'), 'imprime el titular derivado')
  assert.ok(output.includes('1. Resumen de resultados'), 'incluye el resumen de resultados')
  assert.ok(output.includes('POTENCIA TOTAL PREVISTA'), 'incluye el total destacado')
})

test('el PDF imprime el nombre de la derivación explicada cuando existe', () => {
  const doc = buildLoadReportPdf({ ...inputs, diReportLabel: 'Vivienda 1' })
  const output = Buffer.from(doc.output('arraybuffer')).toString('latin1')

  assert.ok(output.includes('8. Derivación Individual · Vivienda 1 · ITC-BT-15'), 'la página 8 nombra la derivación')
})

test('S5: el logo del membrete se imprime con el formato derivado de su data URL', () => {
  const pngLogo = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
  const doc = buildLoadReportPdf({ ...inputs, projectInfo: { ...inputs.projectInfo, logo: pngLogo } })
  const output = Buffer.from(doc.output('arraybuffer')).toString('latin1')

  assert.ok(output.includes('/Subtype /Image'), 'el logo se agrega como imagen del PDF')

  const source = readFileSync(new URL('../lib/load-report-pdf.ts', import.meta.url), 'utf8')
  assert.match(source, /logoDataUrlFormat\(projectInfo\.logo\) \?\? 'PNG'/, 'el formato sale del data URL, con PNG como reserva')
  assert.doesNotMatch(source, /addImage\(projectInfo\.logo, 'PNG'/, 'ya no se fuerza PNG para cualquier logo')
})

test('el PDF cita la fuente del supuesto sin LGA solo cuando el escenario es single-user', () => {
  const single = buildLoadReportPdf({ ...inputs, installationType: 'single-user' })
  const singleOutput = Buffer.from(single.output('arraybuffer')).toString('latin1')
  for (const ref of ['ITC-BT-12 §2.1', 'ITC-BT-13 §2', 'ITC-BT-15 §3']) {
    assert.ok(SINGLE_USER_SOURCE.didactic.includes(ref), `la cita nombra ${ref}`)
    assert.ok(singleOutput.includes(ref), `el PDF imprime ${ref}`)
  }

  for (const installationType of ['centralized', 'partial']) {
    const doc = buildLoadReportPdf({ ...inputs, installationType })
    const output = Buffer.from(doc.output('arraybuffer')).toString('latin1')
    assert.ok(!output.includes('ITC-BT-12 §2.1'), `el PDF ${installationType} no imprime la cita`)
  }

  const source = readFileSync(new URL('../lib/load-report-pdf.ts', import.meta.url), 'utf8')
  assert.match(source, /import \{[^}]*SINGLE_USER_SOURCE[^}]*\} from '\.\/normative-tables\.ts'/, 'el constructor del PDF lee la cita de SINGLE_USER_SOURCE')
})
