import assert from 'node:assert/strict'
import test from 'node:test'

import { DEFAULT_CALCULATION_SETTINGS } from '../lib/calculation-settings.ts'
import { croquisInputsFromProject } from '../lib/croquis-inputs.ts'
import { croquisSpec } from '../lib/croquis.ts'
import {
  exampleGarages,
  exampleLighting,
  exampleLocals,
  initialHousing,
} from '../lib/load-examples.ts'
import { computeLoadForecast } from '../lib/load-forecast.ts'
import { DEFAULT_METER_CENTER } from '../lib/meter-center.ts'

function project(overrides = {}) {
  return {
    housing: [],
    locals: [],
    garages: [],
    parking: 0,
    irveOption: 1,
    meterCenter: { buildingFloors: 1 },
    ...overrides,
  }
}

test('proyecto semilla real: mapea viviendas, plantas, parking, garajes, locales e IRVE', () => {
  const housing = initialHousing()
  const locals = exampleLocals()
  const garages = exampleGarages()
  assert.equal(housing.length, 11, 'ocho básicas y tres elevadas')
  assert.equal(
    housing.filter(row => row.level === 'Básica' && row.power === 5750 && row.area === 90).length,
    8,
  )
  assert.equal(
    housing.filter(row => row.level === 'Elevada' && row.power === 9200 && row.area === 130).length,
    3,
  )

  const inputs = {
    housing,
    locals,
    garages,
    meterCenter: { ...DEFAULT_METER_CENTER },
    parking: 30,
    irveOption: 3,
  }
  const result = computeLoadForecast({
    housing,
    locals,
    garages,
    elevators: [],
    motors: [],
    otherLoads: [],
    lighting: exampleLighting,
    parking: 30,
    irveOption: 3,
    settings: { ...DEFAULT_CALCULATION_SETTINGS },
  })
  const croquis = croquisInputsFromProject(inputs, result)

  assert.equal(croquis.homes, 11)
  assert.equal(croquis.floors, DEFAULT_METER_CENTER.buildingFloors)
  assert.equal(croquis.parking, 30)
  assert.deepEqual(croquis.garages, [
    { ventilation: 'Forzada', plazas: 12, area: 240 },
    { ventilation: 'Natural', plazas: 0, area: 0 },
  ])
  assert.deepEqual(croquis.locals, { count: 2, area: 80 })
  assert.equal(croquis.irveOption, 3)
  assert.equal(croquis.powerW, result.total)

  const spec = croquisSpec(croquis)
  assert.equal(spec.tipologia, 'edificio')
  assert.equal(spec.hasForcedGarage, true)
  assert.equal(spec.hasNaturalGarage, false, 'D5 C: la fila 0/0 no cuenta')
  assert.equal(spec.hasLocals, true)
  assert.equal(spec.hasEv, true)
  assert.equal(spec.isEmpty, false)
})

test('proyecto vacío: sin viviendas, locales, garajes ni parking da croquis vacío', () => {
  const croquis = croquisInputsFromProject(project({ meterCenter: undefined }), { total: 0 })

  assert.equal(croquis.homes, 0)
  assert.equal(croquis.floors, 1)
  assert.deepEqual(croquis.locals, { count: 0, area: 0 })
  assert.equal(croquis.parking, 0)
  assert.deepEqual(croquis.garages, [])
  assert.equal(croquis.powerW, 0)
  assert.equal(croquisSpec(croquis).isEmpty, true)
})

test('viviendas: suma homes de las filas y decide tipología (1 aislada, 2 adosada)', () => {
  const one = croquisInputsFromProject(
    project({ housing: [{ homes: 1 }] }),
    { total: 5750 },
  )
  assert.equal(one.homes, 1)
  assert.equal(croquisSpec(one).tipologia, 'aislada')

  const two = croquisInputsFromProject(
    project({ housing: [{ homes: 1 }, { homes: 1 }] }),
    { total: 11500 },
  )
  assert.equal(two.homes, 2)
  assert.equal(croquisSpec(two).tipologia, 'adosada')

  const grouped = croquisInputsFromProject(
    project({ housing: [{ homes: 2 }, { homes: 3 }] }),
    { total: 0 },
  )
  assert.equal(grouped.homes, 5)
  assert.equal(croquisSpec(grouped).tipologia, 'edificio')

  const rounded = croquisInputsFromProject(
    project({ housing: [{ homes: -2 }, { homes: 2.4 }] }),
    { total: 0 },
  )
  assert.equal(rounded.homes, 2, 'redondea y no cuenta viviendas negativas')
})

test('plantas: buildingFloors ausente, 0, NaN o 1.5 cae a 1', () => {
  for (const meterCenter of [
    undefined,
    null,
    {},
    { buildingFloors: 0 },
    { buildingFloors: Number.NaN },
    { buildingFloors: 1.5 },
    { buildingFloors: -2 },
  ]) {
    const croquis = croquisInputsFromProject(project({ meterCenter }), { total: 0 })
    assert.equal(croquis.floors, 1, `meterCenter ${JSON.stringify(meterCenter)}`)
    assert.equal(croquisSpec(croquis).geometry.levels, 1)
  }

  const five = croquisInputsFromProject(
    project({ meterCenter: { buildingFloors: 5 } }),
    { total: 0 },
  )
  assert.equal(five.floors, 5)
  assert.equal(croquisSpec(five).geometry.levels, 5)
})

test('plantas (S2/D1 revisada): projectInfo.floors válido manda sobre buildingFloors', () => {
  for (const [floors, expected] of [['4', 4], [' 6 ', 6], ['1', 1]]) {
    const croquis = croquisInputsFromProject(
      project({ meterCenter: { buildingFloors: 2 } }),
      { total: 0 },
      { floors },
    )
    assert.equal(croquis.floors, expected, `floors "${floors}"`)
    assert.equal(croquisSpec(croquis).geometry.levels, expected)
  }

  const twoArguments = croquisInputsFromProject(
    project({ meterCenter: { buildingFloors: 3 } }),
    { total: 0 },
  )
  assert.equal(twoArguments.floors, 3, 'la llamada de dos argumentos sigue usando buildingFloors')

  const absentInfo = croquisInputsFromProject(
    project({ meterCenter: { buildingFloors: 3 } }),
    { total: 0 },
    {},
  )
  assert.equal(absentInfo.floors, 3, 'sin floors declarado cae a buildingFloors')
})

test('plantas (S2/D1 revisada): projectInfo.floors vacío o inválido cae a buildingFloors', () => {
  for (const floors of ['', '   ', '0', '-2', '2.5', 'abc', undefined]) {
    const croquis = croquisInputsFromProject(
      project({ meterCenter: { buildingFloors: 3 } }),
      { total: 0 },
      { floors },
    )
    assert.equal(croquis.floors, 3, `floors ${JSON.stringify(floors)}`)
    assert.equal(croquisSpec(croquis).geometry.levels, 3)
  }

  const invalidFallback = croquisInputsFromProject(
    project({ meterCenter: { buildingFloors: 0 } }),
    { total: 0 },
    { floors: 'x' },
  )
  assert.equal(invalidFallback.floors, 1, 'el fallback también normaliza buildingFloors a 1')
})

test('garaje natural solo con area > 0 (plazas 0) se dibuja', () => {
  const croquis = croquisInputsFromProject(
    project({ garages: [{ ventilation: 'Natural', plazas: 0, area: 80.5 }] }),
    { total: 0 },
  )

  assert.deepEqual(croquis.garages, [
    { ventilation: 'Natural', plazas: 0, area: 80.5 },
  ])
  const spec = croquisSpec(croquis)
  assert.equal(spec.hasNaturalGarage, true)
  assert.equal(spec.hasForcedGarage, false)
  assert.equal(spec.naturalGarage.label, '80,5 m²')
})

test('locales: cuenta filas y suma superficies', () => {
  const croquis = croquisInputsFromProject(
    project({ locals: [{ area: 50 }, { area: 30.5 }] }),
    { total: 0 },
  )

  assert.deepEqual(croquis.locals, { count: 2, area: 80.5 })
  const spec = croquisSpec(croquis)
  assert.equal(spec.hasLocals, true)
  assert.equal(spec.titleBlock.localsCount, 2)
  assert.equal(spec.titleBlock.localsAreaM2, 80.5)
})

test('irveOption: 0 y 4 no dibujan EV; 1..3 con parking > 0 sí', () => {
  for (const irveOption of [0, 4]) {
    const croquis = croquisInputsFromProject(
      project({ parking: 10, irveOption }),
      { total: 0 },
    )
    assert.equal(croquis.irveOption, irveOption)
    assert.equal(croquisSpec(croquis).hasEv, false, `option ${irveOption}`)
  }

  for (const irveOption of [1, 2, 3]) {
    const croquis = croquisInputsFromProject(
      project({ parking: 10, irveOption }),
      { total: 0 },
    )
    assert.equal(croquis.irveOption, irveOption)
    assert.equal(croquisSpec(croquis).hasEv, true, `option ${irveOption}`)
  }

  const noParking = croquisInputsFromProject(
    project({ parking: 0, irveOption: 3 }),
    { total: 0 },
  )
  assert.equal(croquisSpec(noParking).hasEv, false)
})

test('powerW: potencia total del proyecto desde result.total', () => {
  const croquis = croquisInputsFromProject(project(), { total: 123456.7 })

  assert.equal(croquis.powerW, 123456.7)
  assert.equal(croquisSpec(croquis).titleBlock.powerW, 123456.7)
})
