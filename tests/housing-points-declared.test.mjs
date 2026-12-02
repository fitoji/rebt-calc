import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  DECLARED_POINT_CIRCUITS,
  MAX_POINTS,
  ROOM_TYPES,
  applyPointOverrides,
  declarableCircuits,
  declaredPointsWarnings,
  declaredRoomPoints,
  roomEffectivePoints,
  roomPointBreakdown,
  roomPoints,
  totalPoints,
} from '../lib/housing-points.mjs'
import { resolveInterior } from '../lib/interior-installation.mjs'
import { CALCULATOR_INPUTS_STORAGE_KEY, loadCalculatorInputs, readProjectExport, saveCalculatorInputs } from '../lib/calculator-storage.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = file => readFileSync(path.join(root, file), 'utf8')

/** La misma vivienda con la que ya se prueban los mínimos: C1 8, C2 12, C3 1, C4 3, C5 4. */
const rooms = [
  { type: 'salon', area: 24, length: 0 },
  { type: 'dormitorio', area: 12, length: 0 },
  { type: 'dormitorio', area: 12, length: 0 },
  { type: 'bano', area: 5, length: 0 },
  { type: 'cocina', area: 10, length: 0 },
]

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

const projectInputs = (derivations) => ({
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

const baseInterior = {
  contractedPowerW: 5750,
  circuits: 5,
  hasSurge: false,
  rooms: rooms.map((room, index) => ({ id: `room-${index}`, ...room })),
}

function createMemoryStorage() {
  const values = new Map()
  return {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: key => values.delete(key),
  }
}

const exportProject = inputs => JSON.stringify({ exportedAt: '2026-11-03T00:00:00.000Z', projectInfo: {}, inputs, settings: {} })

test('cada estancia declara luz y tomas; C3 sólo en cocina y C5 sólo en baño (S1)', () => {
  assert.deepEqual(DECLARED_POINT_CIRCUITS, ['C1', 'C2', 'C3', 'C5'])

  for (const type of ROOM_TYPES) {
    const offered = declarableCircuits(type)
    assert.ok(offered.includes('C1'), `${type} declara puntos de luz`)
    assert.ok(offered.includes('C2'), `${type} declara tomas de uso general`)
    assert.equal(offered.includes('C3'), type === 'cocina', `${type} sólo declara C3 si es cocina`)
    assert.equal(offered.includes('C5'), type === 'bano', `${type} sólo declara C5 si es baño`)
  }

  assert.deepEqual(
    declaredRoomPoints({ type: 'salon', area: 20, length: 0, C1: 3, C2: 5, C3: 2, C5: 4 }),
    { C1: 3, C2: 5 },
    'lo declarado en un circuito que la estancia no ofrece no cuenta',
  )
  assert.deepEqual(
    declaredRoomPoints({ type: 'cocina', area: 8, length: 0, C1: 2, C2: 3, C3: 2, C5: 4 }),
    { C1: 2, C2: 3, C3: 2 },
    'la cocina declara C3 y no C5',
  )
  assert.deepEqual(declaredRoomPoints({ type: 'terraza', area: 4, length: 0 }), {}, 'una estancia sin campos no declara nada')
})

test('el declarado sustituye al mínimo de tabla 2 sólo cuando es mayor (S2)', () => {
  const kitchen = { type: 'cocina', area: 8, length: 0 }
  const minimum = roomPoints(kitchen)
  assert.deepEqual({ C1: minimum.C1, C2: minimum.C2, C3: minimum.C3 }, { C1: 1, C2: 2, C3: 1 }, 'mínimos de tabla 2 de la cocina de 8 m²')

  assert.equal(roomEffectivePoints({ ...kitchen, C1: minimum.C1 + 2 }).C1, minimum.C1 + 2, 'por encima del mínimo manda el declarado')
  assert.equal(roomEffectivePoints({ ...kitchen, C2: minimum.C2 }).C2, minimum.C2, 'igual al mínimo deja el mínimo')
  assert.equal(roomEffectivePoints({ ...kitchen, C3: 0 }).C3, minimum.C3, 'por debajo del mínimo manda la tabla 2')
  assert.equal(roomEffectivePoints({ ...kitchen, C3: -1 }).C3, minimum.C3, 'un declarado imposible no cambia el mínimo')
  assert.equal(roomEffectivePoints({ ...kitchen, C4: 9 }).C4, minimum.C4, 'los circuitos que la estancia no declara no cambian')

  const breakdown = roomPointBreakdown({ ...kitchen, C1: minimum.C1 + 2, C2: 1 })
  assert.deepEqual(breakdown.C1, { minimum: minimum.C1, declared: 2, total: minimum.C1 + 2 })
  assert.deepEqual(breakdown.C2, { minimum: minimum.C2, declared: 0, total: minimum.C2 })
  assert.deepEqual(breakdown.C4, { minimum: minimum.C4, declared: 0, total: minimum.C4 })
  for (const circuit of DECLARED_POINT_CIRCUITS) {
    assert.equal(breakdown[circuit].total, breakdown[circuit].minimum + breakdown[circuit].declared, `${circuit} desglosa mínimo + declarado`)
  }
})

test('el total por circuito es el mínimo de tabla 2 más lo declarado por encima (S2, S4)', () => {
  const declared = [
    { type: 'salon', area: 24, length: 0, C1: 4 },
    { type: 'dormitorio', area: 12, length: 0, C2: 5 },
    { type: 'dormitorio', area: 12, length: 0 },
    { type: 'bano', area: 5, length: 0, C5: 2 },
    { type: 'cocina', area: 10, length: 0, C3: 2 },
  ]
  const result = totalPoints(declared)

  assert.equal(result.totals.C1, 10, '8 mínimos + 2 declarados por encima, dormitorio y baño en su mínimo')
  assert.deepEqual(result.breakdown.C1, { minimum: 8, declared: 2, total: 10 })
  assert.equal(result.totals.C2, 14, '12 mínimos + 2 declarados por encima')
  assert.deepEqual(result.breakdown.C2, { minimum: 12, declared: 2, total: 14 })
  assert.equal(result.totals.C3, 2, '1 mínimo + 1 declarado por encima')
  assert.deepEqual(result.breakdown.C3, { minimum: 1, declared: 1, total: 2 })
  assert.equal(result.totals.C5, 5, '4 mínimos + 1 declarado por encima')
  assert.deepEqual(result.breakdown.C5, { minimum: 4, declared: 1, total: 5 })
  assert.deepEqual(result.breakdown.C4, { minimum: 3, declared: 0, total: 3 }, 'un circuito sin declarar desglosa cero')
  assert.equal(result.requiredCircuits.C2, Math.ceil(14 / MAX_POINTS.C2), 'el recuento usa el cap de la tabla 1 y el total efectivo')

  // Un declarado por debajo del mínimo no resta: la estancia aporta su mínimo de tabla 2.
  const below = totalPoints([{ type: 'cocina', area: 10, length: 0, C2: 1, C3: 0 }])
  assert.equal(below.totals.C2, 2, 'el mínimo de la cocina sigue contando')
  assert.deepEqual(below.breakdown.C2, { minimum: 2, declared: 0, total: 2 }, 'por debajo no hay declarado que sumar')
  assert.equal(below.totals.C3, 1)
})

test('una estancia sin campos declarados cuenta sólo su mínimo de tabla 2 (S6)', () => {
  const result = totalPoints(rooms)
  assert.deepEqual(result.totals, totalPoints(rooms.map(room => ({ ...room }))).totals, 'sin declarado el total no cambia')
  assert.deepEqual(result.breakdown.C1, { minimum: 8, declared: 0, total: 8 })
  assert.deepEqual(result.breakdown.C2, { minimum: 12, declared: 0, total: 12 })
  for (const circuit of DECLARED_POINT_CIRCUITS) assert.equal(result.breakdown[circuit].declared, 0)
})

test('un declarado por debajo del mínimo emite un aviso con la estancia, el circuito y el mínimo (S3)', () => {
  const warnings = declaredPointsWarnings([
    { type: 'cocina', area: 8, length: 0, C2: 1 },
    { type: 'bano', area: 4, length: 0, C5: 0 },
    { type: 'salon', area: 20, length: 0, C1: 3 },
  ])

  assert.equal(warnings.length, 2, 'sólo avisan las estancias por debajo del mínimo')
  const c2 = warnings.find(warning => warning.circuit === 'C2')
  assert.equal(c2.minimum, 2)
  assert.equal(c2.declared, 1)
  assert.equal(c2.message, 'Cocina declara 1 punto de C2 y la tabla 2 exige un mínimo de 2.')
  const c5 = warnings.find(warning => warning.circuit === 'C5')
  assert.equal(c5.minimum, 1)
  assert.equal(c5.declared, 0)
  assert.equal(c5.message, 'Baño declara 0 puntos de C5 y la tabla 2 exige un mínimo de 1.')

  assert.deepEqual(declaredPointsWarnings([{ type: 'cocina', area: 8, length: 0, C1: 1, C2: 2, C3: 1 }]), [], 'igual al mínimo no avisa')
  assert.deepEqual(declaredPointsWarnings(rooms), [], 'una estancia sin declarar no avisa')
  assert.deepEqual(declaredPointsWarnings([{ type: 'salon', area: 20, length: 0, C3: 0 }]), [], 'un circuito que la estancia no ofrece no avisa')
})

test('el input de puntos del circuito conserva la última palabra (S5)', () => {
  const base = totalPoints([{ type: 'salon', area: 24, length: 0, C2: 9 }])
  assert.equal(base.totals.C2, 9, 'lo declarado por estancia arma el total')

  const result = applyPointOverrides(base, { C2: 4 })
  assert.equal(result.totals.C2, 4, 'el número escrito a mano gana, por encima y por debajo')
  assert.equal(result.minimums.C2, 9, 'el «volver al mínimo» vuelve al total de las estancias')
  assert.equal(MAX_POINTS.C2, 20, 'el cap de la tabla 1 no se toca')
  assert.equal(result.requiredCircuits.C2, 1, 'el recuento de circuitos sigue el número efectivo')
  assert.equal(applyPointOverrides(base, {}).totals.C2, 9, 'sin input manda lo declarado por estancia')
})

test('resolveInterior tolera los campos declarados y los conserva (S6)', () => {
  const declaredRooms = [
    { id: 'room-0', type: 'salon', area: 24, length: 0, C1: 4, C2: 6 },
    { id: 'room-1', type: 'cocina', area: 10, length: 0, C1: 2, C3: 2 },
    { id: 'room-2', type: 'bano', area: 5, length: 0, C5: 2 },
  ]
  const resolved = resolveInterior(5750, { ...baseInterior, rooms: declaredRooms })
  assert.deepEqual(resolved.rooms, declaredRooms, 'los campos declarados sobreviven a la fusión')

  const older = resolveInterior(5750, baseInterior)
  assert.deepEqual(older.rooms, baseInterior.rooms, 'una estancia sin campos se conserva tal cual')
  assert.deepEqual(totalPoints(older.rooms).totals, totalPoints(rooms).totals, 'y cuenta sólo su mínimo')
})

test('el declarado por estancia viaja en el snapshot y vuelve (S6)', () => {
  const storage = createMemoryStorage()
  const declaredRooms = [
    { id: 'room-0', type: 'salon', area: 24, length: 0, C1: 4, C2: 6 },
    { id: 'room-1', type: 'cocina', area: 10, length: 0, C1: 2, C3: 2 },
    { id: 'room-2', type: 'bano', area: 5, length: 0, C5: 2 },
  ]

  saveCalculatorInputs(storage, projectInputs([dwellingDerivation({ ...baseInterior, rooms: declaredRooms })]))

  const snapshot = JSON.parse(storage.getItem(CALCULATOR_INPUTS_STORAGE_KEY))
  assert.deepEqual(snapshot.derivations[0].interior.rooms[1], { id: 'room-1', type: 'cocina', area: 10, length: 0, C1: 2, C3: 2 }, 'el snapshot guarda lo declarado')
  const restored = loadCalculatorInputs(storage)
  assert.deepEqual(restored.derivations[0].interior.rooms[2], { id: 'room-2', type: 'bano', area: 5, length: 0, C5: 2 }, 'la restauración lo lee de vuelta')
  assert.equal(totalPoints(restored.derivations[0].interior.rooms).totals.C3, 2, 'y el total lo usa')
})

test('una estancia guardada sin los campos nuevos sigue siendo válida (S6)', () => {
  const storage = createMemoryStorage()
  saveCalculatorInputs(storage, projectInputs([dwellingDerivation(baseInterior)]))

  const restored = loadCalculatorInputs(storage)
  assert.ok(restored != null, 'el proyecto viejo carga')
  assert.deepEqual(restored.derivations[0].interior.rooms, baseInterior.rooms, 'sin campos nuevos, tal cual se guardó')
  assert.deepEqual(totalPoints(restored.derivations[0].interior.rooms).totals, totalPoints(rooms).totals, 'cuenta sólo el mínimo de tabla 2')
})

test('un declarado que no es un entero no negativo se rechaza al importar (S6)', () => {
  const withPoints = C1 => ({ ...baseInterior, rooms: [{ id: 'room-0', type: 'salon', area: 20, length: 0, C1 }] })

  for (const bad of [-2, 1.5, '3']) {
    const result = readProjectExport(exportProject(projectInputs([dwellingDerivation(withPoints(bad))])))
    assert.equal(result.ok, false, `${JSON.stringify(bad)} no es un número de puntos`)
  }
  assert.equal(readProjectExport(exportProject(projectInputs([dwellingDerivation(withPoints(0))]))).ok, true, 'cero puntos es una declaración válida')
})

test('la tabla de estancias declara los puntos de luz, C2, C3 y C5 (S1, S4)', () => {
  const panel = read('components/interior-panel.tsx')
  const points = read('lib/housing-points.mjs')

  assert.ok(points.includes('export function declarableCircuits'), 'la regla de qué circuito se ofrece vive en el módulo compartido')
  assert.match(panel, /import \{[^}]*declarableCircuits[^}]*\} from '\.\.\/lib\/housing-points\.mjs'/, 'la card importa la regla compartida')
  assert.match(panel, /declarableCircuits\(room\.type\)\.includes\(circuit\)/, 'el campo se dibuja sólo en los circuitos que la estancia ofrece')
  assert.ok(panel.includes('${POINT_CIRCUIT_LABELS[circuit]} (${circuit}) · ${roomLabel(room.type)}'), 'cada campo nombra su circuito y su estancia')
  assert.match(panel, /type="number" min="0" step="1" value=\{room\[circuit\] \?\? ''\}/, 'los puntos declarados son un entero no negativo por estancia')
  assert.match(panel, /<RoomPointField room=\{room\} circuit="C1"/, 'la luz se declara en cada estancia')
  assert.match(panel, /<RoomPointField room=\{room\} circuit="C2"/, 'C2 se declara en cada estancia')
  assert.match(panel, /<RoomPointField room=\{room\} circuit="C3"/, 'C3 se ofrece como columna y la regla decide si aparece')
  assert.match(panel, /<RoomPointField room=\{room\} circuit="C5"/, 'C5 se ofrece como columna y la regla decide si aparece')
})

test('la celda Puntos muestra el desglose mínimo + declarado al pasar el mouse o al enfocar (S4)', () => {
  const panel = read('components/interior-panel.tsx')

  assert.match(panel, /aria-label=\{`Puntos · \$\{circuit\.id\} · \$\{circuit\.name\}`\} type="number" min="0" step="1"/, 'la columna Puntos sigue siendo un único input editable')
  assert.ok(panel.includes('mín. tabla 2 + '), 'el desglose se nombra como en la spec')
  assert.ok(panel.includes(' declarados`}') || panel.includes('declarados`'), 'el desglose dice cuántos son declarados')
  assert.match(panel, /group-hover:not-sr-only/, 'el desglose se ve al pasar el mouse')
  assert.match(panel, /group-focus-within:not-sr-only/, 'y también con el foco del teclado dentro de la celda')
  assert.match(panel, /const pointBreakdown = points\.breakdown/, 'el desglose sale del módulo compartido, no se recalcula en la card')
})

test('el aviso de declarado por debajo del mínimo se muestra en la fila de su circuito (S3)', () => {
  const panel = read('components/interior-panel.tsx')

  assert.match(panel, /const declaredWarnings = declaredPointsWarnings\(rooms, pointFlags\)/, 'la card arma los avisos con la regla compartida')
  assert.match(panel, /declaredWarnings\.filter\(warning => warning\.circuit === circuit\.id\)/, 'cada aviso va a la fila de su circuito')
  assert.match(panel, /role="alert" className="mt-1 flex items-center gap-1 text-\[11px\] leading-4 text-danger"[\s\S]{0,160}warning\.message/, 'el aviso usa el mismo tratamiento que el de sección')
})

test('la ayuda describe los puntos declarados por estancia y el desglose (S4)', () => {
  const help = read('components/help-doc.tsx')

  assert.match(help, /Cada estancia declara, además de su superficie y su longitud, los puntos de luz \(C1\) y de tomas \(C2\)/, 'la ayuda nombra los campos por estancia')
  assert.match(help, /sólo C3 en la cocina y sólo C5 en el baño/, 'la ayuda dice dónde se ofrecen C3 y C5')
  assert.match(help, /lo declarado sustituye al mínimo de la tabla 2 sólo cuando es mayor/, 'la ayuda explica el máximo con la tabla 2')
  assert.match(help, /mínimo de tabla 2 más lo declarado por encima/, 'la ayuda explica el total del circuito')
  assert.match(help, /desglose .{0,40}al pasar el mouse o al enfocar el campo/, 'la ayuda explica el desglose de la columna Puntos')
  assert.match(help, /menos puntos de los que exige la tabla 2/, 'la ayuda explica el aviso')
})
