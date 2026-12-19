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
  declaredPointsWarningsByRoom,
  declaredRoomPoints,
  roomEffectivePoints,
  roomPointBreakdown,
  roomPoints,
  totalPoints,
} from '../lib/housing-points.ts'
import { housingCircuitForecastW, housingCircuitIb, housingCircuitsFor } from '../lib/housing-circuits.ts'
import { dwellingDocumentInput } from '../lib/elec3-dwelling.ts'
import { explainDwelling } from '../lib/dwelling-explanation.ts'
import { resolveInterior } from '../lib/interior-installation.ts'
import { CALCULATOR_INPUTS_STORAGE_KEY, loadCalculatorInputs, readProjectExport, saveCalculatorInputs } from '../lib/calculator-storage.ts'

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

test('cada estancia declara luz y tomas; C2 nunca en baño, C3 y C4 en cocina, C5 en baño y cocina (S1)', () => {
  // La elevada añade C6 y C7 al declarado de la estancia (S1); en básica no se ofrecen.
  assert.deepEqual(DECLARED_POINT_CIRCUITS, ['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7'])

  for (const type of ROOM_TYPES) {
    const offered = declarableCircuits(type)
    assert.ok(offered.includes('C1'), `${type} declara puntos de luz`)
    assert.equal(offered.includes('C2'), type !== 'bano', `${type} declara C2 salvo el baño`)
    assert.equal(offered.includes('C3'), type === 'cocina', `${type} sólo declara C3 si es cocina`)
    assert.equal(offered.includes('C4'), type === 'cocina', `${type} sólo declara C4 si es cocina`)
    assert.equal(offered.includes('C5'), type === 'bano' || type === 'cocina', `${type} declara C5 si es baño o cocina`)
  }

  assert.deepEqual(
    declaredRoomPoints({ type: 'salon', area: 20, length: 0, C1: 3, C2: 5, C3: 2, C5: 4 }),
    { C1: 3, C2: 5 },
    'lo declarado en un circuito que la estancia no ofrece no cuenta',
  )
  assert.deepEqual(
    declaredRoomPoints({ type: 'cocina', area: 8, length: 0, C1: 2, C2: 3, C3: 2, C4: 2, C5: 4 }),
    { C1: 2, C2: 3, C3: 2, C4: 2, C5: 4 },
    'la cocina declara C3, C4 y las bases auxiliares de C5',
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
  assert.equal(roomEffectivePoints({ ...kitchen, C6: 9 }).C6, minimum.C6, 'los circuitos que la estancia no declara no cambian')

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
  // S8 acota S5 a los circuitos que las estancias no alimentan: sin declaración
  // de C4 por estancia, su input sigue teniendo la última palabra entera.
  const base = totalPoints([{ type: 'cocina', area: 10, length: 0 }])
  assert.equal(base.totals.C4, 3, 'el mínimo de tabla 2 de la cocina')

  const result = applyPointOverrides(base, { C4: 6 })
  assert.equal(result.totals.C4, 6, 'el número escrito a mano gana, por encima y por debajo')
  assert.equal(result.minimums.C4, 3, 'el «volver al mínimo» vuelve al total de las estancias')
  assert.equal(MAX_POINTS.C2, 20, 'el cap de la tabla 1 no se toca')
  assert.equal(result.requiredCircuits.C4, 2, 'el recuento de circuitos sigue el número efectivo')
  assert.equal(applyPointOverrides(base, {}).totals.C4, 3, 'sin input manda lo declarado por estancia')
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

test('con electrificación elevada la estancia declara además C6 y C7 (S1)', () => {
  for (const type of ROOM_TYPES) {
    for (const circuit of ['C1', 'C6', 'C7']) {
      assert.ok(declarableCircuits(type, 'elevated').includes(circuit), `${type} declara ${circuit} en elevada`)
    }
    assert.equal(declarableCircuits(type, 'elevated').includes('C2'), type !== 'bano', `${type} declara C2 en elevada salvo el baño`)
    assert.equal(declarableCircuits(type, 'elevated').includes('C3'), type === 'cocina', `${type} sigue declarando C3 sólo si es cocina`)
    assert.equal(declarableCircuits(type, 'elevated').includes('C4'), type === 'cocina', `${type} declara C4 sólo si es cocina`)
    assert.equal(declarableCircuits(type, 'elevated').includes('C5'), type === 'bano' || type === 'cocina', `${type} declara C5 si es baño o cocina`)
    for (const circuit of ['C6', 'C7']) {
      assert.equal(declarableCircuits(type, 'basic').includes(circuit), false, `${type} no declara ${circuit} en básica`)
    }
  }

  assert.deepEqual(declarableCircuits('salon', 'elevated'), ['C1', 'C2', 'C6', 'C7'], 'el salón ofrece luz, tomas y sus dos adicionales')
  assert.deepEqual(declarableCircuits('cocina'), ['C1', 'C2', 'C3', 'C4', 'C5'], 'sin grado se comporta como básica')
})

test('la tabla de estancias declara los puntos de luz, C2, C3, C4 y C5 (S1, S4)', () => {
  const panel = read('components/interior-rooms-section.tsx')
  const points = read('lib/housing-points.ts')

  assert.ok(points.includes('export function declarableCircuits'), 'la regla de qué circuito se ofrece vive en el módulo compartido')
  assert.match(panel, /import \{[^}]*declarableCircuits[^}]*\} from '\.\.\/lib\/housing-points\.ts'/, 'la card importa la regla compartida')
  assert.match(panel, /declarableCircuits\(room\.type, grade\)\.includes\(circuit\)/, 'el campo se dibuja sólo en los circuitos que la estancia ofrece')
  // La etiqueta de la estancia es la compartida (S10): con nombre, el nombre; sin él, el tipo numerado.
  assert.ok(panel.includes('${POINT_CIRCUIT_LABELS[circuit]} (${circuit}) · ${label}'), 'cada campo nombra su circuito y su estancia')
  assert.match(panel, /type="number" min="0" step="1" value=\{room\[circuit\] \?\? ''\}/, 'los puntos declarados son un entero no negativo por estancia')
  assert.match(panel, /<RoomPointField room=\{room\} circuit="C1"/, 'la luz se declara en cada estancia')
  assert.match(panel, /<RoomPointField room=\{room\} circuit="C2"/, 'C2 se declara en cada estancia')
  assert.match(panel, /<RoomPointField room=\{room\} circuit="C3"/, 'C3 se ofrece como columna y la regla decide si aparece')
  assert.match(panel, /<RoomPointField room=\{room\} circuit="C4"/, 'C4 se ofrece como columna y la regla decide si aparece')
  assert.match(panel, /<RoomPointField room=\{room\} circuit="C5"/, 'C5 se ofrece como columna y la regla decide si aparece')
})

test('la celda Puntos muestra el desglose mínimo + declarado al pasar el mouse o al enfocar (S4)', () => {
  const panel = read('components/interior-circuits-section.tsx')

  assert.match(panel, /aria-label=\{`Puntos · \$\{circuit\.id\} · \$\{circuit\.name\}`\} type="number" min="0" step="1"/, 'la columna Puntos sigue siendo un único input editable')
  assert.ok(panel.includes('mín. tabla 2 + '), 'el desglose se nombra como en la spec')
  assert.ok(panel.includes(' declarados`}') || panel.includes('declarados`'), 'el desglose dice cuántos son declarados')
  assert.match(panel, /group-hover:not-sr-only/, 'el desglose se ve al pasar el mouse')
  assert.match(panel, /group-focus-within:not-sr-only/, 'y también con el foco del teclado dentro de la celda')
  assert.match(panel, /const pointBreakdown = pointBreakdownFor\(circuit\.id\)/, 'el desglose sale de la regla compartida y sigue el reparto C2 → C7')
})

test('el aviso de declarado por debajo del mínimo se muestra en la fila de su circuito (S3)', () => {
  const panel = read('components/interior-panel.tsx')
  const circuits = read('components/interior-circuits-section.tsx')

  assert.match(panel, /const declaredWarnings = declaredPointsWarnings\(rooms, pointFlags, grade\)/, 'la card arma los avisos con la regla compartida')
  assert.match(circuits, /declaredWarnings\.filter\(warning => warning\.circuit === circuit\.id\)/, 'cada aviso va a la fila de su circuito')
  assert.match(circuits, /role="alert" className="mt-1 flex items-center gap-1 text-\[11px\] leading-4 text-danger"[\s\S]{0,160}warning\.message/, 'el aviso usa el mismo tratamiento que el de sección')
})

test('la ayuda describe los puntos declarados por estancia y el desglose (S4)', () => {
  const help = read('components/help-doc.tsx')

  assert.match(help, /Cada estancia declara, además de su superficie y su longitud, los puntos de luz \(C1\) y de tomas \(C2\)/, 'la ayuda nombra los campos por estancia')
  assert.match(help, /C3, C4 y C5 en la cocina y C5 en el baño/, 'la ayuda dice dónde se ofrecen C3, C4 y C5')
  assert.match(help, /lo declarado sustituye al mínimo de la tabla 2 sólo cuando es mayor/, 'la ayuda explica el máximo con la tabla 2')
  assert.match(help, /mínimo de tabla 2 más lo declarado por encima/, 'la ayuda explica el total del circuito')
  assert.match(help, /desglose .{0,40}al pasar el mouse o al enfocar el campo/, 'la ayuda explica el desglose de la columna Puntos')
  assert.match(help, /menos puntos de los que exige la tabla 2/, 'la ayuda explica el aviso')
})

/** La misma vivienda en elevada: 9.200 W y doce circuitos. */
const elevatedRooms = [
  { id: 'room-0', type: 'salon', area: 24, length: 0, C6: 4, C7: 2 },
  { id: 'room-1', type: 'dormitorio', area: 12, length: 0, C6: 1 },
  { id: 'room-2', type: 'cocina', area: 10, length: 0 },
]

const dwellingWith = (powerW, interior) => ({ ...line, powerW, id: 'dwelling-0-0', kind: 'dwelling', label: 'Vivienda 1', sourceKey: 'housing:0', system: 'single-phase', interior })

test('C6 y C7 no tienen mínimo de tabla 2: lo declarado es todo el total y nunca avisan (S1, S3)', () => {
  const salon = { type: 'salon', area: 20, length: 0, C6: 3, C7: 0 }
  assert.equal(roomPoints(salon).C6, 0, 'la tabla 2 no publica mínimo de C6')
  assert.equal(roomPoints(salon).C7, 0, 'la tabla 2 no publica mínimo de C7')

  assert.deepEqual(declaredRoomPoints(salon, 'elevated'), { C6: 3, C7: 0 }, 'la estancia declara los dos adicionales en elevada')
  const breakdown = roomPointBreakdown(salon, {}, 'elevated')
  assert.deepEqual(breakdown.C6, { minimum: 0, declared: 3, total: 3 }, 'sin mínimo, el declarado es el total')
  assert.deepEqual(breakdown.C7, { minimum: 0, declared: 0, total: 0 }, 'cero declarado es un total de cero')

  assert.deepEqual(declaredPointsWarnings([salon], {}, 'elevated'), [], 'C6 y C7 no pueden quedar por debajo de su mínimo')

  const totals = totalPoints([salon], {}, 'elevated')
  assert.equal(totals.totals.C6, 3, 'el total del circuito es la suma declarada por las estancias')
  assert.equal(totals.totals.C7, 0)
  assert.deepEqual(totals.breakdown.C6, { minimum: 0, declared: 3, total: 3 })
  assert.equal(totals.requiredCircuits.C6, 1, 'tres puntos caben en un C6')
  assert.equal(totals.requiredCircuits.C7, 0, 'sin puntos no hace falta circuito')
  assert.deepEqual(totalPoints([salon], {}, 'basic').totals.C6, 0, 'en básica las estancias no declaran C6')
})

test('los puntos declarados de C6 y C7 llegan a su potencia prevista y a su Ib (S1, S7)', () => {
  const totals = totalPoints(elevatedRooms, {}, 'elevated')
  assert.equal(totals.totals.C6, 5, 'cuatro del salón más uno del dormitorio')
  assert.equal(totals.totals.C7, 2, 'dos del salón')

  const circuits = housingCircuitsFor(9200)
  for (const id of ['C6', 'C7']) {
    const circuit = circuits.find(entry => entry.id === id)
    assert.ok(circuit != null, `${id} es una fila de la elevada`)
    const forecastW = housingCircuitForecastW({ powerPerPointW: circuit.powerPerPointW, points: totals.totals[id], fs: circuit.fs, fu: circuit.fu })
    assert.ok(forecastW > 0, `${id} deja de prever 0 W`)
    assert.ok(housingCircuitIb(forecastW) > 0, `${id} deja de tener Ib 0`)
  }
  assert.equal(housingCircuitsFor(5750).some(circuit => circuit.id === 'C6' || circuit.id === 'C7'), false, 'la básica no lista C6 ni C7')
})

test('una vivienda básica ignora el C6 y el C7 que quedaron declarados (S1, S8)', () => {
  assert.deepEqual(declaredRoomPoints(elevatedRooms[0], 'basic'), {}, 'en básica la estancia no declara los adicionales')
  assert.deepEqual(declaredRoomPoints(elevatedRooms[0], 'elevated'), { C6: 4, C7: 2 }, 'el declarado sigue guardado')

  const basic = totalPoints(elevatedRooms, {}, 'basic')
  assert.equal(basic.totals.C6, 0, 'la declaración vieja de C6 no cuenta')
  assert.equal(basic.totals.C7, 0, 'la declaración vieja de C7 no cuenta')
  assert.deepEqual(basic.breakdown.C6, { minimum: 0, declared: 0, total: 0 })
  assert.deepEqual(totalPoints(elevatedRooms, {}, 'elevated').totals.C6, 5, 'en elevada sí cuenta')
})

test('el ELEC-3, la explicación y la fila del informe cuentan C6 y C7 con el grado (S7, L7)', () => {
  const interior = { ...baseInterior, contractedPowerW: 9200, circuits: 12, rooms: elevatedRooms }

  const document = dwellingDocumentInput({ derivation: dwellingWith(9200, interior), interior })
  const c6 = document.circuits.find(circuit => circuit.id === 'C6')
  const c7 = document.circuits.find(circuit => circuit.id === 'C7')
  assert.ok(c6 != null && c7 != null, 'la hoja de la elevada imprime C6 y C7')
  assert.equal(c6.powerW, 200 * 5 * 0.75 * 0.5, 'C6 prevé sus cinco puntos con P/toma de C1 y sus factores')
  assert.equal(c7.powerW, 3450 * 2 * 0.2 * 0.25, 'C7 prevé sus dos puntos con P/toma de C2 y sus factores')
  assert.equal(document.circuits.find(circuit => circuit.id === 'C6').simultaneitat, 0.75 * 0.5 * 100, 'C6 hereda los factores de C1')

  const basicDocument = dwellingDocumentInput({ derivation: dwellingWith(5750, interior), interior: { ...interior, contractedPowerW: 5750, circuits: 5 } })
  assert.deepEqual(basicDocument.circuits.filter(circuit => circuit.id === 'C6' || circuit.id === 'C7'), [], 'la hoja de la básica no tiene C6 ni C7')

  const rowsOf = explained => explained.points.steps.find(step => step.id === 'points-totals').rows
  const elevatedC6 = rowsOf(explainDwelling({ powerW: 9200, interior })).find(row => row.label.startsWith('C6 · '))
  assert.ok(elevatedC6 != null, 'la explicación de la elevada nombra C6')
  assert.ok(elevatedC6.value.startsWith('5 puntos'), `C6 explica sus cinco puntos, no cero (${elevatedC6.value})`)
  assert.equal(rowsOf(explainDwelling({ powerW: 5750, interior })).some(row => row.label.startsWith('C6 · ')), false, 'la explicación de la básica no lista C6')

  const report = read('lib/load-report-rows.ts')
  assert.match(
    report,
    /applyPointOverrides\(totalPoints\(interior\.rooms \?\? \[\], \{[\s\S]{0,240}?\}, housingGradeFor\(dwelling\.powerW\)\), interior\.pointsOverride\)/,
    'la fila de puntos del informe pasa el grado de la vivienda a totalPoints',
  )
})

test('C6 y C7 viajan en el snapshot y se validan como enteros no negativos (S6)', () => {
  const storage = createMemoryStorage()
  const declaredRooms = [{ id: 'room-0', type: 'salon', area: 24, length: 0, C1: 4, C6: 2, C7: 3 }]
  saveCalculatorInputs(storage, projectInputs([dwellingDerivation({ ...baseInterior, rooms: declaredRooms })]))

  const snapshot = JSON.parse(storage.getItem(CALCULATOR_INPUTS_STORAGE_KEY))
  assert.deepEqual(snapshot.derivations[0].interior.rooms[0], { id: 'room-0', type: 'salon', area: 24, length: 0, C1: 4, C6: 2, C7: 3 }, 'el snapshot guarda C6 y C7')
  const restored = loadCalculatorInputs(storage)
  assert.deepEqual(restored.derivations[0].interior.rooms[0], declaredRooms[0], 'la restauración los lee de vuelta')
  assert.equal(totalPoints(restored.derivations[0].interior.rooms, {}, 'elevated').totals.C6, 2, 'y el total de la elevada los usa')

  const withExtra = points => ({ ...baseInterior, rooms: [{ id: 'room-0', type: 'salon', area: 20, length: 0, ...points }] })
  for (const bad of [-1, 1.5, '2']) {
    for (const key of ['C6', 'C7']) {
      const result = readProjectExport(exportProject(projectInputs([dwellingDerivation(withExtra({ [key]: bad }))])))
      assert.equal(result.ok, false, `${key}: ${JSON.stringify(bad)} no es un número de puntos`)
    }
  }
  for (const key of ['C6', 'C7']) {
    const result = readProjectExport(exportProject(projectInputs([dwellingDerivation(withExtra({ [key]: 0 }))])))
    assert.equal(result.ok, true, `${key}: cero puntos es una declaración válida`)
  }
})

test('el override guardado se ignora mientras la estancia declara y vuelve al desaparecer (S8, L8)', () => {
  const declaring = [{ type: 'salon', area: 24, length: 0, C2: 9 }]
  const withDeclaration = applyPointOverrides(totalPoints(declaring), { C2: 4 })
  assert.equal(withDeclaration.totals.C2, 9, 'mientras la estancia declara, el número guardado no se aplica')
  assert.deepEqual(withDeclaration.overridden, [], 'y no se muestra como declarado')
  assert.equal(withDeclaration.minimums.C2, 9, 'el total de las estancias queda como la referencia del reset')

  const withoutDeclaration = applyPointOverrides(totalPoints([{ type: 'salon', area: 24, length: 0 }]), { C2: 4 })
  assert.equal(withoutDeclaration.totals.C2, 4, 'sin declaraciones por estancia vuelve el número guardado')
  assert.deepEqual(withoutDeclaration.overridden, ['C2'], 'y vuelve a mostrarse como declarado')

  const declaredCircuits = totalPoints(declaring).declaredCircuits
  assert.deepEqual(declaredCircuits, ['C2'], 'el total dice qué circuitos alimentan las estancias')
  assert.deepEqual(totalPoints([{ type: 'salon', area: 24, length: 0 }]).declaredCircuits, [], 'sin declarar no alimenta ninguno')
})

test('el override no se borra al declarar por estancia (S8, L8)', () => {
  const storage = createMemoryStorage()
  const interior = { ...baseInterior, rooms: [{ id: 'room-0', type: 'salon', area: 24, length: 0, C2: 9 }], pointsOverride: { C2: 4 } }
  saveCalculatorInputs(storage, projectInputs([dwellingDerivation(interior)]))

  const snapshot = JSON.parse(storage.getItem(CALCULATOR_INPUTS_STORAGE_KEY))
  assert.deepEqual(snapshot.derivations[0].interior.pointsOverride, { C2: 4 }, 'el override sigue guardado aunque no se aplique')
  const restored = loadCalculatorInputs(storage)
  assert.equal(applyPointOverrides(totalPoints(restored.derivations[0].interior.rooms), restored.derivations[0].interior.pointsOverride).totals.C2, 9, 'mientras la estancia declare, manda la estancia')
  const roomsWithoutDeclaration = restored.derivations[0].interior.rooms.map(room => ({ ...room, C2: undefined }))
  assert.equal(applyPointOverrides(totalPoints(roomsWithoutDeclaration), restored.derivations[0].interior.pointsOverride).totals.C2, 4, 'si la declaración desaparece, vuelve el override intacto')
})

test('la columna Puntos se vuelve etiqueta cuando las estancias alimentan el circuito (S8)', () => {
  const panel = read('components/interior-panel.tsx')
  const circuits = read('components/interior-circuits-section.tsx')

  assert.match(panel, /const declaredByRooms = points\.declaredCircuits/, 'la card lee del módulo compartido qué circuitos declaran las estancias')
  assert.match(circuits, /declaredByRooms(?:Set)?\.(?:includes|has)\(circuit\.id\) \? \(/, 'la celda elige entre etiqueta e input')
  assert.match(circuits, /Puntos declarados por las estancias · \$\{circuit\.id\} · \$\{circuit\.name\}/, 'la etiqueta se anuncia con su circuito y su nombre')
  assert.match(circuits, /aria-label=\{`Puntos · \$\{circuit\.id\} · \$\{circuit\.name\}`\} type="number" min="0" step="1"/, 'los circuitos sin declaraciones conservan el input de siempre')
  assert.match(circuits, /circuit\.baseId === 'C4' \? \(/, 'la rama de C4 sigue intacta')
})

test('la tabla de estancias añade las columnas C6 y C7 sólo con electrificación elevada (S1)', () => {
  const panel = read('components/interior-rooms-section.tsx')

  assert.match(panel, /declarableCircuits\(room\.type, grade\)\.includes\(circuit\)/, 'el campo se dibuja sólo en los circuitos que la estancia ofrece en su grado')
  assert.match(panel, /\{grade === 'elevated' && <TableHead[^>]*>Luz\+ \(C6\)<\/TableHead>\}/, 'la columna C6 sólo aparece en elevada')
  assert.match(panel, /\{grade === 'elevated' && <TableHead[^>]*>Tomas\+ \(C7\)<\/TableHead>\}/, 'la columna C7 sólo aparece en elevada')
  assert.match(panel, /<RoomPointField room=\{room\} circuit="C6" grade=\{grade\}/, 'C6 se declara por estancia en elevada')
  assert.match(panel, /<RoomPointField room=\{room\} circuit="C7" grade=\{grade\}/, 'C7 se declara por estancia en elevada')
  assert.equal((panel.match(/\{grade === 'elevated' && <TableCell/g) ?? []).length, 2, 'las dos celdas de puntos adicionales siguen al grado')
})

test('la ayuda explica C6 y C7 en elevada y la columna Puntos como etiqueta (S1, S8)', () => {
  const help = read('components/help-doc.tsx')

  assert.match(help, /con electrificación elevada la estancia declara además C6 \(iluminación adicional\) y C7 \(tomas adicionales\)/, 'la ayuda dice qué dos circuitos añade la elevada')
  assert.match(help, /en básica esos dos campos no se ofrecen/, 'y que en básica no se ofrecen')
  assert.match(help, /deja de ser un campo editable y pasa a ser una etiqueta con la suma/, 'la ayuda dice que Puntos se vuelve una etiqueta')
  assert.match(help, /el número escrito a mano se conserva guardado y vuelve si desaparece la última declaración/, 'y que el número guardado vuelve al quitar la última declaración')
})

test('la card de estancias agrupa por estancia los mismos avisos de la fila del circuito (S9, L10)', () => {
  const input = [
    { type: 'cocina', area: 8, length: 0, C1: 0, C2: 1 },
    { type: 'salon', area: 24, length: 0 },
    { type: 'bano', area: 4, length: 0, C5: 0 },
  ]
  const circuitWarnings = declaredPointsWarnings(input)
  const byRoom = declaredPointsWarningsByRoom(input)

  assert.equal(circuitWarnings.length, 3, 'dos estancias declaran por debajo del mínimo, una de ellas en dos circuitos')
  assert.deepEqual(byRoom.flatMap(group => group.warnings), circuitWarnings, 'la vista por estancia lleva los mismos avisos, no una copia reescrita')
  assert.deepEqual(byRoom.map(group => group.index), [0, 2], 'cada aviso queda junto a la estancia que lo provoca')
  assert.deepEqual(byRoom.map(group => group.circuits), [['C1', 'C2'], ['C5']], 'la estancia dice qué campos incumplen')
  assert.equal(byRoom[0].label, 'Cocina', 'la entrada nombra la estancia')
  assert.equal(byRoom[0].warnings[1].message, 'Cocina declara 1 punto de C2 y la tabla 2 exige un mínimo de 2.', 'el texto es el de la función compartida, con la estancia nombrada')
  assert.equal(byRoom[1].warnings[0].message, 'Baño declara 0 puntos de C5 y la tabla 2 exige un mínimo de 1.')

  assert.deepEqual(declaredPointsWarningsByRoom(rooms), [], 'una vivienda que cumple no lista nada')
  assert.deepEqual(declaredPointsWarningsByRoom([{ type: 'cocina', area: 8, length: 0, C1: 1, C2: 2, C3: 1 }]), [], 'igual al mínimo no lista nada')
  assert.deepEqual(declaredPointsWarningsByRoom([{ type: 'salon', area: 20, length: 0, C3: 0 }]), [], 'un circuito que la estancia no ofrece no lista nada')
  assert.deepEqual(declaredPointsWarningsByRoom([{ type: 'salon', area: 20, length: 0, C6: 3, C7: 0 }], {}, 'elevated'), [], 'C6 y C7 no tienen mínimo que incumplir')
})

test('la lista de la card y la fila del circuito muestran el mismo aviso, de una sola fuente (S9)', () => {
  const panel = read('components/interior-panel.tsx')
  const rooms = read('components/interior-rooms-section.tsx')
  const circuits = read('components/interior-circuits-section.tsx')
  const interior = `${circuits}\n${rooms}`
  const points = read('lib/housing-points.ts')
  const help = read('components/help-doc.tsx')

  assert.match(panel, /import \{[^}]*declaredPointsWarningsByRoom[^}]*\} from '\.\.\/lib\/housing-points\.ts'/, 'la card importa la vista por estancia del módulo compartido')
  assert.match(panel, /const roomWarnings = declaredPointsWarningsByRoom\(rooms, pointFlags, grade\)/, 'la card de estancias arma su lista con la misma regla que la fila del circuito')
  assert.match(panel, /const declaredWarnings = declaredPointsWarnings\(rooms, pointFlags, grade\)/, 'la fila del circuito sigue leyendo la misma función')
  assert.equal((panel.match(/declara \$\{/g) ?? []).length, 0, 'la card no reescribe el texto del aviso')
  assert.equal((points.match(/declara \$\{declared\}/g) ?? []).length, 1, 'el texto se escribe una sola vez, en el módulo compartido')

  assert.match(rooms, /\{roomWarnings\.map\(group => group\.warnings\.map\(warning => \(/, 'la card lista los avisos agrupados por estancia')
  const listStart = rooms.indexOf('aria-label="Avisos de puntos declarados')
  const roomAlertList = rooms.slice(listStart, rooms.indexOf('</ul>', listStart))
  assert.ok(listStart > 0, 'la card de estancias tiene su lista de avisos')
  assert.match(roomAlertList, /role="alert" className="flex items-start gap-1 text-\[11px\] leading-4 text-danger"/, 'la entrada usa el mismo color de peligro que la fila del circuito')
  assert.match(roomAlertList, /<TriangleAlert className="mt-0\.5 size-3 shrink-0" aria-hidden="true" \/>/, 'y el mismo icono de aviso')
  assert.ok(roomAlertList.includes('{warning.message}'), 'y el mismo texto, sin reescribirlo')
  assert.equal((interior.match(/[^=]\{warning\.message\}/g) ?? []).length, 4, 'el aviso se imprime en la fila del circuito, en el tope de la tabla 1, en la lista de la card y en la descripción del campo')
  assert.equal((interior.match(/TriangleAlert className="mt-0\.5 size-3 shrink-0"/g) ?? []).length >= 2, true, 'los dos lugares comparten el tratamiento de severidad')

  assert.match(help, /ese mismo aviso[\s\S]{0,80}aparece en los dos sitios/, 'la ayuda dice que el aviso está en los dos sitios')
  assert.match(help, /en el card de estancias, junto a la estancia que lo provoca/, 'la ayuda nombra la card de estancias')
  assert.match(help, /y en la fila de ese circuito/, 'la ayuda nombra la fila del circuito')
})

test('el campo que declara por debajo del mínimo se marca inválido y se describe (S9)', () => {
  const panel = read('components/interior-rooms-section.tsx')

  assert.match(panel, /const descriptionId = warning == null \? undefined : `estancia-puntos-aviso-\$\{roomIndex\}-\$\{circuit\}`/, 'la descripción se ata a la estancia y al campo concretos')
  assert.match(panel, /aria-invalid=\{warning == null \? undefined : true\}/, 'sólo el campo que incumple queda inválido')
  assert.match(panel, /aria-describedby=\{descriptionId\}/, 'el campo inválido apunta a su descripción')
  assert.match(panel, /\{warning != null && <span id=\{descriptionId\} className="sr-only">\{warning\.message\}<\/span>\}/, 'la descripción accesible es el mismo aviso compartido')
  assert.match(panel, /<RoomPointField room=\{room\} circuit="C1" grade=\{grade\} roomIndex=\{index\} warning=\{fieldWarning\('C1'\)\}/, 'cada campo recibe el aviso de su propio circuito')

  assert.deepEqual(declaredPointsWarningsByRoom([{ type: 'salon', area: 24, length: 0, C1: 4, C2: 6 }]), [], 'una estancia que cumple no marca ningún campo')
  assert.deepEqual(declaredPointsWarningsByRoom([{ type: 'cocina', area: 8, length: 0, C2: 1 }]).map(group => group.circuits), [['C2']], 'sólo el campo de C2 queda marcado')
})

test('la fila del circuito sigue avisando como antes (S9, PRESERVE)', () => {
  const panel = read('components/interior-circuits-section.tsx')

  assert.match(panel, /const circuitPointWarnings = declaredWarnings\.filter\(warning => warning\.circuit === circuit\.id\)/, 'la fila del circuito no se movió')
  assert.match(panel, /\{circuitPointWarnings\.map\(warning => \(\s*<p key=\{warning\.message\} role="alert" className="mt-1 flex items-center gap-1 text-\[11px\] leading-4 text-danger">\s*<TriangleAlert className="mt-0\.5 size-3 shrink-0" aria-hidden="true" \/>\s*\{warning\.message\}/, 'el aviso de la fila del circuito conserva su marca y su texto')
})
