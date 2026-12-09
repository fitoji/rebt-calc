import assert from 'node:assert/strict'
import test from 'node:test'
import { NORMATIVE_REGISTRY } from '../lib/normative-tables.mjs'
import { classifyInspection } from '../lib/inspection.mjs'

test('the registry declares the ITC-BT-05 §4.1 inspection groups a to h', () => {
  const entry = NORMATIVE_REGISTRY['inspection.initial']
  assert.equal(entry.source, 'ITC-BT-05 §4.1')
  assert.deepEqual(Object.keys(entry.values.groups), ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'])
})

test('an installation that meets no group is not subject to initial inspection', () => {
  const result = classifyInspection({
    totalW: 6690,
    localTypes: [],
    irvePowerW: 0,
    documentation: {},
    requiresProject: false,
  })
  assert.equal(result.verdict, 'sin-inspeccion')
  assert.deepEqual(result.decidingGroups, [])
})

test('public concurrence is inspected with no power limit', () => {
  const result = classifyInspection({
    totalW: 100,
    localTypes: [],
    irvePowerW: 0,
    documentation: { publicConcurrence: true },
    requiresProject: false,
  })
  assert.equal(result.verdict, 'inspeccion')
  assert.deepEqual(result.decidingGroups, ['b'])
})

test('fire-risk class I locals are inspected regardless of power', () => {
  const result = classifyInspection({
    totalW: 100,
    localTypes: [],
    irvePowerW: 0,
    documentation: { fireRisk: true },
    requiresProject: false,
  })
  assert.equal(result.verdict, 'inspeccion')
  assert.deepEqual(result.decidingGroups, ['c'])
})

test('wet locals are inspected when the installed power exceeds 25 kW, not at the limit', () => {
  const at = classifyInspection({
    totalW: 25_000,
    localTypes: [],
    irvePowerW: 0,
    documentation: { wetLocales: true },
    requiresProject: false,
  })
  assert.equal(at.verdict, 'sin-inspeccion')
  const over = classifyInspection({
    totalW: 25_001,
    localTypes: [],
    irvePowerW: 0,
    documentation: { wetLocales: true },
    requiresProject: false,
  })
  assert.deepEqual(over.decidingGroups, ['d'])
})

test('pools are inspected above 10 kW, not at the limit', () => {
  const at = classifyInspection({
    totalW: 0,
    localTypes: [],
    irvePowerW: 0,
    documentation: { poolsW: 10_000 },
    requiresProject: false,
  })
  assert.equal(at.verdict, 'sin-inspeccion')
  const over = classifyInspection({
    totalW: 0,
    localTypes: [],
    irvePowerW: 0,
    documentation: { poolsW: 10_001 },
    requiresProject: false,
  })
  assert.deepEqual(over.decidingGroups, ['e'])
})

test('operating rooms are inspected with no power limit', () => {
  const result = classifyInspection({
    totalW: 0,
    localTypes: [],
    irvePowerW: 0,
    documentation: { operatingRooms: true },
    requiresProject: false,
  })
  assert.deepEqual(result.decidingGroups, ['f'])
})

test('outdoor lighting is inspected above 5 kW, not at the limit', () => {
  const at = classifyInspection({
    totalW: 0,
    localTypes: [],
    irvePowerW: 0,
    documentation: { outdoorLightingW: 5_000 },
    requiresProject: false,
  })
  assert.equal(at.verdict, 'sin-inspeccion')
  const over = classifyInspection({
    totalW: 0,
    localTypes: [],
    irvePowerW: 0,
    documentation: { outdoorLightingW: 5_001 },
    requiresProject: false,
  })
  assert.deepEqual(over.decidingGroups, ['g'])
})

test('industrial installations need both a project and more than 100 kW installed', () => {
  const noProject = classifyInspection({
    totalW: 200_000,
    localTypes: ['Industria'],
    irvePowerW: 0,
    documentation: {},
    requiresProject: false,
  })
  assert.equal(noProject.verdict, 'sin-inspeccion')
  const notIndustrial = classifyInspection({
    totalW: 200_000,
    localTypes: ['Comercial/oficina'],
    irvePowerW: 0,
    documentation: {},
    requiresProject: true,
  })
  assert.equal(notIndustrial.verdict, 'sin-inspeccion')
  const at = classifyInspection({
    totalW: 100_000,
    localTypes: ['Industria'],
    irvePowerW: 0,
    documentation: {},
    requiresProject: true,
  })
  assert.equal(at.verdict, 'sin-inspeccion')
  const over = classifyInspection({
    totalW: 100_001,
    localTypes: ['Industria'],
    irvePowerW: 0,
    documentation: {},
    requiresProject: true,
  })
  assert.deepEqual(over.decidingGroups, ['a'])
})

test('la inspección de recarga se decide con su propio criterio de proyecto', () => {
  // ITC-BT-05 §4.1 h: estaciones de recarga «que requieran proyecto». El criterio
  // es el de la ITC-BT-04 §3.1 z para la recarga, no el veredicto del edificio:
  // un edificio con proyecto no arrastra a la recarga, ni al revés.
  const buildingNeedsProjectOnly = classifyInspection({
    totalW: 200_000,
    localTypes: [],
    irvePowerW: 7_360,
    documentation: {},
    requiresProject: true,
    irveRequiresProject: false,
  })
  assert.equal(buildingNeedsProjectOnly.verdict, 'sin-inspeccion', 'la recarga no exige proyecto: no hay grupo h')

  const irveNeedsProjectOnly = classifyInspection({
    totalW: 6_690,
    localTypes: [],
    irvePowerW: 60_000,
    documentation: {},
    requiresProject: false,
    irveRequiresProject: true,
  })
  assert.deepEqual(irveNeedsProjectOnly.decidingGroups, ['h'], 'la recarga con proyecto se inspecciona aunque el edificio no lo exija')
})

test('un aparcamiento con riesgo de incendio se inspecciona desde 25 plazas', () => {
  // ITC-BT-05 §4.1 c: «Locales con riesgo de incendio o explosión, de clase I,
  // excepto aparcamientos o estacionamientos de menos de 25 plazas».
  const classify = parkingSpaces => classifyInspection({
    totalW: 6_690,
    localTypes: [],
    irvePowerW: 0,
    documentation: { fireRiskParking: true },
    requiresProject: false,
    parkingSpaces,
  })

  assert.equal(classify(24).verdict, 'sin-inspeccion', '24 plazas quedan exentas')
  assert.equal(classify(0).verdict, 'sin-inspeccion', 'sin plazas declaradas no hay aparcamiento que inspeccionar')
  assert.deepEqual(classify(25).decidingGroups, ['c'], '25 plazas ya se inspeccionan: el límite es «menos de 25»')
  assert.deepEqual(classify(48).decidingGroups, ['c'])
})

test('un local con riesgo de incendio que no es aparcamiento se inspecciona siempre', () => {
  const result = classifyInspection({
    totalW: 100,
    localTypes: [],
    irvePowerW: 0,
    documentation: { fireRisk: true },
    requiresProject: false,
    parkingSpaces: 4,
  })
  assert.deepEqual(result.decidingGroups, ['c'], 'la exención de 25 plazas no cubre a otros locales')
})

test('several groups can decide at once and the verdict reports all of them', () => {
  const result = classifyInspection({
    totalW: 30_000,
    localTypes: [],
    irvePowerW: 0,
    documentation: { publicConcurrence: true, poolsW: 20_000 },
    requiresProject: false,
  })
  assert.equal(result.verdict, 'inspeccion')
  assert.deepEqual(result.decidingGroups, ['b', 'e'])
})

test('every row carries its ITC-BT-05 §4.1 source', () => {
  const result = classifyInspection({
    totalW: 0,
    localTypes: [],
    irvePowerW: 0,
    documentation: { publicConcurrence: true },
    requiresProject: false,
  })
  for (const row of result.groups) {
    assert.match(row.source, /ITC-BT-05 §4\.1 [a-h]/)
  }
})
