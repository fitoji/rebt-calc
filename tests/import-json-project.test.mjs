import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import {
  CALCULATOR_INPUTS_STORAGE_KEY,
  NEW_PROJECT_STORAGE_KEY,
  loadCalculatorInputs,
  marksClearedProject,
  opensWithExample,
  readProjectExport,
  saveCalculatorInputs,
  setClearedProjectMark,
} from '../lib/calculator-storage.ts'
import { DEFAULT_CALCULATION_SETTINGS } from '../lib/calculation-settings.ts'

function createMemoryStorage(initialEntries = {}) {
  const values = new Map(Object.entries(initialEntries))

  return {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: key => values.delete(key),
  }
}

const line = {
  powerW: 9200,
  voltageV: 230,
  cosPhi: 1,
  lengthM: 20,
  maxDropPercent: 1,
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
  sectionOverride: 0,
}

const projectInfo = {
  companyName: 'Estudio',
  companyAddress: 'Calle 1',
  workAddress: 'Obra 2',
  phone: '600 000 000',
  email: 'obra@example.com',
  logo: 'data:image/png;base64,AAAA',
  floors: '',
}

const inputs = {
  housing: [{ id: 'a1b2c3d4', level: 'Básica', power: 5750, homes: 2, area: 90 }],
  locals: [{ id: 'b1c2d3e4', name: 'Local', type: 'Comercial/oficina', area: 40, real: 0 }],
  garages: [{ id: 'c1d2e3f4', name: 'Garaje', ventilation: 'Forzada', area: 120, plazas: 12 }],
  elevators: [{ name: 'Ascensor', ita: 'ITA-1', power: 4000, unit: 'W' }],
  motors: [{ name: 'Motor', power: 2, unit: 'CV' }],
  otherLoads: [{ name: 'Otra', power: 500 }],
  lighting: [{ id: 'portal', area: 30, lamp: 'Fluorescencia/LED', power: 0 }],
  installationType: 'partial',
  parking: 12,
  irveOption: 2,
  lga: { ...line, powerW: 40000, voltageV: 400 },
  lgaPowerMode: 'manual',
  di: line,
  derivations: [{ id: 'dwelling-a1b2c3d4-0', kind: 'dwelling', label: 'Vivienda 1', sourceKey: 'housing:0', system: 'single-phase', ...line }],
}

/** The exact object `downloadJson` writes in `components/load-calculator.tsx`. */
const exportFile = overrides => ({
  exportedAt: '2026-11-03T00:00:00.000Z',
  projectInfo,
  inputs,
  settings: { basicHousingPower: 999999 },
  calculations: { total: 999999, marker: 'CALC-MARKER' },
  lines: { lga: { inputs: { ...line, powerW: 111111 }, result: { marker: 'LINES-MARKER' } }, di: { inputs: line, result: {} } },
  project: { summary: { marker: 'PROJECT-MARKER' } },
  ...overrides,
})

const wrap = value => JSON.stringify(exportFile({ inputs: value }))

test('S3: a malformed optional block rejects the file instead of dropping it', () => {
  const cases = {
    'one invalid derivation': { ...inputs, derivations: [{ id: 'd0' }] },
    'an invalid housing IGA on a derivation': { ...inputs, derivations: [{ ...inputs.derivations[0], housingIgaA: 0 }] },
    'a malformed LGA': { ...inputs, lga: { powerW: 'mucho' } },
    'a malformed DI layout': { ...inputs, di: { ...inputs.di, layout: 'nope' } },
    'a malformed lighting row': { ...inputs, lighting: [{ id: 'portal' }] },
    'an unknown installation type': { ...inputs, installationType: 'otra' },
    'an unknown power mode': { ...inputs, lgaPowerMode: 'manual?' },
  }

  for (const [name, variant] of Object.entries(cases)) {
    const parsed = readProjectExport(wrap(variant))

    assert.equal(parsed.ok, false, `${name} must reject the file`)
    assert.equal(parsed.project, undefined, `${name}: no half project is handed to the caller`)
  }
})

test('reports the exact imported field and reason for invalid core data', () => {
  const invalid = { ...inputs, housing: [{ ...inputs.housing[0], homes: -1 }] }
  const parsed = readProjectExport(wrap(invalid))
  assert.equal(parsed.ok, false)
  assert.match(parsed.error, /inputs\.housing\[0\]\.homes/)
  assert.match(parsed.error, /non-negative integer/)
})

test('rejects persisted snapshots from prior alpha versions', () => {
  for (const version of [1, 2, 3, 4, 5]) {
    const storage = createMemoryStorage({
      [CALCULATOR_INPUTS_STORAGE_KEY]: JSON.stringify({ ...inputs, version }),
    })
    assert.equal(loadCalculatorInputs(storage), null, `version ${version} is retired`)
  }
})

test('JSON import validates housing power against the normative registry', () => {
  const parsed = readProjectExport(wrap({
    ...inputs,
    housing: [{ ...inputs.housing[0], power: 6000 }],
  }))
  assert.equal(parsed.ok, false)
  assert.match(parsed.error, /inputs\.housing\[0\]\.power/)
  assert.match(parsed.error, /registered housing power step/)
})

test('S3: an empty derivation list and absent optional blocks still load', () => {
  assert.equal(readProjectExport(wrap({ ...inputs, derivations: [] })).ok, true, 'an empty schedule is a valid schedule')

  const { lga, lgaPowerMode, di, derivations, lighting, installationType, ...forecastOnly } = inputs
  assert.equal(readProjectExport(wrap(forecastOnly)).ok, true, 'a file without the optional blocks loads the rest')
})

test('S2/S4: the JSON export round-trips inputs and projectInfo', () => {
  const parsed = readProjectExport(wrap(inputs))

  assert.equal(parsed.ok, true)
  assert.deepEqual(parsed.project.inputs, inputs, 'every restored input field matches the exported one')

  const storage = createMemoryStorage()
  saveCalculatorInputs(storage, parsed.project.inputs)
  assert.deepEqual(loadCalculatorInputs(storage), parsed.project.inputs, 'the restored inputs survive save+load')
})

test('S5: the restored project carries the settings saved in the file over the factory values', () => {
  const parsed = readProjectExport(wrap(inputs))

  assert.equal(parsed.ok, true)
  assert.deepEqual(parsed.project.settings, { ...DEFAULT_CALCULATION_SETTINGS, basicHousingPower: 999999 })
})

test('S5: a file written before settings existed keeps the parameters of this browser', () => {
  const file = exportFile()
  delete file.settings
  const parsed = readProjectExport(JSON.stringify(file))

  assert.equal(parsed.ok, true, 'a file without the settings block still loads the project')
  assert.equal(parsed.project.settings, null, 'no settings in the file: the caller leaves its own untouched')
})

test('S5: a malformed settings block rejects the file instead of mixing parameters', () => {
  const cases = [
    ['settings', 'x'],
    ['settings', []],
    ['settings.basicHousingPower', { basicHousingPower: 'mucho' }],
    ['settings.powerUnit', { powerUnit: 'MW' }],
    ['settings.showSourceNotes', { showSourceNotes: 'sí' }],
  ]

  for (const [field, settings] of cases) {
    const parsed = readProjectExport(JSON.stringify(exportFile({ settings })))

    assert.equal(parsed.ok, false, `settings ${JSON.stringify(settings)} must reject the file`)
    assert.equal(parsed.project, undefined, 'a rejected file hands no partial project to the caller')
    assert.ok(parsed.error.includes(field), `the reason names the ${field} field: ${parsed.error}`)
    assert.match(parsed.error, /No se cargó nada/)
  }
})

test('S2: the restored project keeps the file settings and leaves the derived blocks out', () => {
  const parsed = readProjectExport(wrap(inputs))

  assert.deepEqual(Object.keys(parsed.project).sort(), ['inputs', 'projectInfo', 'settings'])
  const derived = JSON.stringify([parsed.project.inputs, parsed.project.projectInfo])
  for (const marker of ['CALC-MARKER', 'LINES-MARKER', 'PROJECT-MARKER', '111111']) {
    assert.equal(derived.includes(marker), false, `${marker} must stay out`)
  }
  assert.equal('lga' in parsed.project.inputs, true, 'lga comes from inputs, not from lines')
  assert.equal(parsed.project.inputs.lga.powerW, 40000)
})

test('S3: rejection is all-or-nothing and never returns a partial project', () => {
  const cases = [
    '{"inputs": {',
    '',
    '   ',
    'null',
    '[]',
    JSON.stringify({ projectInfo: {} }),
    wrap(null),
    wrap({ ...inputs, housing: undefined }),
    wrap({ ...inputs, housing: [inputs.housing[0], { level: 'Media', power: 1, homes: 1, area: 1 }] }),
    wrap({ ...inputs, parking: -1 }),
    wrap({ ...inputs, irveOption: 4 }),
  ]
  const before = JSON.stringify(inputs)

  for (const text of cases) {
    const parsed = readProjectExport(text)

    assert.equal(parsed.ok, false, `must reject: ${text.slice(0, 40)}`)
    assert.equal(parsed.project, undefined, 'no project is handed to the caller')
    assert.equal(JSON.stringify(inputs), before, 'the current project is untouched')
  }
})

test('S3: empty, invalid JSON, no project data and invalid data have their own reason', () => {
  assert.equal(readProjectExport('').error, 'El archivo está vacío.')
  assert.equal(readProjectExport('   ').error, 'El archivo está vacío.')
  assert.equal(readProjectExport('{').error, 'El archivo no es un JSON válido.')
  assert.match(readProjectExport('{}').error, /no contiene los datos de un proyecto/i)
  assert.match(readProjectExport(wrap({ ...inputs, parking: -1 })).error, /inputs\.parking.*non-negative.*No se cargó nada/i)
})

test('S4: the required core is read the same way by the file and by localStorage', () => {
  const variants = [
    inputs,
    { ...inputs, lighting: [], installationType: 'single-user' },
    { ...inputs, housing: [{ level: 'Básica', power: 5750, homes: 1 }] },
    { ...inputs, garages: [{ name: 'G', ventilation: 'Natural', area: 30 }] },
    { ...inputs, housing: [{ level: 'Media', power: 1, homes: 1, area: 1 }] },
    { ...inputs, locals: [{ name: 'L', type: 'Oficina', area: 1, real: 0 }] },
    { ...inputs, elevators: [{ name: 'A', ita: 'ITA-9', power: 1, unit: 'W' }] },
    { ...inputs, motors: [{ name: 'M', power: 1, unit: 'kW' }] },
    { ...inputs, otherLoads: [{ name: 'O', power: '500' }] },
    { ...inputs, parking: -1 },
    { ...inputs, parking: '12' },
    { ...inputs, irveOption: 0 },
    { ...inputs, housing: {} },
  ]

  for (const variant of variants) {
    const file = readProjectExport(wrap(variant))
    const snapshot = loadCalculatorInputs(createMemoryStorage({
      [CALCULATOR_INPUTS_STORAGE_KEY]: JSON.stringify({ ...variant, version: 6 }),
    }))

    assert.equal(file.ok, snapshot !== null, `file and snapshot disagree on: ${JSON.stringify(variant).slice(0, 80)}`)
  }
})

test('S4: an unreadable optional block is dropped by the snapshot and rejects the file', () => {
  const variants = [
    { ...inputs, installationType: 'otra' },
    { ...inputs, lgaPowerMode: 'manual?' },
    { ...inputs, lighting: [{ id: 'portal' }] },
    { ...inputs, lga: { powerW: 'mucho' } },
    { ...inputs, di: { ...inputs.di, layout: 'nope' } },
    { ...inputs, derivations: [{ id: 'd0' }] },
  ]

  for (const variant of variants) {
    const file = readProjectExport(wrap(variant))
    const snapshot = loadCalculatorInputs(createMemoryStorage({
      [CALCULATOR_INPUTS_STORAGE_KEY]: JSON.stringify({ ...variant, version: 6 }),
    }))

    assert.equal(file.ok, false, `the import rejects the file: ${JSON.stringify(variant).slice(0, 80)}`)
    assert.equal(snapshot, null, 'the persisted project rejects the same invalid block')
  }
})

test('S4: a file without derivations, lga or di loads the rest', () => {
  const { lga, lgaPowerMode, di, derivations, ...forecastOnly } = inputs
  const parsed = readProjectExport(wrap(forecastOnly))

  assert.equal(parsed.ok, true)
  assert.deepEqual(parsed.project.inputs, forecastOnly)
})

test('S6: a loaded project retires the mark and reloads instead of the example', () => {
  const storage = createMemoryStorage({ [NEW_PROJECT_STORAGE_KEY]: '1' })
  setClearedProjectMark(storage, true)
  const parsed = readProjectExport(wrap(inputs))

  // Component order: retire the mark, then apply the inputs (persisted by the autosave effect).
  setClearedProjectMark(storage, false)
  saveCalculatorInputs(storage, parsed.project.inputs)

  assert.equal(marksClearedProject(storage), false, 'the cleared mark is retired')
  const restored = loadCalculatorInputs(storage) !== null
  assert.equal(restored, true)
  assert.equal(opensWithExample(storage, restored), false, 'a reload keeps the imported project')
})

const component = readFileSync(new URL('../components/load-calculator.tsx', import.meta.url), 'utf8')
const proyectosTab = readFileSync(new URL('../components/proyectos-tab.tsx', import.meta.url), 'utf8')
const persistence = readFileSync(new URL('../components/use-project-persistence.ts', import.meta.url), 'utf8')
const downloadDialog = readFileSync(new URL('../components/download-dialog.tsx', import.meta.url), 'utf8')

test('S1: Cargar proyecto opens a .db/.json, single-file picker from the Proyectos tab', () => {
  const railFnAt = component.indexOf('function LoadCalculatorRail(')
  const railFnEnd = component.indexOf('\nfunction ', railFnAt + 10)
  const rail = component.slice(railFnAt, railFnEnd < 0 ? undefined : railFnEnd)
  assert.doesNotMatch(rail, /Cargar proyecto/, 'la carga de proyecto salió del rail')

  const savedAt = proyectosTab.indexOf('<SavedProjectsSection')
  const titleAt = proyectosTab.indexOf('Proyecto y salidas')
  assert.ok(savedAt > 0 && titleAt > savedAt, 'la sección «Proyecto y salidas» va al pie de la pestaña')
  const sectionAt = proyectosTab.lastIndexOf('<section', titleAt)
  const sectionEnd = proyectosTab.indexOf('</section>', titleAt)
  const bottom = proyectosTab.slice(sectionAt, sectionEnd)

  assert.match(bottom, /Cargar proyecto/, 'el botón vive en la sección inferior de la pestaña')
  assert.match(bottom, /onClick=\{onPickFile\}/, 'el botón abre el selector')
  assert.match(proyectosTab, /onPickFile=\{\(\) => fileInput\.current\?\.click\(\)\}/, 'la pestaña conecta el botón con el input oculto')
  assert.ok(bottom.includes('Cargar ejemplo'), 'el ejemplo vive junto a las acciones de la pestaña')
  assert.ok(
    bottom.indexOf('Cargar proyecto') < bottom.indexOf('Limpiar'),
    'la acción destructiva queda después de cargar proyecto',
  )
  const field = bottom.match(/<Input\s+ref=\{fileInput\}[^]*?\/>/)
  assert.ok(field, 'hidden file input bound to the ref')
  assert.match(field[0], /type="file"/)
  assert.match(field[0], /accept="\.db,\.json,application\/json,application\/vnd\.sqlite3,application\/octet-stream"/)
  assert.match(field[0], /className="hidden"/)
  assert.match(field[0], /event\.target\.value = ''/, 'same file can be picked again')
  assert.doesNotMatch(component, /<input\b/, 'no native input')

  const panelAt = proyectosTab.indexOf('function ActiveProjectPanel(')
  const panelEnd = proyectosTab.indexOf('\nfunction SavedProjectsSection(', panelAt)
  assert.doesNotMatch(proyectosTab.slice(panelAt, panelEnd), /type="file"/, 'el panel no duplica el selector')
})

test('S3/S5: the handler guards before applying and announces both outcomes', () => {
  const handler = component.slice(component.indexOf('const loadProjectFile'), component.indexOf('const lgaResult'))

  assert.ok(handler.indexOf('if (!parsed.ok)') < handler.indexOf('applyProject(parsed.project.inputs'), 'rejection returns before applying')
  assert.match(proyectosTab, /role=\{projectLoad\.kind === 'error' \? 'alert' : 'status'\}/, 'el aviso de carga conserva su rol en la pestaña')
  assert.match(component, /Proyecto cargado desde \$\{file\.name\}\. Se reemplazó el proyecto anterior\./)
  assert.match(component, /message: parsed\.error/)
})

test('S6: applyProject retires the mark first and lets imported lines reach the snapshot', () => {
  const apply = component.slice(component.indexOf('const applyProject'), component.indexOf('const loadProjectFile'))

  assert.ok(apply.indexOf('setClearedProjectMark(window.localStorage, false)') < apply.indexOf('setHousing('))
  assert.match(apply, /setLineTouched\(inputs\.lga != null \|\| inputs\.di != null\)/)
  assert.match(persistence, /lga: lineTouched \? lga : null/)
  assert.match(persistence, /di: lineTouched \? di : null/)
})

test('S7/S8: the docs and the download hint name the load path', () => {
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8')
  const help = readFileSync(new URL('../components/help-doc.tsx', import.meta.url), 'utf8')

  assert.match(readme, /### Cargar un proyecto desde el JSON/)
  assert.match(readme, /\*\*Cargar proyecto\*\* reemplaza el proyecto/)
  assert.match(help, /<Section id="exportar"/)
  assert.match(help, /Cargar proyecto/)
  assert.match(help, /pestaña <code>Proyectos<\/code>/, 'la guía apunta las acciones a la pestaña Proyectos')
  assert.doesNotMatch(help, /debajo de <code>Limpiar<\/code>/, 'la guía ya no ubica Cargar proyecto bajo Limpiar')
  assert.doesNotMatch(`${component}\n${downloadDialog}`, /para retomarlos/)
  assert.match(downloadDialog, /para volver a cargarlos con «Cargar proyecto»/)
})

// ---------------------------------------------------------------------------
// Plan 009 · la importación de JSON conserva los nombres opcionales (S4, S9)
// ---------------------------------------------------------------------------

const namedInputs = {
  ...inputs,
  housing: [{ id: 'a1b2c3d4', level: 'Básica', power: 5750, homes: 2, area: 90, dwellingNames: ['Baja', 'Ático'] }],
  locals: [{ id: 'b1c2d3e4', name: 'Local 1', customName: 'Panadería', type: 'Comercial/oficina', area: 40, real: 0 }],
}

test('un proyecto importado conserva los nombres de locales y viviendas', () => {
  const result = readProjectExport(wrap(namedInputs))
  assert.equal(result.ok, true)
  assert.deepEqual(result.project.inputs.housing[0].dwellingNames, ['Baja', 'Ático'])
  assert.equal(result.project.inputs.locals[0].customName, 'Panadería')
})

test('un archivo exportado antes de los nombres se sigue importando', () => {
  const result = readProjectExport(wrap(inputs))
  assert.equal(result.ok, true)
  assert.equal(result.project.inputs.locals[0].customName, undefined)
  assert.equal(result.project.inputs.housing[0].dwellingNames, undefined)
})

test('un nombre de vivienda malformado rechaza el archivo entero', () => {
  const result = readProjectExport(wrap({
    ...namedInputs,
    housing: [{ ...namedInputs.housing[0], dwellingNames: 'Ático' }],
  }))
  assert.equal(result.ok, false)
  assert.equal(result.project, undefined)
})

test('un nombre de más de 40 caracteres rechaza el archivo entero', () => {
  const long = 'x'.repeat(41)
  assert.equal(readProjectExport(wrap({ ...namedInputs, locals: [{ ...namedInputs.locals[0], customName: long }] })).ok, false)
  assert.equal(readProjectExport(wrap({ ...namedInputs, housing: [{ ...namedInputs.housing[0], dwellingNames: [long] }] })).ok, false)
  assert.equal(readProjectExport(wrap({ ...namedInputs, locals: [{ ...namedInputs.locals[0], customName: 'x'.repeat(40) }] })).ok, true)
})

test('la importación acepta nombres de viviendas por encima de homes', () => {
  const result = readProjectExport(wrap({
    ...inputs,
    housing: [{ ...inputs.housing[0], homes: 1, dwellingNames: ['Baja', 'Ático'] }],
  }))
  assert.equal(result.ok, true)
  assert.deepEqual(result.project.inputs.housing[0].dwellingNames, ['Baja', 'Ático'])
})
