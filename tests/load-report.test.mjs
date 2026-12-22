import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'

import { DEFAULT_CALCULATION_SETTINGS } from '../lib/calculation-settings.ts'
import { DEFAULT_METER_CENTER } from '../lib/meter-center.ts'
import { buildMarkdownReport, buildPlainTextReport } from '../lib/export-formats.ts'
import { buildLoadReport } from '../lib/load-report.ts'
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
  housing: [{ level: 'Básica', power: 5750, homes: 2, area: 90 }],
  elevators: [{ name: 'Ascensor 1', ita: 'ITA-1', power: 1000, unit: 'W' }],
  motors: [],
  otherLoads: [],
  lighting: [],
  locals: [],
  garages: [],
  parking: 1,
  irveOption: 2,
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
  diReportLabel: 'Vivienda 1',
  interiorDwellings: [],
  circuitSupplies: [],
}

test('el informe lleva título, subtítulo y fecha de emisión', () => {
  const report = buildLoadReport(inputs)

  assert.equal(report.title, 'Informe de previsión de cargas')
  assert.equal(report.subtitle, 'ITC-BT-10 · REBT')
  assert.ok(report.generatedAt instanceof Date, 'generatedAt is a Date')
  assert.equal(report.powerUnit, 'W')
})

test('los datos del proyecto y los totales P1–P5 salen de las entradas', () => {
  const report = buildLoadReport(inputs)

  assert.deepEqual(report.project, [
    { label: 'Empresa', value: 'Instalaciones Ejemplo S.L.' },
    { label: 'Dirección de empresa', value: 'Calle Mayor 1' },
    { label: 'Teléfono', value: '600 000 000' },
    { label: 'Correo electrónico', value: 'hola@ejemplo.test' },
    { label: 'Dirección de obra', value: 'Obra 2' },
  ])
  assert.deepEqual(report.totals, [
    { code: 'P1', label: 'Viviendas', value: 11500 },
    { code: 'P2', label: 'Servicios generales', value: 1000 },
    { code: 'P3', label: 'Locales, oficinas e industrias', value: 0 },
    { code: 'P4', label: 'Garajes', value: 0 },
    { code: 'P5', label: 'IRVE', value: 3680 },
    { code: 'TOTAL', label: 'Potencia total prevista', value: 16180 },
  ])
})

test('el informe conserva las trece secciones y sus columnas', () => {
  const report = buildLoadReport(inputs)

  assert.deepEqual(report.sections.map(section => section.title), [
    '1. Viviendas',
    '2. Servicios generales',
    '3. Locales y oficinas',
    '4. Garajes',
    '5. IRVE',
    '6. Centralización de contadores (ITC-BT-16)',
  ])
  assert.deepEqual(report.lines.map(section => section.title), [
    '7. LGA · ITC-BT-14',
    '8. DI · ITC-BT-15',
    '9. Instalaciones interiores · ITC-BT-25',
    '10. Cuadros interiores de locales y servicios generales · ITC-BT-19',
    '11. Circuitos de vivienda · ITC-BT-25',
    '12. Estancias de vivienda · ITC-BT-25 §4',
    '13. Puntos por vivienda · mínimos y declarados · ITC-BT-25 §4',
  ])
})

test('las filas de viviendas, servicios generales e IRVE imprimen los valores calculados', () => {
  const report = buildLoadReport(inputs)

  assert.deepEqual(report.sections[0].rows, [['Vivienda 1', 'Básica', '5750', '90', 2, '11.500']])
  const services = report.sections[1].rows
  assert.deepEqual(services[0], ['Ascensor 1', 'ITA-1', '1000 W'])
  assert.deepEqual(services.at(-1), ['Subtotal alumbrado', '—', '0 W'])
  const irve = report.sections[4].rows
  assert.deepEqual(irve, [
    ['Plazas de aparcamiento', '1'],
    ['Opción de cálculo', 'Todas las plazas · con SPL'],
    ['Plazas consideradas', '1'],
    ['Factor de simultaneidad', '0,3'],
    ['P5', '3680 W'],
  ])
  assert.equal(report.lines[3].rows.at(-1)[0], '—', 'sin circuitos definidos queda la fila de guiones')
})

test('el informe cita la fuente del supuesto sin LGA solo cuando el escenario es single-user', () => {
  const single = buildLoadReport({ ...inputs, installationType: 'single-user' })
  const meterSection = single.sections.find(section => section.title.startsWith('6.'))
  const scenarioIndex = meterSection.rows.findIndex(row => row[0] === 'Supuesto de enlace')
  assert.ok(scenarioIndex >= 0, 'la sección de contadores trae la fila del supuesto')
  assert.deepEqual(meterSection.rows[scenarioIndex + 1], ['Fuente del supuesto de enlace', SINGLE_USER_SOURCE.didactic], 'la cita va inmediatamente después del supuesto')
  assert.ok(typeof SINGLE_USER_SOURCE.didactic === 'string' && SINGLE_USER_SOURCE.didactic.length > 0, 'la cita existe en la fuente normativa')

  const markdown = buildMarkdownReport(single)
  const plain = buildPlainTextReport(single)
  assert.ok(markdown.includes(SINGLE_USER_SOURCE.didactic), 'el Markdown emite la cita')
  assert.ok(plain.includes(SINGLE_USER_SOURCE.didactic), 'el texto plano emite la cita')

  for (const installationType of ['centralized', 'partial']) {
    const report = buildLoadReport({ ...inputs, installationType })
    assert.ok(!report.sections.flatMap(section => section.rows).some(row => row.includes(SINGLE_USER_SOURCE.didactic)), `el escenario ${installationType} no emite la cita`)
    assert.ok(!buildMarkdownReport(report).includes(SINGLE_USER_SOURCE.didactic), `el Markdown ${installationType} no emite la cita`)
    assert.ok(!buildPlainTextReport(report).includes(SINGLE_USER_SOURCE.didactic), `el texto plano ${installationType} no emite la cita`)
  }

  const source = readFileSync(new URL('../lib/load-report.ts', import.meta.url), 'utf8')
  assert.match(source, /import \{[^}]*SINGLE_USER_SOURCE[^}]*\} from '\.\/normative-tables\.ts'/, 'el constructor lee la cita de SINGLE_USER_SOURCE')
})
