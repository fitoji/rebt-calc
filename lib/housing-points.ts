import { HOUSING_CIRCUITS, HOUSING_POINT_RULES } from './normative-tables.ts'

/**
 * Puntos de utilización mínimos de una vivienda, ITC-BT-25 §4 (tabla 2).
 *
 * The rooms are the project's own measurements; the minimums are the
 * instruction's, per room type and surface. The result is the number of points
 * of each circuit the dwelling needs, which then feeds the circuit count.
 */

export type RoomType = 'acceso' | 'vestibulo' | 'salon' | 'dormitorio' | 'bano' | 'pasillo' | 'cocina' | 'terraza' | 'garaje'
export type Grade = 'basic' | 'elevated'
export type PointCircuitId = 'C1' | 'C2' | 'C3' | 'C4' | 'C5' | 'C6' | 'C7' | 'C8' | 'C9' | 'C10' | 'C11' | 'C12' | 'C13'

export const ROOM_TYPES: RoomType[] = Object.keys(HOUSING_POINT_RULES) as RoomType[]

export const ROOM_LABELS: Record<RoomType, string> = {
  acceso: 'Acceso',
  vestibulo: 'Vestíbulo',
  salon: 'Salón',
  dormitorio: 'Dormitorio',
  bano: 'Baño',
  pasillo: 'Pasillo o distribuidor',
  cocina: 'Cocina',
  terraza: 'Terraza o vestidor',
  garaje: 'Garaje unifamiliar',
}

/** Longitud máxima del nombre opcional de una estancia (S10). */
export const ROOM_NAME_MAX_LENGTH = 40

/**
 * Nombre declarado de una estancia: recortado, o `null` cuando no lo lleva.
 *
 * El nombre en blanco no nombra nada: se lee igual que una estancia sin nombre,
 * así que el grupo al que pertenece sigue numerándose (S10).
 */
export function roomName(room?: { nombre?: unknown }): string | null {
  const raw = typeof room?.nombre === 'string' ? room.nombre.trim() : ''
  return raw === '' ? null : raw
}

/**
 * Etiqueta de cada estancia, en el mismo orden en que llegan: la única fuente de
 * cómo se nombra una estancia en la app (S10).
 *
 * La usan el aviso de puntos declarados, la tabla de estancias y el informe de
 * estancias, así que dos estancias del mismo tipo no pueden producir avisos ni
 * filas idénticas.
 *
 * Reglas:
 *  - con nombre, la estancia se llama así: el nombre manda sobre la numeración.
 *  - sin nombre, se usa la etiqueta de su tipo (tabla 2).
 *  - si hay más de una estancia de ese tipo, la estancia sin nombre añade la
 *    posición que ocupa dentro del grupo: «Baño 1», «Baño 2».
 *  - la posición se cuenta sobre el grupo completo, nombradas incluidas, así que
 *    poner un nombre no renumera a las demás: la que era «Baño 2» sigue siéndolo.
 *  - un grupo mixto queda determinista por esa misma regla: las nombradas muestran
 *    su nombre y las demás su tipo con la posición que ocupan en el grupo.
 */
export function roomLabels(rooms?: Array<{ type: string, nombre?: unknown }>): string[] {
  const list = rooms ?? []
  /** Cuántas estancias de cada tipo hay: sin compañía no hace falta numerar. */
  const groupSize = new Map<string, number>()
  for (const room of list) groupSize.set(room.type, (groupSize.get(room.type) ?? 0) + 1)
  /** Posición de cada estancia dentro de su tipo, nombradas incluidas. */
  const position = new Map<string, number>()
  return list.map(room => {
    const ordinal = (position.get(room.type) ?? 0) + 1
    position.set(room.type, ordinal)
    const name = roomName(room)
    if (name != null) return name
    const base = ROOM_LABELS[room.type as RoomType] ?? String(room.type)
    return (groupSize.get(room.type) ?? 0) > 1 ? `${base} ${ordinal}` : base
  })
}

export const POINT_CIRCUITS: PointCircuitId[] = ['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7', 'C8', 'C9', 'C10', 'C11', 'C12', 'C13']

export const POINT_CIRCUIT_LABELS: Record<string, string> = {
  C1: 'Puntos de luz',
  C2: 'Tomas de uso general',
  C3: 'Cocina y horno',
  C4: 'Lavadora, lavavajillas y termo',
  C5: 'Baño y cuarto de cocina',
  C8: 'Calefacción',
  C9: 'Aire acondicionado',
  C6: 'Adicional de iluminación',
  C7: 'Adicional de tomas de uso general',
  C10: 'Secadora',
  C11: 'Automatización, gestión técnica y seguridad',
  C12: 'Adicional de cocina',
  C13: 'Recarga del vehículo eléctrico',
}

/** Maximum points each circuit admits, from table 1. Null means no fixed cap. */
export const MAX_POINTS: Record<string, number | null> = {
  ...Object.fromEntries(Object.entries(HOUSING_CIRCUITS).map(([id, circuit]): [string, number | null] => [id, circuit.maxPoints])),
  C6: HOUSING_CIRCUITS.C1.maxPoints,
  C7: HOUSING_CIRCUITS.C2.maxPoints,
  C12: null,
}

/**
 * Circuits a room can declare on top of its table 2 minimum. C1 is offered in
 * every room type and C2 in every room except the bathroom: the ITC-BT-25 §2.3.1
 * assigns bathroom sockets to C5, so a bathroom cannot declare C2. C3 and C4
 * are kitchen-only (kitchen and oven; washing machine, dishwasher and electric
 * water heater). C5 serves both the bathroom and the kitchen auxiliary sockets:
 * §2.3.1 names the bathroom sockets and the kitchen worktop bases for C5, and
 * table 2 gives kitchens three of them. C6 (additional lighting) and C7
 * (additional sockets) are offered in every room type, but only with elevated
 * electrification: in basic those circuits do not exist (S1).
 */
export const DECLARED_POINT_CIRCUITS: string[] = ['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7']

/** Room types each declared circuit is offered in. */
const DECLARED_CIRCUIT_ROOM_TYPES: Record<string, readonly string[] | undefined> = { C3: ['cocina'], C4: ['cocina'], C5: ['bano', 'cocina'], C6: ROOM_TYPES, C7: ROOM_TYPES }

/** Room types where a generally allowed circuit is never offered. */
const DECLARED_CIRCUIT_EXCLUDED_ROOM_TYPES: Record<string, readonly string[] | undefined> = { C2: ['bano'] }

/** Declared circuits that only exist with elevated electrification (S1). */
const ELEVATED_DECLARED_CIRCUITS = ['C6', 'C7']

/**
 * Declared circuits a room type offers. The card draws its inputs from this
 * rule, so a declaration can never show up in a room the instruction excludes,
 * and in basic electrification C6 and C7 are never offered.
 */
export function declarableCircuits(roomType?: string, grade: Grade = 'basic'): string[] {
  const elevated = grade === 'elevated'
  return DECLARED_POINT_CIRCUITS.filter(circuit => {
    if (!elevated && ELEVATED_DECLARED_CIRCUITS.includes(circuit)) return false
    const excluded = DECLARED_CIRCUIT_EXCLUDED_ROOM_TYPES[circuit]
    if (excluded != null && excluded.includes(roomType as string)) return false
    const roomTypes = DECLARED_CIRCUIT_ROOM_TYPES[circuit]
    return roomTypes == null || roomTypes.includes(roomType as string)
  })
}

export interface Room {
  type: string
  area: number
  length: number
  nombre?: string
  C1?: number
  C2?: number
  C3?: number
  C4?: number
  C5?: number
  C6?: number
  C7?: number
}

export interface PointFlags {
  hasHeating: boolean
  hasCooling: boolean
  hasDryer: boolean
  hasIrve: boolean
}

export interface PointBreakdown {
  minimum: number
  declared: number
  total: number
}

export interface PointTotals {
  totals: Record<string, number>
  breakdown: Record<string, PointBreakdown>
  declaredCircuits: string[]
  requiredCircuits: Record<string, number>
  totalPoints: number
}

export interface DeclaredPointWarning {
  room: string
  label: string
  circuit: string
  minimum: number
  declared: number
  message: string
}

export interface RoomPointWarningsGroup {
  index: number
  room: string
  label: string
  circuits: string[]
  warnings: DeclaredPointWarning[]
}

export interface PointLimitWarning {
  circuit: string
  total: number
  max: number
  message: string
}

export interface PointOverrideResult {
  totals: Record<string, number>
  rawTotals: Record<string, number>
  minimums: Record<string, number>
  requiredCircuits: Record<string, number>
  totalPoints: number
  overridden: string[]
}

type AreaPointRule = { above10: number, otherwise: number }
type PerM2PointRule = { perM2: number, minimum: number }
type PerMPointRule = { perM: number, minimum: number }
type AboveMPointRule = { aboveM: number, above: number, otherwise: number }
type FixedPointRule = { fixed: number }
type PointRule = number | AreaPointRule | PerM2PointRule | PerMPointRule | AboveMPointRule | FixedPointRule

const POINT_RULES: Record<string, Record<string, PointRule> | undefined> = HOUSING_POINT_RULES

const empty = (): Record<string, number> => ({ C1: 0, C2: 0, C3: 0, C4: 0, C5: 0, C6: 0, C7: 0, C8: 0, C9: 0, C10: 0, C11: 0, C12: 0, C13: 0 })

const up = (value: number): number => Math.max(1, Math.ceil(value))

/**
 * Minimum points of one room, ITC-BT-25 table 2.
 */
export function roomPoints(room: Room, flags: Partial<PointFlags> = {}): Record<string, number> {
  const points = empty()
  const area = Math.max(0, room.area || 0)
  const length = Math.max(0, room.length || 0)
  const heating = flags.hasHeating === true
  const cooling = flags.hasCooling === true

  const rules = POINT_RULES[room.type]
  if (rules == null) return points
  const roomRule = <T extends PointRule>(circuit: string): T => rules[circuit] as T
  const areaRule = (rule: AreaPointRule): number => area > 10 ? rule.above10 : rule.otherwise

  switch (room.type) {
    case 'acceso':
      points.C1 = roomRule<number>('C1')
      break
    case 'vestibulo':
      points.C1 = roomRule<number>('C1')
      points.C2 = roomRule<number>('C2')
      break
    case 'salon':
      points.C1 = areaRule(roomRule<AreaPointRule>('C1'))
      points.C2 = Math.max(roomRule<PerM2PointRule>('C2').minimum, Math.ceil(area / roomRule<PerM2PointRule>('C2').perM2))
      if (heating) points.C8 = areaRule(roomRule<AreaPointRule>('C8'))
      if (cooling) points.C9 = areaRule(roomRule<AreaPointRule>('C9'))
      break
    case 'dormitorio':
      points.C1 = areaRule(roomRule<AreaPointRule>('C1'))
      points.C2 = Math.max(roomRule<PerM2PointRule>('C2').minimum, Math.ceil(area / roomRule<PerM2PointRule>('C2').perM2))
      if (heating) points.C8 = roomRule<FixedPointRule>('C8').fixed
      if (cooling) points.C9 = roomRule<FixedPointRule>('C9').fixed
      break
    case 'bano':
      points.C1 = roomRule<number>('C1')
      points.C5 = roomRule<number>('C5')
      if (heating) points.C8 = roomRule<FixedPointRule>('C8').fixed
      break
    case 'pasillo':
      points.C1 = length > 0 ? up(length / roomRule<PerMPointRule>('C1').perM) : roomRule<PerMPointRule>('C1').minimum
      points.C2 = length > roomRule<AboveMPointRule>('C2').aboveM ? roomRule<AboveMPointRule>('C2').above : roomRule<AboveMPointRule>('C2').otherwise
      break
    case 'cocina':
      points.C1 = areaRule(roomRule<AreaPointRule>('C1'))
      for (const circuit of ['C2', 'C3', 'C4', 'C5'] as const) points[circuit] = roomRule<number>(circuit)
      if (heating) points.C8 = roomRule<FixedPointRule>('C8').fixed
      if (flags.hasDryer === true) points.C10 = roomRule<FixedPointRule>('C10').fixed
      break
    case 'terraza':
      points.C1 = areaRule(roomRule<AreaPointRule>('C1'))
      break
    case 'garaje':
      points.C1 = areaRule(roomRule<AreaPointRule>('C1'))
      points.C2 = areaRule(roomRule<AreaPointRule>('C2'))
      if (flags.hasIrve === true) points.C13 = roomRule<FixedPointRule>('C13').fixed
      break
    default:
      break
  }

  return points
}

/** Additional circuits offer the candidate rooms of their base circuit. */
const SUGGESTION_BASE_CIRCUITS: Record<string, string> = { C6: 'C1', C7: 'C2' }

/**
 * Longest declared room length among the rooms that can feed a circuit.
 *
 * Only a suggestion: table 2 gives room length a meaning for corridors, not
 * for kitchens or bathrooms, and the real circuit length is the cable route
 * from the panel to the furthest point of use. Nothing is written here.
 */
export function suggestedLengthFor(rooms: Room[], circuitId: string, grade: Grade = 'basic', c12Base: string | null = null): { length: number, roomIndex: number } | null {
  const base = circuitId.startsWith('C4.')
    ? 'C4'
    : circuitId === 'C12'
      ? c12Base
      : (SUGGESTION_BASE_CIRCUITS[circuitId] ?? circuitId)
  if (base == null) return null
  let best: { length: number, roomIndex: number } | null = null
  for (const [roomIndex, room] of (rooms ?? []).entries()) {
    const length = Number(room?.length)
    if (!Number.isFinite(length) || length <= 0) continue
    const declarableCircuitSet = new Set(declarableCircuits(room?.type, grade))
    if (!declarableCircuitSet.has(base)) continue
    if (best == null || length > best.length) best = { length, roomIndex }
  }
  return best
}

/**
 * Points a room declares, per circuit.
 *
 * Only the circuits the room type offers in its grade are read (S1), and only
 * whole, non-negative numbers: an impossible value is treated as not declared,
 * so the table 2 minimum always has a floor to fall back on. A saved room
 * without the fields declares nothing and keeps counting only its minimum (S6),
 * and a C6 or C7 declaration that survives a change to basic electrification is
 * simply not read: those circuits do not exist there.
 */
export function declaredRoomPoints(room: Room, grade: Grade = 'basic'): Record<string, number> {
  const declared: Record<string, number> = {}
  for (const circuit of declarableCircuits(room?.type, grade)) {
    const value = (room as unknown as Record<string, unknown> | null | undefined)?.[circuit]
    if (typeof value === 'number' && Number.isInteger(value) && value >= 0) declared[circuit] = value
  }
  return declared
}

/**
 * Circuits the rooms feed: every circuit at least one room declares (S8). It is
 * the list the Puntos column reads to become a label, and the list that makes
 * the manual override step aside.
 */
export function circuitsDeclaredByRooms(rooms: Room[], grade: Grade = 'basic'): string[] {
  const declared = new Set<string>()
  for (const room of rooms ?? []) {
    for (const circuit of Object.keys(declaredRoomPoints(room, grade))) declared.add(circuit)
  }
  return POINT_CIRCUITS.filter(circuit => declared.has(circuit))
}

/**
 * Points one room really installs, per circuit.
 *
 * The table 2 minimum is the floor: the room declares how many points it has,
 * and the declaration replaces the minimum only when it is above it (S2). A
 * lower declaration never subtracts points — it warns, see
 * `declaredPointsWarnings` — because the instruction's minimum is a requirement.
 */
export function roomEffectivePoints(room: Room, flags: Partial<PointFlags> = {}, grade: Grade = 'basic'): Record<string, number> {
  const minimum = roomPoints(room, flags)
  const points = { ...minimum }
  for (const [circuit, declared] of Object.entries(declaredRoomPoints(room, grade))) {
    points[circuit] = Math.max(minimum[circuit] ?? 0, declared)
  }
  return points
}

/**
 * Per-circuit breakdown of one room: the table 2 minimum, the declared surplus
 * and the total the room installs, where `total = minimum + declared` (S4).
 */
export function roomPointBreakdown(room: Room, flags: Partial<PointFlags> = {}, grade: Grade = 'basic'): Record<string, PointBreakdown> {
  const minimum = roomPoints(room, flags)
  const declared = declaredRoomPoints(room, grade)
  const breakdown: Record<string, PointBreakdown> = {}
  for (const circuit of POINT_CIRCUITS) {
    const floor = minimum[circuit] ?? 0
    const value = declared[circuit] ?? 0
    breakdown[circuit] = { minimum: floor, declared: Math.max(0, value - floor), total: Math.max(floor, value) }
  }
  return breakdown
}

/**
 * Rooms that declare fewer points than table 2 requires for one circuit.
 *
 * Same mechanism as `sectionOverrideWarning`: the rule lives in the module that
 * owns the numbers and the card only renders the message. The declared value
 * never lowers the total (S2); this warning is how the project notices that it
 * declared something the instruction does not allow (S3). The room is named
 * with `roomLabels`, so two rooms of the same type never produce the same line
 * (S10).
 */
export function declaredPointsWarnings(rooms: Room[], flags: Partial<PointFlags> = {}, grade: Grade = 'basic'): DeclaredPointWarning[] {
  const list = rooms ?? []
  const labels = roomLabels(list)
  return list.flatMap((room, index) => roomWarnings(room, labels[index], flags, grade))
}

/**
 * Warnings one room provokes, named with the label that identifies it (S10).
 *
 * The label arrives already resolved by `roomLabels`, so a warning never has to
 * know how many rooms of its type the dwelling has: the numbering is decided
 * once, over the whole list.
 */
function roomWarnings(room: Room, label: string, flags: Partial<PointFlags> = {}, grade: Grade = 'basic'): DeclaredPointWarning[] {
  const minimum = roomPoints(room, flags)
  const warnings: DeclaredPointWarning[] = []
  for (const [circuit, declared] of Object.entries(declaredRoomPoints(room, grade))) {
    const required = minimum[circuit] ?? 0
    if (declared >= required) continue
    warnings.push({
      room: room.type,
      label,
      circuit,
      minimum: required,
      declared,
      message: `${label} declara ${declared} ${declared === 1 ? 'punto' : 'puntos'} de ${circuit} y la tabla 2 exige un mínimo de ${required}.`,
    })
  }
  return warnings
}

/**
 * The same warnings as `declaredPointsWarnings`, grouped by the room that
 * provokes them (S9).
 *
 * This is the per-room view the estancias card renders: it does not restate,
 * shorten or reinterpret the message, it carries the very objects the circuit
 * row renders, so the two alerts cannot diverge (L10). `index` is the position
 * of the room in the list the card draws, which is how a row finds its own
 * warnings; `circuits` names the fields that miss their minimum, so the row can
 * mark exactly those inputs as invalid. `label` is the room's label (S10), the
 * same the circuit row's warning carries, so the two alerts name the room alike.
 */
export function declaredPointsWarningsByRoom(rooms: Room[], flags: Partial<PointFlags> = {}, grade: Grade = 'basic'): RoomPointWarningsGroup[] {
  const list = rooms ?? []
  const labels = roomLabels(list)
  const groups: RoomPointWarningsGroup[] = []
  list.forEach((room, index) => {
    const warnings = roomWarnings(room, labels[index], flags, grade)
    if (warnings.length === 0) return
    groups.push({
      index,
      room: warnings[0].room,
      label: warnings[0].label,
      circuits: warnings.map(warning => warning.circuit),
      warnings,
    })
  })
  return groups
}

/**
 * Totals per circuit and the circuits each count requires.
 *
 * Each room contributes the points it really installs, so a circuit total is
 * the table 2 minimum of its rooms plus what they declared above it (S2).
 * `breakdown` carries that split per circuit for the Puntos column (S4), and
 * `declaredCircuits` names the circuits the rooms feed, so the card can turn
 * their Puntos cell into a label (S8).
 */
export function totalPoints(rooms: Room[], flags: Partial<PointFlags> = {}, grade: Grade = 'basic'): PointTotals {
  const totals = empty()
  const breakdown: Record<string, PointBreakdown> = Object.fromEntries(POINT_CIRCUITS.map((circuit): [string, PointBreakdown] => [circuit, { minimum: 0, declared: 0, total: 0 }]))
  for (const room of rooms ?? []) {
    const roomBreakdown = roomPointBreakdown(room, flags, grade)
    for (const circuit of POINT_CIRCUITS) {
      totals[circuit] += roomBreakdown[circuit].total
      breakdown[circuit].minimum += roomBreakdown[circuit].minimum
      breakdown[circuit].declared += roomBreakdown[circuit].declared
      breakdown[circuit].total += roomBreakdown[circuit].total
    }
  }

  return {
    totals,
    breakdown,
    declaredCircuits: circuitsDeclaredByRooms(rooms, grade),
    ...countsFor(totals),
  }
}

/**
 * Circuits each count needs, from the table 1 cap. The only rule the point
 * counts use: totalPoints and the project overrides share it, so editing a
 * number and recomputing the minimum can never disagree.
 */
function countsFor(totals: Record<string, number>): { requiredCircuits: Record<string, number>, totalPoints: number } {
  const requiredCircuits: Record<string, number> = {}
  for (const circuit of POINT_CIRCUITS) {
    const max = MAX_POINTS[circuit]
    requiredCircuits[circuit] = max == null ? 0 : Math.ceil(totals[circuit] / max)
  }

  return {
    requiredCircuits,
    totalPoints: POINT_CIRCUITS.reduce((sum, circuit) => sum + totals[circuit], 0),
  }
}

/**
 * Circuits whose declared total exceeds the table 1 limit.
 *
 * The cap is never rewritten here: `MAX_POINTS` already reads it from table 1,
 * the same table that decides how many circuits the points need. A total above
 * the cap means the circuit has to be split (ITC-BT-25 §3), so the warning is
 * returned with the circuit id and the limit for the row that caused it.
 */
export function pointLimitWarnings(totals: Record<string, number | null | undefined>): PointLimitWarning[] {
  return POINT_CIRCUITS.filter(circuit => {
    const max = MAX_POINTS[circuit]
    const total = totals?.[circuit]
    return max != null && typeof total === 'number' && total > max
  }).map(circuit => {
    const max = MAX_POINTS[circuit]!
    const total = totals[circuit]!
    return {
      circuit,
      total,
      max,
      message: `${total} puntos declarados en ${circuit}; el máximo de la tabla 1 de la ITC-BT-25 es ${max}.`,
    }
  })
}

/** Basic circuit → its natural additional circuit, both from table 1. */
const ADDITIONAL_CIRCUITS: Record<string, string> = { C1: 'C6', C2: 'C7' }

/**
 * Points above a basic circuit's table 1 cap are counted in its additional
 * circuit: C1 overflow goes to C6 and C2 overflow to C7 (ITC-BT-25 §2.3.2).
 *
 * The input totals are left untouched in `rawTotals`: the grade warning is
 * raised from the undistributed count, while the table and the documents use
 * the distributed one. The redistribution is idempotent and keeps the sum.
 */
export function overflowToAdditional(totals: Record<string, number>): Record<string, number> {
  const caps: Record<string, number | null> = MAX_POINTS
  let distributed: Record<string, number> = { ...(totals ?? {}) }
  for (const [base, additional] of Object.entries(ADDITIONAL_CIRCUITS)) {
    const max = caps[base]
    const points = distributed[base]
    if (max == null || typeof points !== 'number' || !Number.isFinite(points) || points <= max) continue
    distributed = {
      ...distributed,
      [base]: max,
      [additional]: (distributed[additional] ?? 0) + (points - max),
    }
  }
  return distributed
}

/**
 * Points the project really installs, per circuit.
 *
 * The minimum of table 2 is a floor, not a design decision: the project states
 * how many points each circuit carries. An entry replaces the computed minimum
 * of its circuit; a circuit without an entry keeps the minimum of the rooms.
 * Only whole, non-negative numbers are accepted, an invalid entry is ignored
 * instead of flooring the count, and the cap of table 1 (`MAX_POINTS`) is never
 * edited here: it only decides how many circuits the points need.
 *
 * A circuit the rooms feed keeps the points the rooms install (S8): the stored
 * entry is not deleted, it is simply not applied or shown while the estancias
 * declare, so it comes back untouched when the last declaration disappears.
 */
export function applyPointOverrides(points: { totals: Record<string, number>, declaredCircuits?: string[], requiredCircuits: Record<string, number>, totalPoints: number }, pointsOverride: Record<string, number> | null | undefined = {}): PointOverrideResult {
  const source = pointsOverride != null && typeof pointsOverride === 'object' ? pointsOverride : {}
  const minimums = { ...empty(), ...(points?.totals ?? {}) }
  const totals = { ...minimums }
  const fedByRooms = new Set(points?.declaredCircuits ?? [])
  const overridden: string[] = []

  for (const circuit of POINT_CIRCUITS) {
    if (fedByRooms.has(circuit)) continue
    if (!Object.prototype.hasOwnProperty.call(source, circuit)) continue
    const value = source[circuit]
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) continue
    totals[circuit] = value
    overridden.push(circuit)
  }

  const rawTotals = { ...totals }
  const distributed = overflowToAdditional(totals)
  return {
    totals: distributed,
    rawTotals,
    minimums,
    overridden,
    ...countsFor(distributed),
  }
}
