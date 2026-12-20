import assert from 'node:assert/strict'
import test from 'node:test'
import {
  CROQUIS_SHEET_NOTE,
  croquisSpec,
} from '../lib/croquis.ts'

function inputs(overrides = {}) {
  return {
    homes: 1,
    floors: 1,
    locals: { count: 0, area: 0 },
    parking: 0,
    garages: [],
    irveOption: 1,
    powerW: 5750,
    ...overrides,
  }
}

test('tipología: 1 vivienda es aislada, 2 adosada, 3 o más edificio', () => {
  assert.equal(croquisSpec(inputs({ homes: 1 })).tipologia, 'aislada')
  assert.equal(croquisSpec(inputs({ homes: 2 })).tipologia, 'adosada')
  assert.equal(croquisSpec(inputs({ homes: 3 })).tipologia, 'edificio')
  assert.equal(croquisSpec(inputs({ homes: 14 })).tipologia, 'edificio')
})

test('título por tipología', () => {
  assert.equal(croquisSpec(inputs({ homes: 1 })).labels.title, 'VIVIENDA UNIFAMILIAR')
  assert.equal(croquisSpec(inputs({ homes: 2 })).labels.title, 'VIVIENDAS ADOSADAS')
  assert.equal(croquisSpec(inputs({ homes: 4 })).labels.title, 'EDIFICIO DE 4 VIVIENDAS')
})

test('sin viviendas: edificio sin ventanas de vivienda, con locales o parking sigue dibujándose', () => {
  const onlyLocals = croquisSpec(inputs({ homes: 0, locals: { count: 1, area: 50 } }))
  assert.equal(onlyLocals.tipologia, 'edificio')
  assert.equal(onlyLocals.labels.title, 'EDIFICIO SIN VIVIENDAS')
  assert.equal(onlyLocals.hasDwellingWindows, false)
  assert.equal(onlyLocals.windowsPerFloor, 0)
  assert.equal(onlyLocals.hasLocals, true)
  assert.equal(onlyLocals.isEmpty, false)

  const onlyParking = croquisSpec(inputs({ homes: 0, parking: 2 }))
  assert.equal(onlyParking.tipologia, 'edificio')
  assert.equal(onlyParking.hasDwellingWindows, false)
  assert.equal(onlyParking.hasSurfaceParking, true)
  assert.equal(onlyParking.isEmpty, false)
})

test('plantas: respeta 1, 5 y 8; fallback a 1 con 0, 1.5, NaN o negativo', () => {
  assert.equal(croquisSpec(inputs({ floors: 1 })).geometry.levels, 1)
  assert.equal(croquisSpec(inputs({ floors: 5 })).geometry.levels, 5)
  assert.equal(croquisSpec(inputs({ floors: 8 })).geometry.levels, 8)
  for (const floors of [0, 1.5, Number.NaN, -3, undefined]) {
    assert.equal(croquisSpec(inputs({ floors })).geometry.levels, 1, `floors ${String(floors)}`)
  }
})

test('floorH: 56 px con menos de 5 plantas y 40 px desde 5', () => {
  assert.equal(croquisSpec(inputs({ floors: 1 })).geometry.floorH, 56)
  assert.equal(croquisSpec(inputs({ floors: 4 })).geometry.floorH, 56)
  assert.equal(croquisSpec(inputs({ floors: 5 })).geometry.floorH, 40)
  assert.equal(croquisSpec(inputs({ floors: 8 })).geometry.floorH, 40)
  assert.equal(croquisSpec(inputs({ floors: 0 })).geometry.floorH, 56)
})

test('anchos por tipología', () => {
  const aislada = croquisSpec(inputs({ homes: 1 })).geometry
  assert.equal(aislada.totalW, 180)
  assert.equal(aislada.unitW, 180)
  assert.equal(aislada.units, 1)

  const adosada = croquisSpec(inputs({ homes: 2 })).geometry
  assert.equal(adosada.totalW, 300)
  assert.equal(adosada.unitW, 150)
  assert.equal(adosada.units, 2)

  const edificio3 = croquisSpec(inputs({ homes: 3 })).geometry
  assert.equal(edificio3.totalW, 286)
  assert.equal(edificio3.unitW, 286)
  assert.equal(edificio3.units, 1)

  const edificio0 = croquisSpec(inputs({ homes: 0 })).geometry
  assert.equal(edificio0.totalW, 220)

  const cap = croquisSpec(inputs({ homes: 10 })).geometry
  assert.equal(cap.totalW, 420)
})

test('ventanas: min(viviendas, 6) en edificio y 2 por unidad en adosada/aislada', () => {
  assert.equal(croquisSpec(inputs({ homes: 3 })).windowsPerFloor, 3)
  assert.equal(croquisSpec(inputs({ homes: 8 })).windowsPerFloor, 6)
  assert.equal(croquisSpec(inputs({ homes: 12 })).windowsPerFloor, 6)
  assert.equal(croquisSpec(inputs({ homes: 0 })).windowsPerFloor, 0)
  assert.equal(croquisSpec(inputs({ homes: 1 })).windowsPerFloor, 2)
  assert.equal(croquisSpec(inputs({ homes: 2 })).windowsPerFloor, 2)
  assert.equal(croquisSpec(inputs({ homes: 2 })).hasDwellingWindows, true)
  assert.equal(croquisSpec(inputs({ homes: 0 })).hasDwellingWindows, false)
})

test('playa de aparcamiento en superficie según plazas', () => {
  const noParking = croquisSpec(inputs({ parking: 0 }))
  assert.equal(noParking.hasSurfaceParking, false)
  assert.equal(noParking.labels.surfaceParking, '')
  assert.equal(noParking.titleBlock.parkingSpots, 0)

  const one = croquisSpec(inputs({ parking: 1 }))
  assert.equal(one.hasSurfaceParking, true)
  assert.equal(one.labels.surfaceParking, 'Aparcamiento · 1 plaza')
  assert.equal(one.titleBlock.parkingSpots, 1)

  const many = croquisSpec(inputs({ parking: 6 }))
  assert.equal(many.hasSurfaceParking, true)
  assert.equal(many.labels.surfaceParking, 'Aparcamiento · 6 plazas')
  assert.equal(many.titleBlock.parkingSpots, 6)
})

test('garaje con ventilación forzada se activa con plazas y se rotula con N plazas', () => {
  const spec = croquisSpec(inputs({
    homes: 8,
    garages: [{ ventilation: 'Forzada', plazas: 12, area: 240 }],
  }))
  assert.equal(spec.hasForcedGarage, true)
  assert.equal(spec.hasNaturalGarage, false)
  assert.deepEqual(spec.forcedGarage, { plazas: 12, area: 240, label: '12 plazas' })
  assert.equal(spec.naturalGarage, null)
  assert.equal(spec.labels.forcedGarage, 'Garaje · vent. forzada · 12 plazas')
  assert.equal(spec.labels.naturalGarage, '')
  assert.equal(spec.titleBlock.garageCount, 1)
  assert.equal(spec.titleBlock.garagePlazas, 12)
})

test('garaje natural con plazas se activa y rotula', () => {
  const spec = croquisSpec(inputs({
    garages: [{ ventilation: 'Natural', plazas: 3, area: 0 }],
  }))
  assert.equal(spec.hasNaturalGarage, true)
  assert.equal(spec.hasForcedGarage, false)
  assert.deepEqual(spec.naturalGarage, { plazas: 3, area: 0, label: '3 plazas' })
  assert.equal(spec.labels.naturalGarage, 'Garaje · vent. natural · 3 plazas')
})

test('garaje con solo area > 0 se dibuja y muestra m²; la fila 0/0 no se dibuja', () => {
  const naturalAreaOnly = croquisSpec(inputs({
    garages: [{ ventilation: 'Natural', plazas: 0, area: 80.5 }],
  }))
  assert.equal(naturalAreaOnly.hasNaturalGarage, true)
  assert.equal(naturalAreaOnly.hasForcedGarage, false)
  assert.deepEqual(naturalAreaOnly.naturalGarage, { plazas: 0, area: 80.5, label: '80,5 m²' })
  assert.equal(naturalAreaOnly.labels.naturalGarage, 'Garaje · vent. natural · 80,5 m²')

  const forcedAreaOnly = croquisSpec(inputs({
    garages: [{ ventilation: 'Forzada', plazas: 0, area: 240 }],
  }))
  assert.equal(forcedAreaOnly.hasForcedGarage, true)
  assert.equal(forcedAreaOnly.forcedGarage.label, '240 m²')
  assert.equal(forcedAreaOnly.labels.forcedGarage, 'Garaje · vent. forzada · 240 m²')

  // Ejemplo semilla: Garaje 1 Forzada con datos + Garaje 2 Natural 0/0.
  const seed = croquisSpec(inputs({
    homes: 11,
    floors: 4,
    locals: { count: 2, area: 80 },
    garages: [
      { ventilation: 'Forzada', plazas: 12, area: 240 },
      { ventilation: 'Natural', plazas: 0, area: 0 },
    ],
  }))
  assert.equal(seed.hasForcedGarage, true)
  assert.equal(seed.hasNaturalGarage, false)
  assert.equal(seed.titleBlock.garageCount, 1)
  assert.equal(seed.labels.naturalGarage, '')
  assert.equal(seed.isEmpty, false)
})

test('locales: se activan con count > 0 y suman área al cajetín', () => {
  const noLocals = croquisSpec(inputs({ homes: 0, locals: { count: 0, area: 50 } }))
  assert.equal(noLocals.hasLocals, false)
  assert.equal(noLocals.labels.locals, '')
  assert.equal(noLocals.isEmpty, true)

  const locals = croquisSpec(inputs({
    homes: 0,
    locals: { count: 2, area: 80 },
  }))
  assert.equal(locals.hasLocals, true)
  assert.equal(locals.labels.locals, 'Locales en planta baja · 2 · 80 m²')
  assert.equal(locals.titleBlock.localsCount, 2)
  assert.equal(locals.titleBlock.localsAreaM2, 80)
  assert.equal(locals.isEmpty, false)
})

test('hasEv: parking > 0 y opción IRVE 1..3; etiqueta según la opción', () => {
  const option1 = croquisSpec(inputs({ parking: 5, irveOption: 1 }))
  assert.equal(option1.hasEv, true)
  assert.equal(option1.labels.ev, 'Recarga VE · todas las plazas sin SPL (Cs = 1)')
  assert.equal(option1.evSpots, 5)

  const option2 = croquisSpec(inputs({ parking: 5, irveOption: 2 }))
  assert.equal(option2.hasEv, true)
  assert.equal(option2.labels.ev, 'Recarga VE · todas las plazas con SPL (Cs = 0,3)')
  assert.equal(option2.evSpots, 5)

  const option3 = croquisSpec(inputs({ parking: 5, irveOption: 3 }))
  assert.equal(option3.hasEv, true)
  assert.equal(option3.labels.ev, 'Recarga VE · mínimo legal 10 % de las plazas')
  assert.equal(option3.evSpots, 1)

  for (const irveOption of [0, 4, undefined, Number.NaN]) {
    const invalid = croquisSpec(inputs({ parking: 5, irveOption }))
    assert.equal(invalid.hasEv, false, `option ${String(irveOption)}`)
    assert.equal(invalid.labels.ev, '')
    assert.equal(invalid.evSpots, 0)
  }

  for (const irveOption of [1, 2, 3]) {
    const noParking = croquisSpec(inputs({ parking: 0, irveOption }))
    assert.equal(noParking.hasEv, false, `sin parking, option ${irveOption}`)
    assert.equal(noParking.labels.ev, '')
    assert.equal(noParking.evSpots, 0)
  }
})

test('isEmpty: sin viviendas, locales, garajes dibujables ni plazas de parking', () => {
  assert.equal(croquisSpec(inputs({ homes: 0 })).isEmpty, true)
  assert.equal(croquisSpec(inputs({ homes: 0, garages: [{ ventilation: 'Natural', plazas: 0, area: 0 }] })).isEmpty, true)
  assert.equal(croquisSpec(inputs({ homes: 1 })).isEmpty, false)
  assert.equal(croquisSpec(inputs({ homes: 0, parking: 1 })).isEmpty, false)
  assert.equal(croquisSpec(inputs({ homes: 0, locals: { count: 1, area: 20 } })).isEmpty, false)
  assert.equal(croquisSpec(inputs({ homes: 0, garages: [{ ventilation: 'Forzada', plazas: 0, area: 30 }] })).isEmpty, false)
})

test('cajetín y rótulos: sin escala gráfica, con nota orientativa y números del proyecto', () => {
  const spec = croquisSpec(inputs({
    homes: 11,
    floors: 4,
    locals: { count: 2, area: 80 },
    parking: 4,
    garages: [
      { ventilation: 'Forzada', plazas: 12, area: 240 },
      { ventilation: 'Natural', plazas: 3, area: 0 },
      { ventilation: 'Natural', plazas: 0, area: 0 },
    ],
    irveOption: 2,
    powerW: 123456.7,
  }))
  assert.equal(spec.labels.sheetNote, 'Croquis orientativo · sin escala')
  assert.equal(spec.labels.sheetNote, CROQUIS_SHEET_NOTE)
  const serialized = JSON.stringify(spec)
  assert.doesNotMatch(serialized, /ESC\s*1:100/)
  assert.doesNotMatch(serialized, /1:100/)

  assert.equal(spec.titleBlock.powerW, 123456.7)
  assert.equal(spec.titleBlock.homes, 11)
  assert.equal(spec.titleBlock.levels, 4)
  assert.equal(spec.titleBlock.parkingSpots, 4)
  assert.equal(spec.titleBlock.garageCount, 2)
  assert.equal(spec.titleBlock.garagePlazas, 15)
  assert.equal(spec.titleBlock.totalSpots, 19)
  assert.equal(spec.titleBlock.localsCount, 2)
  assert.equal(spec.titleBlock.localsAreaM2, 80)

  assert.match(spec.labels.subtitle, /4 PLANTAS/)
  assert.match(spec.labels.subtitle, /11 VIVIENDAS/)
})

test('S7: con locales y viviendas, el local va en planta baja y las viviendas arriba', () => {
  const oneFloor = croquisSpec(inputs({ homes: 11, floors: 1, locals: { count: 2, area: 80 } }))
  assert.equal(oneFloor.geometry.levels, 2, 'el local ocupa la PB y hace falta una planta de viviendas arriba')
  assert.match(oneFloor.labels.subtitle, /2 PLANTAS/)
  assert.equal(oneFloor.labels.height, '≈ 6,00 m')
  assert.equal(oneFloor.titleBlock.levels, 2)

  const threeFloors = croquisSpec(inputs({ homes: 11, floors: 3, locals: { count: 2, area: 80 } }))
  assert.equal(threeFloors.geometry.levels, 3, 'las plantas declaradas ya incluyen la PB del local')

  const localsOnly = croquisSpec(inputs({ homes: 0, floors: 1, locals: { count: 1, area: 30 } }))
  assert.equal(localsOnly.geometry.levels, 1, 'sin viviendas no se agrega planta de viviendas')
})

test('cotas aproximadas: 3 m por planta y ancho total en metros', () => {
  const aislada = croquisSpec(inputs({ homes: 1, floors: 2 }))
  assert.equal(aislada.labels.width, '≈ 7,20 m')
  assert.equal(aislada.labels.height, '≈ 6,00 m')

  const edificio = croquisSpec(inputs({ homes: 3, floors: 5 }))
  // 286 px / 25 px por metro = 11,44 m; 5 plantas × 3 m = 15,00 m.
  assert.equal(edificio.labels.width, '≈ 11,44 m')
  assert.equal(edificio.labels.height, '≈ 15,00 m')
  assert.match(edificio.labels.width, /^≈ /)
  assert.match(edificio.labels.height, /^≈ /)

  const noHomes = croquisSpec(inputs({ homes: 0, floors: 1, locals: { count: 1, area: 30 } }))
  assert.equal(noHomes.labels.width, '≈ 8,80 m')
  assert.equal(noHomes.labels.height, '≈ 3,00 m')
})
