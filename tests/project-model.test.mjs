import assert from 'node:assert/strict'
import test from 'node:test'
import { buildDerivations, buildProjectSummary, calculateProject, mergeDerivations, syncDerivationPowers, unitLabel, unitName } from '../lib/project-model.mjs'

const near = (actual, expected, tolerance, label) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${label}: expected ~${expected}, got ${actual}`)

const defaults = {
  powerW: 0,
  voltageV: 230,
  cosPhi: 1,
  lengthM: 20,
  maxDropPercent: 3,
  gamma: 48.5,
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
}

const load = {
  housing: [{ id: 'a1b2c3d4', level: 'Básica', power: 5750, homes: 3, area: 90 }],
  locals: [{ id: 'b1c2d3e4', name: 'Local 1', type: 'Comercial/oficina', area: 20, real: 0 }],
  garages: [{ id: 'c1d2e3f4', name: 'Garaje 1', ventilation: 'Forzada', area: 100 }],
  parking: 30,
  irveOption: 1,
}

const loadResult = {
  localPowers: [3450],
  garagePowers: [2000],
  p2: 3450,
  p5: 30 * 3680,
  total: 50000,
}

const lga = {
  powerW: 75000,
  voltageV: 400,
  cosPhi: 1,
  lengthM: 25,
  maxDropPercent: 0.5,
  gamma: 44,
  method: 'B1',
  insulation: 'PVC',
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
}

test('buildDerivations creates one derivation per consumer', () => {
  const derivations = buildDerivations(load, loadResult, defaults)

  assert.equal(derivations.length, 7, '3 dwellings + local + common services + garage + IRVE')
  assert.deepEqual(derivations.map(item => item.kind), [
    'dwelling', 'dwelling', 'dwelling', 'local', 'common-services', 'garage', 'irve',
  ])
  assert.equal(derivations.filter(item => item.kind === 'dwelling').length, 3, 'one per dwelling unit')
  assert.equal(derivations[0].powerW, 5750, 'dwelling uses its installed power')
  assert.equal(derivations[3].powerW, 3450, 'local uses its preview power')
  assert.equal(derivations[4].powerW, 3450, 'common services uses P2')
  assert.equal(derivations[5].powerW, 2000, 'garage uses its preview power')
  assert.equal(derivations[6].powerW, loadResult.p5, 'IRVE uses P5')
})

test('generated dwellings carry the surface of their housing row', () => {
  const derivations = buildDerivations(load, loadResult, defaults)
  const dwellings = derivations.filter(item => item.kind === 'dwelling')
  assert.ok(dwellings.every(item => item.housingAreaM2 === 90), 'every dwelling inherits the row surface')

  const changed = syncDerivationPowers(derivations, { ...load, housing: [{ ...load.housing[0], area: 110 }] }, loadResult)
  assert.ok(changed.filter(item => item.kind === 'dwelling').every(item => item.housingAreaM2 === 110), 'the surface follows the row edit')
})

test('each derivation keeps its own system and voltage', () => {
  const derivations = buildDerivations(load, loadResult, defaults)

  assert.equal(derivations[0].system, 'single-phase')
  assert.equal(derivations[0].voltageV, 230)
  assert.equal(derivations[3].system, 'single-phase', 'commercial local is single-phase by default')
  assert.equal(derivations[4].system, 'three-phase', 'common services is three-phase')
  assert.equal(derivations[4].voltageV, 400)
  assert.equal(derivations[6].system, 'three-phase', 'IRVE is three-phase')
})

test('the project LGA defaults to the forecast total and can be overridden', () => {
  const derivations = buildDerivations(load, loadResult, defaults)

  const auto = calculateProject({ loadTotal: loadResult.total, lga, lgaPowerMode: 'auto', derivations })
  assert.equal(auto.lga.powerW, loadResult.total, 'auto mode follows the forecast total')
  near(auto.lga.result.ratedCurrent, loadResult.total / (Math.sqrt(3) * 400), 0.01, 'LGA current follows the total')

  const manual = calculateProject({ loadTotal: loadResult.total, lga, lgaPowerMode: 'manual', derivations })
  assert.equal(manual.lga.powerW, lga.powerW, 'manual mode keeps the edited power')
})

test('each derivation is sized with its own power, not the building total', () => {
  const derivations = buildDerivations(load, loadResult, defaults)
  const project = calculateProject({ loadTotal: loadResult.total, lga, derivations })

  const firstDwelling = project.derivations[0]
  near(firstDwelling.result.ratedCurrent, 5750 / 230, 0.01, 'dwelling current uses 5.750 W at 230 V')

  const irve = project.derivations[6]
  near(irve.result.ratedCurrent, loadResult.p5 / (Math.sqrt(3) * 400), 0.01, 'IRVE current uses its own three-phase power')
})

test('the summary reports the derivation count, power and coordination warnings', () => {
  const derivations = buildDerivations(load, loadResult, defaults)
  const project = calculateProject({ loadTotal: loadResult.total, lga, derivations })
  const expectedPower = 3 * 5750 + 3450 + 3450 + 2000 + loadResult.p5

  assert.equal(project.summary.derivationCount, 7)
  assert.equal(project.summary.derivationPower, expectedPower)
  assert.ok(project.summary.lgaSection != null, 'the LGA section is reported')
  assert.ok(project.summary.warnings.some(warning => warning.includes('LGA')), 'selectivity warning is reported')
})

test('an empty derivation list is reported instead of hidden', () => {
  const summary = buildProjectSummary({ loadTotal: 1000, lgaResult: { protection: 10, finalSection: 10 }, derivations: [] })

  assert.equal(summary.derivationCount, 0)
  assert.equal(summary.derivationPower, 0)
  assert.ok(summary.warnings.some(warning => warning.includes('No hay derivaciones')))
})

test('syncDerivationPowers refreshes generated powers and leaves custom rows', () => {
  const seeds = buildDerivations(load, loadResult, defaults)
  const nextLoad = {
    ...load,
    housing: [{ ...load.housing[0], power: 9200 }],
  }
  const nextResult = {
    ...loadResult,
    localPowers: [10350],
    garagePowers: [3000],
    p2: 5000,
    p5: 20000,
  }

  const synced = syncDerivationPowers(seeds, nextLoad, nextResult)
  assert.equal(synced[0].powerW, 9200, 'dwelling follows the housing row')
  assert.equal(synced[3].powerW, 10350, 'local follows its preview')
  assert.equal(synced[4].powerW, 5000, 'common services follows P2')
  assert.equal(synced[5].powerW, 3000, 'garage follows its preview')
  assert.equal(synced[6].powerW, 20000, 'IRVE follows P5')

  const industrialLoad = { ...load, locals: [{ ...load.locals[0], type: 'Industria' }] }
  const industrial = syncDerivationPowers(seeds, industrialLoad, nextResult)
  assert.equal(industrial[3].system, 'three-phase', 'local follows its industrial system')
  assert.equal(industrial[3].voltageV, 400, 'industrial local moves to 400 V')

  const custom = { ...seeds[0], id: 'custom', sourceKey: null, powerW: 1234 }
  assert.equal(syncDerivationPowers([custom], nextLoad, nextResult)[0].powerW, 1234, 'custom DI keeps its power')
})

// Regla pedida: «Servicios generales» e IRVE no deben aparecer en DI cuando
// están en cero: una línea de 0 W no se dimensiona, solo ensucia la lista.
test('servicios generales e IRVE se omiten de DI cuando su potencia es cero', () => {
  const minimal = { housing: [{ level: 'Básica', power: 5750, homes: 1, area: 90 }], locals: [], garages: [], parking: 0 }
  const derivations = buildDerivations(minimal, { p2: 0, p5: 0, localPowers: [], garagePowers: [] }, defaults)

  assert.deepEqual(derivations.map(d => d.kind), ['dwelling'], 'only the dwelling line survives')
  assert.ok(!derivations.some(d => d.sourceKey === 'common-services'), 'no common-services line at 0 W')
  assert.ok(!derivations.some(d => d.sourceKey === 'irve'), 'no IRVE line at 0 W')
})

test('servicios generales e IRVE siguen apareciendo cuando tienen potencia', () => {
  const minimal = { housing: [{ level: 'Básica', power: 5750, homes: 1, area: 90 }], locals: [], garages: [], parking: 10 }
  const derivations = buildDerivations(minimal, { p2: 8600, p5: 3680, localPowers: [], garagePowers: [] }, defaults)
  const keys = derivations.map(d => d.sourceKey)

  assert.ok(keys.includes('common-services'), 'the common-services line is kept above 0 W')
  assert.ok(keys.includes('irve'), 'the IRVE line is kept above 0 W')
})

// Misma regla para las filas manuales: una fila de local o garaje que no
// aporta potencia no se convierte en una DI de 0 W.
test('locales y garajes sin potencia no generan DI', () => {
  const withRows = {
    housing: [{ level: 'Básica', power: 5750, homes: 1, area: 90 }],
    locals: [{ name: 'Local vacío', type: 'Comercial/oficina', area: 0, real: 0 }],
    garages: [{ name: 'Garaje vacío', ventilation: 'Forzada', area: 0 }],
    parking: 0,
  }
  const derivations = buildDerivations(withRows, { p2: 0, p5: 0, localPowers: [0], garagePowers: [0] }, defaults)

  assert.deepEqual(derivations.map(d => d.kind), ['dwelling'], 'zero-power rows are skipped')
})

test('locales y garajes con potencia siguen generando su DI', () => {
  const withRows = {
    housing: [{ level: 'Básica', power: 5750, homes: 1, area: 90 }],
    locals: [{ name: 'Local 1', type: 'Comercial/oficina', area: 20, real: 0 }],
    garages: [{ name: 'Garaje 1', ventilation: 'Forzada', area: 100 }],
    parking: 0,
  }
  const derivations = buildDerivations(withRows, { p2: 0, p5: 0, localPowers: [3450], garagePowers: [2000] }, defaults)

  assert.deepEqual(derivations.map(d => d.kind), ['dwelling', 'local', 'garage'], 'priced rows keep their line')
})

// Una instalación de único usuario no tiene LGA: avisar de su protección sería
// advertir sobre una línea que no existe.
test('sin LGA no se advierte sobre su protección', () => {
  const derivations = buildDerivations(load, loadResult, defaults)
  const withLga = calculateProject({ loadTotal: loadResult.total, lga: { ...lga, protectionA: 10 }, derivations })
  const withoutLga = calculateProject({ loadTotal: loadResult.total, lga: { ...lga, protectionA: 10 }, derivations, hasLga: false })

  assert.ok(withLga.summary.warnings.some(warning => warning.includes('LGA')), 'con LGA el aviso se emite')
  assert.ok(!withoutLga.summary.warnings.some(warning => warning.includes('LGA')), 'sin LGA no hay aviso de LGA')
})

// Regenerar las DI desde la previsión no puede borrar el trabajo hecho en los
// cuadros: la derivación que sigue existiendo conserva lo que el usuario editó.
test('mergeDerivations conserva el trabajo del usuario en las derivaciones que siguen', () => {
  const previous = [
    { id: 'dwelling-0-0', kind: 'dwelling', powerW: 5750, lengthM: 14, interior: { circuits: 5 }, interiorCircuits: [{ id: 'c1' }] },
    { id: 'dwelling-9-0', kind: 'dwelling', powerW: 5750, interior: { circuits: 9 } },
  ]
  const next = [
    { id: 'dwelling-0-0', kind: 'dwelling', powerW: 9200, lengthM: 20, interior: undefined },
    { id: 'dwelling-1-0', kind: 'dwelling', powerW: 5750, lengthM: 20 },
  ]
  const merged = mergeDerivations(previous, next)

  assert.equal(merged.length, 2, 'las derivaciones nuevas entran y las que ya no existen salen')
  assert.equal(merged[0].powerW, 9200, 'la potencia sigue a la previsión')
  assert.equal(merged[0].lengthM, 14, 'la longitud editada se conserva')
  assert.deepEqual(merged[0].interior, { circuits: 5 }, 'el cuadro editado se conserva')
  assert.deepEqual(merged[0].interiorCircuits, [{ id: 'c1' }], 'los circuitos del cuadro se conservan')
  assert.equal(merged[1].id, 'dwelling-1-0', 'la DI nueva aparece')
  assert.equal(merged[1].lengthM, 20, 'la DI nueva usa los valores por defecto')
})

test('mergeDerivations keeps the conductivity the project chose', () => {
  const previous = [{ id: 'dwelling-0-0', kind: 'dwelling', gammaOverride: 56 }]
  const next = [{ id: 'dwelling-0-0', kind: 'dwelling', powerW: 5750 }]

  assert.equal(mergeDerivations(previous, next)[0].gammaOverride, 56, 'regenerating does not reset γ')
})

test('mergeDerivations sin derivaciones previas devuelve las nuevas tal cual', () => {
  const next = [{ id: 'dwelling-0-0', kind: 'dwelling', powerW: 5750, lengthM: 20 }]
  assert.deepEqual(mergeDerivations([], next), next)
})

// La DI de una vivienda la protege su IGA: si se declara otro calibre, Cuadros y
// DI dejan de coordinar y el proyecto tiene que decirlo.
const IGA_WARNING = 'no coincide con el escalón de potencia'

const summaryWarningsFor = derivations =>
  calculateProject({ loadTotal: loadResult.total, lga, derivations }).summary

test('una DI de vivienda con protección distinta del IGA de su escalón avisa', () => {
  const derivations = buildDerivations(load, loadResult, defaults)
    .map(derivation => derivation.kind === 'dwelling' ? { ...derivation, protectionA: 32 } : derivation)
  const summary = summaryWarningsFor(derivations)

  const warning = summary.warnings.find(text => text.includes('Vivienda 1') && text.includes(IGA_WARNING))
  assert.ok(warning != null, 'el aviso nombra la vivienda: la lista de la card se indexa por el texto')
  assert.equal(warning, 'El IGA declarado de Vivienda 1 (32 A) no coincide con el escalón de potencia (25 A).', 'nombra la vivienda, el IGA declarado y el del escalón')
  assert.match(warning, /32 A/, 'nombra el calibre declarado')
  assert.match(warning, /25 A/, 'nombra el IGA del escalón de 5.750 W')

  // Cada vivienda conserva su aviso: sin subject, el mismo código se deduplica
  // y solo quedaría el de la primera.
  const issues = summary.issues.filter(issue => issue.message.includes(IGA_WARNING))
  assert.deepEqual(issues.map(issue => issue.subject), ['Vivienda 1', 'Vivienda 2', 'Vivienda 3'])
})

test('la protección de la DI no avisa cuando coincide con el IGA o queda automática', () => {
  const matching = buildDerivations(load, loadResult, defaults)
    .map(derivation => derivation.kind === 'dwelling' ? { ...derivation, protectionA: 25 } : derivation)
  const automatic = buildDerivations(load, loadResult, defaults)

  assert.equal(summaryWarningsFor(matching).warnings.filter(text => text.includes(IGA_WARNING)).length, 0, 'coincidir con el IGA no es un aviso')
  assert.equal(summaryWarningsFor(automatic).warnings.filter(text => text.includes(IGA_WARNING)).length, 0, '0 = automática: no hay calibre declarado que comparar')
})

test('el aviso de IGA no se emite para derivaciones que no son viviendas', () => {
  const derivations = buildDerivations(load, loadResult, defaults)
    .map(derivation => derivation.kind === 'dwelling' ? derivation : { ...derivation, protectionA: 32 })
  const project = calculateProject({ loadTotal: loadResult.total, lga, derivations })

  assert.ok(project.derivations.some(derivation => derivation.kind !== 'dwelling' && derivation.protectionA === 32), 'las otras DI llevan calibre declarado')
  assert.equal(project.summary.warnings.filter(text => text.includes(IGA_WARNING)).length, 0, 'solo las viviendas tienen un IGA que coordinar')
})

// S3: regenerar —por el botón o automáticamente— no puede borrar los datos
// administrativos declarados de cada vivienda. `administrative` nunca siguió a
// la previsión: titular, número, piso, puerta, superficie del local y
// resistencia de tierra son del inmueble, no del cálculo.
const administrative = {
  titularName: 'Comunidad Roble 4',
  numero: '4',
  piso: '1',
  puerta: 'A',
  superficieLocalM2: 96,
  resistenciaTierraOhm: 8,
}

test('una derivación que sobrevive conserva todos sus campos declarados al regenerar', () => {
  const edited = {
    id: 'dwelling-0-0',
    kind: 'dwelling',
    // Sigue a la previsión: no es un campo declarado.
    powerW: 5750,
    lengthM: 14,
    maxDropPercent: 2.5,
    method: 'B2',
    insulation: 'XLPE',
    circuits: 2,
    protectionA: 25,
    neutralSection: 10,
    peSection: 10,
    controlSection: 1.5,
    tubeDiameter: 32,
    installation: 'embedded',
    layout: 'wall',
    layers: 2,
    tubes: 3,
    sectionOverride: 6,
    gammaOverride: 56,
    cosPhi: 0.95,
    interior: { circuits: 5 },
    interiorCircuits: [{ id: 'c1' }],
    administrative,
  }
  const fresh = [{
    id: 'dwelling-0-0',
    kind: 'dwelling',
    powerW: 9200,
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
  }]
  const [merged] = mergeDerivations([edited], fresh)

  assert.equal(merged.powerW, 9200, 'la potencia sigue a la previsión')
  for (const [field, value] of Object.entries(edited)) {
    if (field === 'powerW') continue
    assert.deepEqual(merged[field], value, `${field} se conserva al regenerar`)
  }
  assert.deepEqual(merged.administrative, administrative, 'los datos administrativos declarados no se pierden')
  assert.equal(merged.administrative.titularName, 'Comunidad Roble 4', 'el titular se conserva')
  assert.equal(merged.administrative.numero, '4', 'el número se conserva')
  assert.equal(merged.administrative.piso, '1', 'el piso se conserva')
  assert.equal(merged.administrative.puerta, 'A', 'la puerta se conserva')
  assert.equal(merged.administrative.superficieLocalM2, 96, 'la superficie del local se conserva')
  assert.equal(merged.administrative.resistenciaTierraOhm, 8, 'la resistencia de tierra se conserva')
})

test('mergeDerivations es idempotente: regenerar dos veces da el mismo resultado', () => {
  // Entrar dos veces en DI con la previsión sin cambios no puede mover nada.
  const previous = [
    { id: 'dwelling-0-0', kind: 'dwelling', powerW: 5750, lengthM: 14, administrative },
    { id: 'garage-0', kind: 'garage', powerW: 2000, protectionA: 16 },
  ]
  const next = [
    { id: 'dwelling-0-0', kind: 'dwelling', powerW: 9200, lengthM: 20 },
    { id: 'garage-0', kind: 'garage', powerW: 2400, protectionA: 0 },
  ]

  const once = mergeDerivations(previous, next)
  const twice = mergeDerivations(once, next)

  assert.deepEqual(twice, once, 'la segunda regeneración no cambia nada')
  assert.deepEqual(twice[0].administrative, administrative, 'y los datos administrativos siguen ahí')
  assert.equal(twice[1].powerW, 2400, 'los campos que siguen a la previsión tampoco se quedan atrás')
})

// ---------------------------------------------------------------------------
// Plan 009 · nombres opcionales para locales y viviendas (S1, S2, S5, S7-S9)
// ---------------------------------------------------------------------------

const derivedOf = (loadOverrides = {}, resultOverrides = {}) =>
  buildDerivations({ ...load, ...loadOverrides }, { ...loadResult, ...resultOverrides }, defaults)

const labelsOf = (derivations, kind) => derivations.filter(row => row.kind === kind).map(row => row.label)

const namedLocal = (patch = {}) => ({ id: 'b1c2d3e4', name: 'Local 1', type: 'Comercial/oficina', area: 20, real: 0, ...patch })

test('un local con nombre propio conserva su número y suma el nombre', () => {
  const derivations = derivedOf({ locals: [namedLocal({ customName: 'Panadería' })] })
  assert.deepEqual(labelsOf(derivations, 'local'), ['Local 1 · Panadería'])
})

test('dos locales con nombre propio se distinguen sin cambiar clasificación ni potencia', () => {
  const derivations = derivedOf({
    locals: [
      namedLocal({ customName: 'Panadería' }),
      { id: 'b1c2d3e5', name: 'Local 2', customName: 'Bar', type: 'Industria', area: 30, real: 0 },
    ],
  }, { localPowers: [3450, 9000] })
  const locals = derivations.filter(row => row.kind === 'local')
  assert.deepEqual(locals.map(row => row.label), ['Local 1 · Panadería', 'Local 2 · Bar'])
  assert.deepEqual(locals.map(row => row.powerW), [3450, 9000])
  assert.deepEqual(locals.map(row => row.system), ['single-phase', 'three-phase'])
})

test('solo la vivienda nombrada del grupo cambia de etiqueta', () => {
  const derivations = derivedOf({
    housing: [{ id: 'a1b2c3d4', level: 'Básica', power: 5750, homes: 3, area: 90, dwellingNames: ['', 'Ático', ''] }],
  })
  assert.deepEqual(labelsOf(derivations, 'dwelling'), ['Vivienda 1', 'Vivienda 2 · Ático', 'Vivienda 3'])
  const dwellings = derivations.filter(row => row.kind === 'dwelling')
  assert.equal(dwellings.length, 3)
  assert.deepEqual(dwellings.map(row => row.powerW), [5750, 5750, 5750])
  assert.equal(dwellings[1].housingAreaM2, 90)
})

test('un nombre en blanco no deja separador ni repite la etiqueta numerada', () => {
  const derivations = derivedOf({
    housing: [{ id: 'a1b2c3d4', level: 'Básica', power: 5750, homes: 1, area: 90, dwellingNames: ['   '] }],
    locals: [namedLocal({ customName: '  ' })],
  })
  assert.deepEqual(labelsOf(derivations, 'dwelling'), ['Vivienda 1'])
  assert.deepEqual(labelsOf(derivations, 'local'), ['Local 1'])
})

test('el nombre se recorta antes de entrar en la etiqueta', () => {
  const derivations = derivedOf({
    housing: [{ id: 'a1b2c3d4', level: 'Básica', power: 5750, homes: 1, area: 90, dwellingNames: ['  Ático '] }],
    locals: [namedLocal({ customName: '  Panadería  ' })],
  })
  assert.deepEqual(labelsOf(derivations, 'dwelling'), ['Vivienda 1 · Ático'])
  assert.deepEqual(labelsOf(derivations, 'local'), ['Local 1 · Panadería'])
})

test('reducir y volver a ampliar el grupo conserva el nombre de cada vivienda', () => {
  const group = { id: 'a1b2c3d4', level: 'Básica', power: 5750, homes: 3, area: 90, dwellingNames: ['Baja', 'Ático', 'Tercero'] }
  assert.deepEqual(labelsOf(derivedOf({ housing: [{ ...group, homes: 1 }] }), 'dwelling'), ['Vivienda 1 · Baja'])
  assert.deepEqual(
    labelsOf(derivedOf({ housing: [{ ...group, homes: 3 }] }), 'dwelling'),
    ['Vivienda 1 · Baja', 'Vivienda 2 · Ático', 'Vivienda 3 · Tercero'],
  )
})

test('borrar una fila anterior no muda el nombre a otra vivienda', () => {
  const rows = [
    { id: 'a1b2c3d4', level: 'Básica', power: 5750, homes: 1, area: 90, dwellingNames: ['Baja'] },
    { id: 'a1b2c3d5', level: 'Básica', power: 5750, homes: 1, area: 90, dwellingNames: ['Ático'] },
  ]
  assert.deepEqual(labelsOf(derivedOf({ housing: rows }), 'dwelling'), ['Vivienda 1 · Baja', 'Vivienda 2 · Ático'])
  assert.deepEqual(labelsOf(derivedOf({ housing: rows.slice(1) }), 'dwelling'), ['Vivienda 1 · Ático'])
})

test('el nombre no es dato eléctrico: la derivación solo cambia de etiqueta', () => {
  const bare = derivedOf({ locals: [namedLocal()] }).find(row => row.kind === 'local')
  const named = derivedOf({ locals: [namedLocal({ customName: 'Panadería' })] }).find(row => row.kind === 'local')
  const { label: bareLabel, ...bareRest } = bare
  const { label: namedLabel, ...namedRest } = named
  assert.equal(bareLabel, 'Local 1')
  assert.equal(namedLabel, 'Local 1 · Panadería')
  assert.deepEqual(namedRest, bareRest)
})

test('renombrar después de generar la DI actualiza la etiqueta y conserva lo editado', () => {
  const edited = derivedOf().map(row => row.kind === 'local' ? { ...row, lengthM: 42, maxDropPercent: 2 } : row)
  const renamed = derivedOf({ locals: [namedLocal({ customName: 'Panadería' })] })
  const local = mergeDerivations(edited, renamed).find(row => row.kind === 'local')
  assert.equal(local.label, 'Local 1 · Panadería')
  assert.equal(local.id, 'local-b1c2d3e4')
  assert.equal(local.lengthM, 42)
  assert.equal(local.maxDropPercent, 2)
})

test('quitar el nombre después de generar la DI vuelve a la etiqueta numerada', () => {
  const previous = derivedOf({ locals: [namedLocal({ customName: 'Panadería' })] })
  const local = mergeDerivations(previous, derivedOf()).find(row => row.kind === 'local')
  assert.equal(local.label, 'Local 1')
})

test('un local sin rótulo guardado cae al número de su fila', () => {
  const derivations = derivedOf({ locals: [namedLocal({ name: '   ' })] })
  assert.deepEqual(labelsOf(derivations, 'local'), ['Local 1'])
})

test('unitName recorta y trata el blanco como ausencia de nombre', () => {
  assert.equal(unitName('  Panadería  '), 'Panadería')
  assert.equal(unitName('   '), null)
  assert.equal(unitName(''), null)
  assert.equal(unitName(undefined), null)
  assert.equal(unitName(42), null)
})

test('unitLabel nunca deja un separador colgando', () => {
  assert.equal(unitLabel('Local 1', 'Panadería'), 'Local 1 · Panadería')
  assert.equal(unitLabel('Local 1', '   '), 'Local 1')
  assert.equal(unitLabel('Local 1', undefined), 'Local 1')
})

test('dos viviendas con el mismo nombre conservan derivaciones y ediciones propias', () => {
  const rows = [
    { id: 'a1b2c3d4', level: 'Básica', power: 5750, homes: 2, area: 90, dwellingNames: ['Ático', 'Ático'] },
    { id: 'a1b2c3d5', level: 'Básica', power: 5750, homes: 1, area: 90, dwellingNames: ['Ático'] },
  ]
  const built = derivedOf({ housing: rows }).filter(row => row.kind === 'dwelling')
  assert.deepEqual(built.map(row => row.id), ['dwelling-a1b2c3d4-0', 'dwelling-a1b2c3d4-1', 'dwelling-a1b2c3d5-0'])
  assert.deepEqual(built.map(row => row.label), ['Vivienda 1 · Ático', 'Vivienda 2 · Ático', 'Vivienda 3 · Ático'])
  const edited = built.map((row, index) => ({ ...row, lengthM: 30 + index }))
  const merged = mergeDerivations(edited, derivedOf({ housing: rows })).filter(row => row.kind === 'dwelling')
  assert.deepEqual(merged.map(row => row.lengthM), [30, 31, 32], 'el nombre visible nunca se usa como identidad')
})
