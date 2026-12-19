import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  ROOM_NAME_MAX_LENGTH,
  declaredPointsWarnings,
  declaredPointsWarningsByRoom,
  roomLabels,
  roomName,
  totalPoints,
} from '../lib/housing-points.ts'
import { explainHousingPoints } from '../lib/calculation-explanations.ts'
import { CALCULATOR_INPUTS_STORAGE_KEY, loadCalculatorInputs, readProjectExport, saveCalculatorInputs } from '../lib/calculator-storage.ts'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = file => readFileSync(path.join(root, file), 'utf8')

const bano = { type: 'bano', area: 4, length: 0 }
const dormitorio = { type: 'dormitorio', area: 10, length: 0 }
const cocina = { type: 'cocina', area: 10, length: 0 }
const salon = { type: 'salon', area: 20, length: 0 }

const line = {
  powerW: 5750,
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

const baseInterior = { contractedPowerW: 5750, circuits: 5, hasSurge: false, rooms: [] }

const projectInputs = derivations => ({
  housing: [{ level: 'Básica', power: 5750, homes: 1, area: 90 }],
  locals: [],
  garages: [],
  elevators: [],
  motors: [],
  otherLoads: [],
  parking: 0,
  irveOption: 1,
  derivations,
})

const dwellingDerivation = interior => ({
  ...line,
  id: 'dwelling-0-0',
  kind: 'dwelling',
  label: 'Vivienda 1',
  sourceKey: 'housing:0',
  system: 'single-phase',
  interior,
})

const exportProject = inputs => JSON.stringify({ exportedAt: '2026-11-03T00:00:00.000Z', projectInfo: {}, inputs, settings: {} })

function createMemoryStorage() {
  const values = new Map()
  return {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: key => values.delete(key),
  }
}

test('una estancia única de su tipo se nombra por el tipo (S10)', () => {
  assert.deepEqual(roomLabels([]), [], 'sin estancias no hay etiquetas')
  assert.deepEqual(roomLabels(undefined), [], 'sin lista tampoco')
  assert.deepEqual(roomLabels([bano]), ['Baño'], 'un solo baño se llama «Baño»')
  assert.deepEqual(roomLabels([salon, cocina, dormitorio]), ['Salón', 'Cocina', 'Dormitorio'], 'cada tipo con su etiqueta, sin numerar')
  assert.deepEqual(roomLabels([{ type: 'pasillo', area: 0, length: 4 }]), ['Pasillo o distribuidor'], 'la etiqueta del tipo es la de la tabla 2')
})

test('dos estancias del mismo tipo sin nombre se numeran solas, por grupo (S10)', () => {
  assert.deepEqual(roomLabels([bano, bano]), ['Baño 1', 'Baño 2'], 'dos baños se numeran dentro de su tipo')
  assert.deepEqual(roomLabels([bano, dormitorio, bano, dormitorio]), ['Baño 1', 'Dormitorio 1', 'Baño 2', 'Dormitorio 2'], 'cada tipo numera su propio grupo')
  assert.deepEqual(roomLabels([dormitorio, dormitorio, dormitorio]), ['Dormitorio 1', 'Dormitorio 2', 'Dormitorio 3'], 'tres del mismo tipo llegan a tres')
  assert.deepEqual(roomLabels([bano, bano, cocina, salon]), ['Baño 1', 'Baño 2', 'Cocina', 'Salón'], 'la estancia única de su tipo no se numera')
})

test('el nombre manda sobre la numeración y no renumera a las demás (S10)', () => {
  assert.deepEqual(
    roomLabels([bano, { ...bano, nombre: 'Baño en suite' }]),
    ['Baño 1', 'Baño en suite'],
    'la estancia nombrada muestra su nombre, no «Baño 2»',
  )
  assert.deepEqual(
    roomLabels([{ ...bano, nombre: 'Baño en suite' }, bano]),
    ['Baño en suite', 'Baño 2'],
    'nombrar la primera no renumera a la segunda: conserva la posición que tenía en el grupo',
  )
  assert.deepEqual(
    roomLabels([{ ...bano, nombre: 'Baño en suite' }, { ...bano, nombre: 'Baño de cortesía' }]),
    ['Baño en suite', 'Baño de cortesía'],
    'dos estancias nombradas del mismo tipo no se numeran',
  )
  assert.deepEqual(roomLabels([{ ...bano, nombre: 'Baño en suite' }]), ['Baño en suite'], 'el nombre también manda cuando es la única de su tipo')
  assert.deepEqual(
    roomLabels([bano, { ...bano, nombre: 'Baño en suite' }, { ...bano, nombre: 'Baño de cortesía' }]),
    ['Baño 1', 'Baño en suite', 'Baño de cortesía'],
    'un grupo mixto queda determinista: las nombradas con su nombre y las demás con su posición',
  )
})

test('el nombre se recorta y el vacío no nombra nada (S10)', () => {
  assert.equal(roomName({ nombre: '  Baño en suite  ' }), 'Baño en suite', 'el nombre se lee recortado')
  assert.equal(roomName({ nombre: '   ' }), null, 'un nombre en blanco es ausente')
  assert.equal(roomName({}), null, 'una estancia sin nombre no tiene nombre')
  assert.equal(roomName({ nombre: 7 }), null, 'lo que no es texto no nombra nada')
  assert.equal(ROOM_NAME_MAX_LENGTH, 40, 'el nombre admite hasta cuarenta caracteres')
  assert.deepEqual(roomLabels([{ ...bano, nombre: '   ' }, bano]), ['Baño 1', 'Baño 2'], 'un nombre en blanco no cuenta como nombre: el grupo se numera')
  assert.deepEqual(roomLabels([{ ...bano, nombre: '  Baño en suite  ' }, bano]), ['Baño en suite', 'Baño 2'], 'la etiqueta usa el nombre recortado')
})

test('dos baños del mismo tipo dejan de producir avisos idénticos (S10)', () => {
  const identical = [{ ...bano, C5: 0 }, { ...bano, C5: 0 }]
  const warnings = declaredPointsWarnings(identical)

  assert.equal(warnings.length, 2, 'los dos baños avisan')
  assert.notEqual(warnings[0].message, warnings[1].message, 'el aviso deja de ser idéntico')
  assert.equal(warnings[0].message, 'Baño 1 declara 0 puntos de C5 y la tabla 2 exige un mínimo de 1.')
  assert.equal(warnings[1].message, 'Baño 2 declara 0 puntos de C5 y la tabla 2 exige un mínimo de 1.')

  const byRoom = declaredPointsWarningsByRoom(identical)
  assert.deepEqual(byRoom.map(group => group.label), ['Baño 1', 'Baño 2'], 'la card de estancias las distingue igual')
  assert.deepEqual(byRoom.flatMap(group => group.warnings), warnings, 'la vista por estancia lleva los mismos objetos que la fila del circuito')

  const named = declaredPointsWarnings([{ ...bano, area: 4, C5: 0, nombre: 'Baño en suite' }, { ...bano, area: 4, C5: 0 }])
  assert.deepEqual(
    named.map(warning => warning.message),
    ['Baño en suite declara 0 puntos de C5 y la tabla 2 exige un mínimo de 1.', 'Baño 2 declara 0 puntos de C5 y la tabla 2 exige un mínimo de 1.'],
    'con nombre, el aviso usa el nombre y el otro baño conserva su número',
  )
  assert.equal(declaredPointsWarnings([{ ...bano, area: 4, C5: 0 }])[0].message, 'Baño declara 0 puntos de C5 y la tabla 2 exige un mínimo de 1.', 'un solo baño sigue avisando como siempre')
})

test('el nombre viaja en el snapshot y vuelve; una estancia sin nombre sigue válida (S10, S6)', () => {
  const storage = createMemoryStorage()
  const named = [
    { id: 'room-0', type: 'bano', area: 4, length: 0, nombre: 'Baño en suite' },
    { id: 'room-1', type: 'bano', area: 4, length: 0 },
  ]
  saveCalculatorInputs(storage, projectInputs([dwellingDerivation({ ...baseInterior, rooms: named })]))

  const snapshot = JSON.parse(storage.getItem(CALCULATOR_INPUTS_STORAGE_KEY))
  assert.deepEqual(snapshot.derivations[0].interior.rooms[0], { id: 'room-0', type: 'bano', area: 4, length: 0, nombre: 'Baño en suite' }, 'el snapshot guarda el nombre')
  const restored = loadCalculatorInputs(storage)
  assert.deepEqual(restored.derivations[0].interior.rooms, named, 'la restauración lee el nombre y la estancia que no lo lleva tal cual')

  const withoutName = readProjectExport(exportProject(projectInputs([dwellingDerivation({ ...baseInterior, rooms: [{ id: 'room-0', ...bano }] })])))
  assert.equal(withoutName.ok, true, 'una estancia guardada sin nombre sigue siendo válida')
})

test('el nombre se valida como texto de hasta cuarenta caracteres (S10)', () => {
  const withName = nombre => readProjectExport(exportProject(projectInputs([dwellingDerivation({ ...baseInterior, rooms: [{ id: 'room-0', ...bano, nombre }] })])))

  assert.equal(withName('Baño en suite').ok, true, 'un nombre normal es válido')
  assert.equal(withName('   ').ok, true, 'un nombre en blanco es un nombre vacío, no un error')
  assert.equal(withName('x'.repeat(ROOM_NAME_MAX_LENGTH)).ok, true, 'cuarenta caracteres caben')
  assert.equal(withName(`  ${'x'.repeat(ROOM_NAME_MAX_LENGTH)}  `).ok, true, 'cuenta el nombre recortado')
  assert.equal(withName('x'.repeat(ROOM_NAME_MAX_LENGTH + 1)).ok, false, 'cuarenta y un caracteres no caben')
  assert.equal(withName(7).ok, false, 'el nombre es texto')
})

test('la celda de tipo lleva el nombre y la etiqueta, sin columna nueva (S10)', () => {
  const panel = read('components/interior-panel.tsx')
  const rooms = read('components/interior-rooms-section.tsx')

  assert.match(panel, /import \{[^}]*roomLabels[^}]*\} from '\.\.\/lib\/housing-points\.ts'/, 'la card importa la regla compartida de cómo se nombra una estancia')
  assert.match(panel, /const labels = roomLabels\(rooms\)/, 'la card arma las etiquetas una sola vez con la regla compartida')

  const tableStart = rooms.indexOf('aria-label="Estancias de la vivienda"')
  assert.ok(tableStart > 0, 'la tabla de estancias sigue ahí')
  const headers = rooms.slice(tableStart, rooms.indexOf('</TableHeader>', tableStart))
  assert.equal((headers.match(/<TableHead /g) ?? []).length, 11, 'la tabla conserva sus columnas: el nombre no suma una')
  assert.equal(/Nombre|nombre/.test(headers), false, 'ninguna columna nueva se llama Nombre')

  const typeCellStart = rooms.indexOf('<Select value={room.type}')
  const superficieStart = rooms.indexOf("aria-label={`Superficie · ${label}`}")
  assert.ok(typeCellStart > 0 && superficieStart > typeCellStart, 'la celda de tipo precede a la de superficie')
  const typeCell = rooms.slice(typeCellStart, superficieStart)
  assert.match(typeCell, /<Input aria-label=\{`Nombre de la estancia · \$\{roomLabel\(room\.type\)\}`\}[^>]*maxLength=\{ROOM_NAME_MAX_LENGTH\}/, 'el nombre se edita dentro de la celda de tipo, bajo el selector')
  assert.match(typeCell, /\{label\}/, 'la etiqueta resultante se muestra donde la fila se identifica')
  assert.match(typeCell, /aria-label=\{`Tipo de estancia · \$\{label\}`\}/, 'el selector se anuncia con la etiqueta de la estancia')
  assert.equal((rooms.match(/aria-label=\{`Nombre de la estancia/g) ?? []).length, 1, 'el nombre es un solo campo, no una columna')
})

test('la tabla, los avisos y el informe nombran la estancia con la misma etiqueta (S10)', () => {
  const panel = read('components/interior-rooms-section.tsx')
  const report = read('lib/load-report-rows.ts')

  assert.equal(panel.includes('aria-label={`Superficie · ${roomLabel(room.type)}`}'), false, 'la fila deja de identificarse por el tipo a secas')
  assert.match(panel, /aria-label=\{`Superficie · \$\{label\}`\}/, 'la superficie se anuncia con la etiqueta de la estancia')
  assert.match(panel, /aria-label=\{`Eliminar \$\{label\}`\}/, 'eliminar nombra la estancia con su etiqueta')
  assert.match(panel, /\$\{POINT_CIRCUIT_LABELS\[circuit\]\} \(\$\{circuit\}\) · \$\{label\}/, 'cada campo de puntos se anuncia con la etiqueta de su estancia')

  assert.match(report, /import \{[^}]*roomLabels[^}]*\} from '\.\/housing-points\.ts'/, 'el informe de estancias importa la regla compartida')
  assert.equal(report.includes('const roomLabel = (type: string)'), false, 'el informe no rearma su propia etiqueta por tipo')
  assert.match(report, /const labels = roomLabels\(rooms\)/, 'el informe de estancias usa las etiquetas compartidas')
  assert.match(report, /return rooms\.map\(\(room, index\) => \[\s*dwelling\.label,\s*labels\[index\]/, 'cada fila del informe imprime la etiqueta de su estancia')
})

test('la ayuda menciona el nombre opcional y la numeración automática (S10)', () => {
  const help = read('components/help-doc.tsx')

  assert.match(help, /nombre opcional/, 'la ayuda dice que el nombre es opcional')
  assert.match(help, /dentro de la celda de tipo/, 'la ayuda dice dónde se escribe el nombre, sin columna nueva')
  assert.match(help, /la app las numera sola \(«Baño 1», «Baño 2»\)/, 'la ayuda explica la numeración automática')
  assert.match(help, /el nombre manda sobre la numeración/, 'la ayuda dice que el nombre manda')
})

// El desarrollo del cálculo es otro consumidor de la etiqueta: si nombra por tipo,
// el mismo documento llama distinto a la misma estancia (S10).
test('el desarrollo del cálculo nombra las estancias como la pantalla', () => {
  const rooms = [{ id: 'a', ...bano }, { id: 'b', ...bano }, { id: 'c', ...dormitorio, nombre: 'Dormitorio principal' }]
  const steps = explainHousingPoints(rooms, totalPoints(rooms)).steps
  const considered = steps.find(step => step.id === 'rooms')

  assert.deepEqual(considered.rows.map(row => row.label), ['Baño 1', 'Baño 2', 'Dormitorio principal'])
})
