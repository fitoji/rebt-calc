import { ASSEMBLIES, CABINETS, FLOOR_LOCATIONS, PLACEMENTS, isDefaultMeterCenter } from './meter-center.ts'
import type { Assembly, Cabinet, FloorLocation, MeterCenter, Placement } from './meter-center.ts'
import { DEFAULT_DOCUMENTATION, normalizeDocumentation } from './project-documentation.ts'
import type { Documentation } from './project-documentation.ts'
import { readCalculationSettings } from './calculation-settings.ts'
import { HOUSING_POWER_STEPS } from './normative-tables.ts'
import { isInteriorConductor } from './interior-conductors.ts'
import type { InteriorConductor } from './interior-conductors.ts'
import { C4_MODES, C4_PAIRS, C12_BASE_IDS } from './housing-circuits.ts'
import { DIFFERENTIAL_TYPES } from './differentials.ts'
import type { DifferentialType } from './differentials.ts'
import { ROOM_NAME_MAX_LENGTH } from './housing-points.ts'
import { migrateProjectInputs } from './project-model.ts'

export const CALCULATOR_SNAPSHOT_VERSION = 6

export const CALCULATOR_INPUTS_STORAGE_KEY = 'electrocalc-inputs:v1'

const PROJECT_INFO_STORAGE_KEY = 'electrocalc-project-info'

/** Marca de «proyecto vaciado a propósito»: distingue Limpiar de una primera visita. */
export const NEW_PROJECT_STORAGE_KEY = 'electrocalc-new-project'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

/** A power or a count that cannot go below zero. */
function nonNegative(value: unknown): number {
  return isFiniteNumber(value) && value > 0 ? value : 0
}

/**
 * Nombre propio opcional de una unidad: el mismo tope que el nombre de una
 * estancia. Una fila guardada antes de los nombres no lo lleva, y una que los
 * lleva puede dejarlo en blanco sin perder su hueco.
 */
function isOptionalUnitName(value: unknown): boolean {
  return value === undefined || isRoomName(value)
}

/**
 * Nombres de las viviendas de una fila agrupada: una lista con un hueco por
 * vivienda. El hueco vacío es una vivienda sin nombre, y la lista puede ser más
 * larga que `homes` mientras el grupo está reducido.
 */
function isOptionalDwellingNames(value: unknown): boolean {
  return value === undefined || (Array.isArray(value) && value.every(isRoomName))
}

/**
 * Los nombres son metadato descriptivo, así que al leer un proyecto uno
 * inservible se queda en «sin nombre» en vez de descartar el proyecto entero:
 * un nombre roto no puede borrar la previsión de nadie, igual que un id de fila
 * inservible. La importación sí los rechaza, porque ahí el archivo se juzga
 * entero antes de tocar nada.
 */
function readDwellingNames(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined
  return (value as unknown[]).map(name => typeof name === 'string' ? name : '')
}

/**
 * Copia del proyecto con los nombres ya reducidos a texto válido: un nombre
 * inservible se lee como «sin nombre» y nunca descarta el proyecto guardado.
 * La importación no pasa por aquí —juzga el archivo tal como llegó y lo rechaza
 * con un mensaje—, pero una instantánea guardada es lo único que hay del
 * proyecto de alguien, y perderla por un nombre no tiene vuelta atrás.
 */
function sanitizeUnitNames<T extends object>(snapshot: T): T {
  if (!isRecord(snapshot)) return snapshot
  const housing = Array.isArray(snapshot.housing)
    ? (snapshot.housing as unknown[]).map((row: unknown) => isRecord(row) && 'dwellingNames' in row
      ? { ...row, dwellingNames: readDwellingNames(row.dwellingNames) }
      : row)
    : snapshot.housing
  const locals = Array.isArray(snapshot.locals)
    ? (snapshot.locals as unknown[]).map((row: unknown) => isRecord(row) && 'customName' in row && typeof row.customName !== 'string'
      ? { ...row, customName: undefined }
      : row)
    : snapshot.locals
  return { ...snapshot, housing, locals } as T
}

/**
 * El id de una fila de previsión nunca descarta el proyecto: una fila guardada
 * antes de S1 no lo lleva, y una que traiga un id inservible (`42`, `""`, `null`)
 * recibe uno nuevo en la migración. Rechazarla hacía que la app leyera «no hay
 * proyecto guardado» y el efecto de guardado escribiera el edificio de ejemplo
 * encima del snapshot.
 */
function isHousingRow(value: unknown): value is HousingRow {
  return isRecord(value)
    && (value.level === 'Básica' || value.level === 'Elevada')
    && isFiniteNumber(value.power)
    && Number.isInteger(value.homes)
    && (value.homes as number) >= 0
    && isFiniteNumber(value.area)
    && value.area >= 0
}

/**
 * Surface per dwelling is an informative field, so a missing or malformed
 * value never discards the project.
 */
function housingSurface(row: { area?: unknown }): number {
  return isFiniteNumber(row.area) && row.area >= 0 ? row.area : 0
}

function isLocalRow(value: unknown): value is LocalRow {
  return isRecord(value)
    && typeof value.name === 'string'
    && (value.type === 'Comercial/oficina' || value.type === 'Industria')
    && isFiniteNumber(value.area)
    && isFiniteNumber(value.real)
}

function isGarageRow(value: unknown): value is GarageRow {
  return isRecord(value)
    && typeof value.name === 'string'
    && (value.ventilation === 'Forzada' || value.ventilation === 'Natural')
    && isFiniteNumber(value.area)
    && isFiniteNumber(value.plazas)
    && value.plazas >= 0
}

/**
 * Parking spaces are an informative count (ITC-BT-10 §5.2 needs them for the
 * EV minimum), so a missing or malformed value never discards the project.
 */
function garageParkingSpaces(row: { plazas?: unknown }): number {
  return isFiniteNumber(row.plazas) && row.plazas >= 0 ? row.plazas : 0
}

function isElevatorRow(value: unknown): value is ElevatorRow {
  return isRecord(value)
    && typeof value.name === 'string'
    && /^ITA-[1-6]$/.test(String(value.ita))
    && isFiniteNumber(value.power)
    && (value.unit === 'W' || value.unit === 'CV')
}

function isMotorRow(value: unknown): value is MotorRow {
  return isRecord(value)
    && typeof value.name === 'string'
    && isFiniteNumber(value.power)
    && (value.unit === 'W' || value.unit === 'CV')
}

function isOtherLoadRow(value: unknown): value is OtherLoadRow {
  return isRecord(value)
    && typeof value.name === 'string'
    && isFiniteNumber(value.power)
}

function isLightingRow(value: unknown): value is LightingRow {
  return isRecord(value)
    && ['portal', 'stair', 'known'].includes(String(value.id))
    && (value.lamp === 'Incandescencia' || value.lamp === 'Fluorescencia/LED')
    && isFiniteNumber(value.area)
    && isFiniteNumber(value.power)
}

const INSTALLATION_TYPES = ['centralized', 'partial', 'single-user']
const LINE_METHODS = ['A1', 'A2', 'B1', 'B2', 'C', 'E', 'F']
const LINE_LAYOUTS = ['embedded', 'single-layer-wall', 'single-layer-ceiling', 'perforated-tray', 'ladder-tray', 'tubes-air']

/**
 * The meter centre is optional project data: a malformed block is dropped on
 * load, and an imported file with a malformed one is rejected as a whole.
 */
function isMeterCenter(value: unknown): value is Record<string, unknown> {
  if (!isRecord(value)) return false
  const assembly = ASSEMBLIES.includes(value.assembly as Assembly)
    || value.enclosure === 'local' || value.enclosure === 'armario'

  return PLACEMENTS.includes(value.placement as Placement)
    && (value.meters == null || (Number.isInteger(value.meters) && (value.meters as number) >= 0))
    && Number.isInteger(value.concentrations)
    && (value.concentrations as number) >= 1
    && assembly
    && (value.cabinet == null || CABINETS.includes(value.cabinet as Cabinet))
    && FLOOR_LOCATIONS.includes(value.floor as FloorLocation)
    && Number.isInteger(value.buildingFloors)
    && (value.buildingFloors as number) >= 1
    && [160, 250].includes(value.mainSwitchA as number)
    && typeof value.hasMando === 'boolean'
    && typeof value.hasTelecom === 'boolean'
    && (value.exterior == null || typeof value.exterior === 'boolean')
}

/**
 * Normalises the centre, including the `enclosure` field saved by the first
 * version of this block, so a project opened mid-change does not lose its room
 * or cabinet choice.
 */
function readMeterCenter(value: Record<string, unknown>): MeterCenter {
  const { enclosure, ...rest } = value as Record<string, unknown> & { enclosure?: string }
  const assembly = ASSEMBLIES.includes(value.assembly as Assembly)
    ? value.assembly as Assembly
    : (enclosure === 'armario' ? 'armario' : 'local')

  return {
    ...rest,
    assembly,
    cabinet: CABINETS.includes(value.cabinet as Cabinet) ? value.cabinet as Cabinet : 'adosado',
    exterior: value.exterior ?? false,
  } as MeterCenter
}

/**
 * Documentation data (ITC-BT-04 criteria) is optional project data: it travels
 * with the load forecast but never feeds P1–P5, so a malformed block is
 * normalised field by field instead of discarding the project.
 */
function isDefaultDocumentation(value: unknown): boolean {
  const documentation = normalizeDocumentation(value)
  return Object.entries(DEFAULT_DOCUMENTATION).every(([key, defaultValue]) => documentation[key as keyof Documentation] === defaultValue)
}

function isLineState(value: unknown): value is LineState {
  return isRecord(value)
    && isFiniteNumber(value.powerW)
    && isFiniteNumber(value.voltageV)
    && isFiniteNumber(value.cosPhi)
    && isFiniteNumber(value.lengthM)
    && isFiniteNumber(value.maxDropPercent)
    && LINE_METHODS.includes(String(value.method))
    && (value.insulation === 'PVC' || value.insulation === 'XLPE')
    && isFiniteNumber(value.circuits)
    && isFiniteNumber(value.protectionA)
    && isFiniteNumber(value.neutralSection)
    && isFiniteNumber(value.peSection)
    && isFiniteNumber(value.controlSection)
    && isFiniteNumber(value.tubeDiameter)
    && (value.installation === 'air' || value.installation === 'buried')
    && LINE_LAYOUTS.includes(String(value.layout))
    && Number.isInteger(value.layers)
    && (value.layers as number) >= 1
    && Number.isInteger(value.tubes)
    && (value.tubes as number) >= 1
    && (value.sectionOverride == null || (isFiniteNumber(value.sectionOverride) && value.sectionOverride >= 0))
    && (value.gammaOverride == null || (isFiniteNumber(value.gammaOverride) && value.gammaOverride >= 0))
    && (value.housingIgaA == null || (isFiniteNumber(value.housingIgaA) && value.housingIgaA > 0))
}

/**
 * One declared differential device: wave type, sensitivity, selectivity and
 * the circuits it protects. Unknown keys are ignored; bad values reject the
 * snapshot instead of silently changing the protection scheme.
 */
function isDifferentialDevice(value: unknown): boolean {
  return isRecord(value)
    && (value.id == null || typeof value.id === 'string')
    && (value.type == null || DIFFERENTIAL_TYPES.includes(String(value.type) as DifferentialType))
    && (value.sensitivityMa == null || [30, 300].includes(Number(value.sensitivityMa)))
    && (value.selective == null || typeof value.selective === 'boolean')
    && (Number(value.sensitivityMa) !== 300 || value.selective === true)
    && (value.rdcDd == null || typeof value.rdcDd === 'boolean')
    && (value.circuits == null || (Array.isArray(value.circuits) && value.circuits.every((circuit: unknown) => typeof circuit === 'string')))
}

/**
 * Interior installation data that travels with a dwelling derivation.
 */
function isInterior(value: unknown): boolean {
  return isRecord(value)
    && isFiniteNumber(value.contractedPowerW)
    && value.contractedPowerW >= 0
    && Number.isInteger(value.circuits)
    && (value.circuits as number) >= 0
    && typeof value.hasSurge === 'boolean'
    && (value.lengths == null || (isRecord(value.lengths) && Object.values(value.lengths).every(length => isFiniteNumber(length) && length >= 0)))
    && (value.rooms == null || (Array.isArray(value.rooms) && value.rooms.every(isInteriorRoom)))
    && (value.hasHeating == null || typeof value.hasHeating === 'boolean')
    && (value.hasCooling == null || typeof value.hasCooling === 'boolean')
    && (value.hasDryer == null || typeof value.hasDryer === 'boolean')
    && (value.pointsOverride == null || isPointOverride(value.pointsOverride))
    && (value.circuitPowerOverride == null || isCircuitPowerOverride(value.circuitPowerOverride))
    && (value.insulationKohm == null || (isFiniteNumber(value.insulationKohm) && value.insulationKohm >= 0))
    && (value.installationType == null || ['sinTubo', 'tuboEncastrado', 'tuboSinEncastrar', 'enterrado'].includes(String(value.installationType)))
    && (value.buriedDepthM == null || (isFiniteNumber(value.buriedDepthM) && value.buriedDepthM >= 0))
    && (value.surgeType == null || ['tipo1', 'tipo2', 'tipo3'].includes(String(value.surgeType)))
    && (value.hasDifferential == null || typeof value.hasDifferential === 'boolean')
    && (value.differentialType == null || ['AC', 'A', 'F', 'B'].includes(String(value.differentialType)))
    && (value.c4Mode == null || C4_MODES.includes(value.c4Mode as number))
    && (value.c4Pair == null || C4_PAIRS.some(entry => entry.key === value.c4Pair))
    && (value.c12Base == null || C12_BASE_IDS.includes(value.c12Base as 'C3' | 'C4' | 'C5'))
    && (value.differentials == null || (Array.isArray(value.differentials) && value.differentials.every(isDifferentialDevice)))
    && (value.sectionOverride == null || (isRecord(value.sectionOverride) && Object.values(value.sectionOverride).every(section => isFiniteNumber(section) && section > 0)))
}

/**
 * Power per point the project types for the circuits table 1 leaves open:
 * non-negative finite watts only. An interior without the map is an older
 * project and keeps working.
 */
function isCircuitPowerOverride(value: unknown): boolean {
  return isRecord(value)
    && Object.values(value).every(watts => isFiniteNumber(watts) && watts >= 0)
}

/**
 * Points the project installs per circuit: whole, non-negative numbers only.
 * An interior without the map is an older project and keeps working.
 */
function isPointOverride(value: unknown): boolean {
  return isRecord(value)
    && Object.values(value).every(points => isFiniteNumber(points) && Number.isInteger(points) && points >= 0)
}

/**
 * One room of a dwelling: type, surface and length, an optional name, plus the
 * points the project declares for it (C1, C2, and C3 in the kitchen or C5 in the
 * bathroom; with elevated electrification also C6 and C7). A room saved before
 * those fields existed has none of them and stays valid: it keeps counting only
 * its table 2 minimum. A circuit the room's grade does not offer is simply not
 * counted, so a C6 saved in a dwelling that later drops to basic stays valid.
 *
 * The name is the identity the project gives the room («Baño en suite», S10):
 * text of up to 40 characters, read trimmed, and absent when it is blank, so an
 * older room without it is as valid as one the project named.
 */
function isInteriorRoom(value: unknown): boolean {
  return isRecord(value)
    && typeof value.type === 'string'
    && (value.nombre == null || isRoomName(value.nombre))
    && isFiniteNumber(value.area) && value.area >= 0
    && isFiniteNumber(value.length) && value.length >= 0
    && (value.C1 == null || isDeclaredPoints(value.C1))
    && (value.C2 == null || isDeclaredPoints(value.C2))
    && (value.C3 == null || isDeclaredPoints(value.C3))
    && (value.C5 == null || isDeclaredPoints(value.C5))
    && (value.C6 == null || isDeclaredPoints(value.C6))
    && (value.C7 == null || isDeclaredPoints(value.C7))
}

/** Points declared by a room: nothing, or a whole, non-negative number. */
function isDeclaredPoints(value: unknown): boolean {
  return isFiniteNumber(value) && Number.isInteger(value) && value >= 0
}

/** Optional name of a room: text of up to 40 characters, read trimmed (S10). */
function isRoomName(value: unknown): boolean {
  return typeof value === 'string' && value.trim().length <= ROOM_NAME_MAX_LENGTH
}

/**
 * One free circuit of a non-dwelling interior board.
 */
function isInteriorCircuit(value: unknown): boolean {
  return isRecord(value)
    && typeof value.id === 'string'
    && typeof value.description === 'string'
    && (value.use === 'alumbrado' || value.use === 'otros')
    && isFiniteNumber(value.powerW)
    && value.powerW >= 0
    && isFiniteNumber(value.lengthM)
    && value.lengthM >= 0
}

/**
 * Los datos de cada instalación para la hoja 2 del ELEC-3. Viajan dentro de la
 * derivación, en el snapshot, porque número, piso, puerta, superficie y tierra no
 * son del edificio: si se guardaran a nivel proyecto cada vivienda heredaría el
 * piso y la superficie de la primera. Todos son texto declarado, igual que
 * `ProjectInfo`; el vacío significa «no declarado» y quien imprime convierte.
 */
export interface Administrative {
  numero: string
  piso: string
  puerta: string
  superficieLocalM2: string
  resistenciaTierraOhm: string
  titularName: string
}

const ADMINISTRATIVE_KEYS = ['numero', 'piso', 'puerta', 'superficieLocalM2', 'resistenciaTierraOhm', 'titularName']

/**
 * Un bloque administrativo es un mapa de texto declarado: toda clave que trae
 * tiene que ser una de las registradas y todos sus valores tienen que ser texto.
 * Un bloque vacío es válido —la instalación no declara nada y lo hereda— pero uno
 * malformado nunca pasa en silencio.
 */
function isAdministrative(value: unknown): boolean {
  return isRecord(value)
    && Object.keys(value).every(key => ADMINISTRATIVE_KEYS.includes(key))
    && Object.values(value).every(item => typeof item === 'string')
}

/**
 * El primer campo administrativo inválido de una derivación, con el mismo estilo
 * de diagnóstico que el resto del snapshot.
 */
function validateAdministrative(value: unknown, prefix: string): { field: string, reason: string } | null {
  if (!isRecord(value)) return { field: prefix, reason: 'expected an object' }
  for (const [key, item] of Object.entries(value)) {
    if (!ADMINISTRATIVE_KEYS.includes(key)) return { field: `${prefix}.${key}`, reason: 'is not a registered administrative field' }
    if (typeof item !== 'string') return { field: `${prefix}.${key}`, reason: 'must be declared text' }
  }
  return null
}

function isDerivation(value: unknown): value is Derivation {
  return isRecord(value)
    && typeof value.id === 'string'
    && ['dwelling', 'local', 'common-services', 'garage', 'irve', 'custom'].includes(String(value.kind))
    && typeof value.label === 'string'
    && (value.sourceKey == null || typeof value.sourceKey === 'string')
    && (value.system === 'single-phase' || value.system === 'three-phase')
    && (value.housingAreaM2 == null || (isFiniteNumber(value.housingAreaM2) && value.housingAreaM2 >= 0))
    && (value.administrative == null || isAdministrative(value.administrative))
    && (value.interior == null || isInterior(value.interior))
    && (value.interiorCircuits == null || (Array.isArray(value.interiorCircuits) && value.interiorCircuits.every(isInteriorCircuit)))
    && isLineState(value)
}

export type HousingRow = { id: string, level: 'Básica' | 'Elevada', power: number, homes: number, area: number, dwellingNames?: string[] }
export type LocalRow = { id: string, name: string, customName?: string, type: 'Comercial/oficina' | 'Industria', area: number, real: number }
export type GarageRow = { id: string, name: string, ventilation: 'Forzada' | 'Natural', area: number, plazas: number }
export type ElevatorRow = { name: string, ita: 'ITA-1' | 'ITA-2' | 'ITA-3' | 'ITA-4' | 'ITA-5' | 'ITA-6', power: number, unit: 'W' | 'CV' }
export type MotorRow = { name: string, power: number, unit: 'W' | 'CV' }
export type OtherLoadRow = { name: string, power: number }
export type InstallationType = 'centralized' | 'partial' | 'single-user'
export type LightingRow = { id: 'portal' | 'stair' | 'known', area: number, lamp: 'Incandescencia' | 'Fluorescencia/LED', power: number }

export interface LineState {
  powerW: number
  voltageV: number
  cosPhi: number
  lengthM: number
  maxDropPercent: number
  method: string
  insulation: 'PVC' | 'XLPE'
  circuits: number
  protectionA: number
  neutralSection: number
  peSection: number
  controlSection: number
  tubeDiameter: number
  installation: 'air' | 'buried'
  layout: string
  layers: number
  tubes: number
  /** phase section fixed by the user (0 = automatic) */
  sectionOverride?: number
  gammaOverride?: number
  housingIgaA?: number
}

export type Derivation = {
  id: string
  kind: 'dwelling' | 'local' | 'common-services' | 'garage' | 'irve' | 'custom'
  label: string
  sourceKey: string | null
  system: 'single-phase' | 'three-phase'
  administrative?: Administrative
} & LineState

export type CalculatorInputs = {
  housing: HousingRow[]
  locals: LocalRow[]
  garages: GarageRow[]
  elevators: ElevatorRow[]
  motors: MotorRow[]
  otherLoads: OtherLoadRow[]
  lighting?: LightingRow[]
  installationType?: InstallationType
  meterCenter?: MeterCenter
  documentation?: Documentation
  parking: number
  irveOption: number
  interiorConductor?: InteriorConductor
  lga?: LineState | null
  lgaPowerMode?: 'auto' | 'manual'
  di?: LineState | null
  derivations?: Derivation[]
}

export type StorageLike = { getItem(key: string): string | null, setItem(key: string, value: string): void, removeItem(key: string): void }

/**
 * Migra un proyecto guardado o importado sin poder perderlo (S3, L8).
 *
 * Si la migración falla —por ejemplo porque el entorno no da entropía para los
 * ids de fila— se devuelven las entradas tal como llegaron: sin ids y con los
 * ids posicionales de sus derivaciones. Un proyecto que no se puede migrar sigue
 * siendo un proyecto, y todas sus ediciones se conservan; devolver `null` hacía
 * que la app lo leyera como «no hay proyecto guardado» y que el efecto de
 * guardado escribiera el edificio de ejemplo encima del snapshot.
 */
function migrateKeepingProject(inputs: CalculatorInputs): CalculatorInputs {
  try {
    return migrateProjectInputs(inputs)
  } catch {
    return inputs
  }
}

export function loadCalculatorInputs(storage: StorageLike): CalculatorInputs | null {
  try {
    const raw = storage.getItem(CALCULATOR_INPUTS_STORAGE_KEY)
    if (!raw) return null

    const snapshot: unknown = JSON.parse(raw)
    if (!isRecord(snapshot) || snapshot.version !== CALCULATOR_SNAPSHOT_VERSION) return null
    // Los nombres propios son metadato descriptivo: se leen tolerantes para que
    // un nombre roto no borre la previsión de nadie.
    const restored = sanitizeUnitNames(snapshot)
    if (validateProjectInputs(restored)) return null

    const inputs = readInputs(restored, { strict: true })
    if (!inputs) return null
    // S3: el proyecto guardado por la versión anterior llega sin ids de fila y con
    // derivaciones posicionales; la migración los empareja sin tocar nada más.
    return migrateKeepingProject(inputs)
  } catch {
    return null
  }
}

/** Return the first actionable issue in the currently persisted project snapshot. */
export function validatePersistedCalculatorInputs(storage: StorageLike): { field: string, reason: string } | null {
  let snapshot: unknown
  try {
    const raw = storage.getItem(CALCULATOR_INPUTS_STORAGE_KEY)
    if (!raw) return null
    snapshot = JSON.parse(raw)
  } catch {
    return { field: 'snapshot', reason: 'must contain valid JSON' }
  }
  if (!isRecord(snapshot)) return { field: 'snapshot', reason: 'must be an object' }
  if (snapshot.version !== CALCULATOR_SNAPSHOT_VERSION) return { field: 'version', reason: `unsupported snapshot version; expected ${CALCULATOR_SNAPSHOT_VERSION}` }
  return validateProjectInputs(snapshot)
}

/**
 * Validates the input blocks of a persisted snapshot and of an exported project
 * file.
 *
 * Persisted snapshots and imported files use the same strict validation path.
 * Invalid project data is rejected atomically rather than silently normalised.
 */
function readInputs(value: unknown, { strict = false }: { strict?: boolean } = {}): CalculatorInputs | null {
  if (
    !isRecord(value)
    || !Array.isArray(value.housing)
    || !value.housing.every(isHousingRow)
    || !Array.isArray(value.locals)
    || !value.locals.every(isLocalRow)
    || !Array.isArray(value.garages)
    || !value.garages.every(isGarageRow)
    || !Array.isArray(value.elevators)
    || !value.elevators.every(isElevatorRow)
    || !Array.isArray(value.motors)
    || !value.motors.every(isMotorRow)
    || !Array.isArray(value.otherLoads)
    || !value.otherLoads.every(isOtherLoadRow)
    || !isFiniteNumber(value.parking)
    || value.parking < 0
    || ![1, 2, 3].includes(value.irveOption as number)
  ) return null

  if (strict) {
    const optionalBlocksReadable =
      (value.lga == null || isLineState(value.lga))
      && (value.di == null || isLineState(value.di))
      && (value.lgaPowerMode == null || value.lgaPowerMode === 'auto' || value.lgaPowerMode === 'manual')
      && (value.derivations == null || (Array.isArray(value.derivations) && value.derivations.every(isDerivation)))
      && (value.lighting == null || (Array.isArray(value.lighting) && value.lighting.every(isLightingRow)))
      && (value.meterCenter == null || isMeterCenter(value.meterCenter))
      && (value.installationType == null || INSTALLATION_TYPES.includes(value.installationType as InstallationType))
    if (!optionalBlocksReadable) return null
  }

  const inputs: CalculatorInputs = {
    housing: (value.housing as HousingRow[]).map(row => 'dwellingNames' in row
      ? { ...row, area: housingSurface(row), dwellingNames: readDwellingNames(row.dwellingNames) }
      : { ...row, area: housingSurface(row) }),
    locals: (value.locals as LocalRow[]).map(row => 'customName' in row && typeof row.customName !== 'string'
      ? { ...row, customName: undefined }
      : row),
    garages: (value.garages as GarageRow[]).map(row => ({ ...row, plazas: garageParkingSpaces(row) })),
    elevators: value.elevators as ElevatorRow[],
    motors: value.motors as MotorRow[],
    otherLoads: value.otherLoads as OtherLoadRow[],
    parking: value.parking,
    irveOption: value.irveOption as number,
  }
  if (isLineState(value.lga)) inputs.lga = value.lga
  if (value.lgaPowerMode === 'auto' || value.lgaPowerMode === 'manual') inputs.lgaPowerMode = value.lgaPowerMode
  if (isLineState(value.di)) inputs.di = value.di
  if (isInteriorConductor(value.interiorConductor)) inputs.interiorConductor = value.interiorConductor
  if (Array.isArray(value.derivations) && value.derivations.every(isDerivation)) inputs.derivations = value.derivations as Derivation[]
  if (Array.isArray(value.lighting) && value.lighting.every(isLightingRow)) inputs.lighting = value.lighting as LightingRow[]
  if (INSTALLATION_TYPES.includes(value.installationType as InstallationType)) inputs.installationType = value.installationType as InstallationType
  if (isMeterCenter(value.meterCenter)) inputs.meterCenter = readMeterCenter(value.meterCenter)
  if (isRecord(value.documentation)) inputs.documentation = normalizeDocumentation(value.documentation)
  return inputs
}

const PROJECT_INFO_KEYS = [
  'companyName',
  // La empresa instaladora es una sola para todo el proyecto (S7): su NIF y el
  // número de instalador autorizado viajan con el resto del membrete y no tienen
  // bloque aparte.
  'companyNif',
  'companyAddress',
  'workAddress',
  'phone',
  'email',
  'installerNumber',
  'logo',
  // Hoja 2 del ELEC-3: los datos administrativos que imprime la hoja y que son
  // del edificio. Aditivos y fuera del snapshot versionado, así que sumarlos no
  // obliga a subir su versión. Número, piso, puerta, superficie del local y
  // resistencia de tierra no están aquí: son de cada instalación y viajan en su
  // derivación, en el snapshot v6.
  'titularName',
  'uso',
  'addressCity',
  'addressPostalCode',
  // D1 revisada (S2): número de plantas que dibuja el croquis del proyecto.
  'floors',
  'installType',
  'distributorName',
]

/**
 * Los datos del proyecto: membrete y hoja 2, todos cadenas. Lo que la hoja imprime
 * por instalación —numero, piso, puerta, superficie y tierra— no está aquí.
 */
export interface ProjectInfo {
  companyName: string
  companyNif: string
  companyAddress: string
  workAddress: string
  phone: string
  email: string
  installerNumber: string
  logo: string
  titularName: string
  uso: string
  addressCity: string
  addressPostalCode: string
  floors: string
  installType: string
  distributorName: string
}

/**
 * A malformed field is emptied instead of discarding the project: the letterhead
 * is informative, the calculation data is not.
 */
function readProjectInfo(value: unknown): ProjectInfo {
  const source = isRecord(value) ? value : {}
  const info = {} as Record<keyof ProjectInfo, string>
  for (const key of PROJECT_INFO_KEYS as Array<keyof ProjectInfo>) info[key] = typeof source[key] === 'string' ? source[key] : ''
  return info
}

/**
 * Returns the first actionable validation issue for imported project data.
 */
function validateProjectInputs(value: unknown): { field: string, reason: string } | null {
  if (!isRecord(value)) return { field: 'inputs', reason: 'expected an object' }
  const rowValidators: Record<string, (candidate: unknown) => boolean> = {
    housing: isHousingRow,
    locals: isLocalRow,
    garages: isGarageRow,
    elevators: isElevatorRow,
    motors: isMotorRow,
    otherLoads: isOtherLoadRow,
  }
  for (const [field, validate] of Object.entries(rowValidators)) {
    const rows = value[field]
    if (!Array.isArray(rows)) return { field: `inputs.${field}`, reason: 'expected an array' }
    for (let index = 0; index < rows.length; index += 1) {
      const row = rows[index]
      const prefix = `inputs.${field}[${index}]`
      if (!isRecord(row)) return { field: prefix, reason: 'expected an object' }
      // El id de la fila no se juzga aquí: si falta o no sirve, la migración le
      // asigna uno nuevo y el proyecto se carga con todas sus ediciones.
      if (field === 'housing') {
        if (row.level !== 'Básica' && row.level !== 'Elevada') return { field: `${prefix}.level`, reason: 'must be Básica or Elevada' }
        if (!isFiniteNumber(row.power) || !HOUSING_POWER_STEPS.some(([, watts]) => watts === row.power)) {
          return { field: `${prefix}.power`, reason: `must match a registered housing power step (${HOUSING_POWER_STEPS.map(([, watts]) => `${watts} W`).join(', ')})` }
        }
        if (!Number.isInteger(row.homes) || (row.homes as number) < 0) return { field: `${prefix}.homes`, reason: 'must be a non-negative integer' }
        if ('dwellingNames' in row && !isOptionalDwellingNames(row.dwellingNames)) {
          return { field: `${prefix}.dwellingNames`, reason: `must be an array with one optional name of up to ${ROOM_NAME_MAX_LENGTH} characters per dwelling` }
        }
        if (!isFiniteNumber(row.area) || row.area < 0) return { field: `${prefix}.area`, reason: 'must be a non-negative finite number of square metres' }
      }
      if (field === 'locals' && 'customName' in row && !isOptionalUnitName(row.customName)) {
        return { field: `${prefix}.customName`, reason: `must be text of up to ${ROOM_NAME_MAX_LENGTH} characters` }
      }
      if (!validate(row)) {
        const fieldRules: Record<string, Record<string, (item: Record<string, unknown>) => boolean>> = {
          locals: { name: item => typeof item.name === 'string', type: item => item.type === 'Comercial/oficina' || item.type === 'Industria', area: item => isFiniteNumber(item.area), real: item => isFiniteNumber(item.real) },
          garages: { name: item => typeof item.name === 'string', ventilation: item => item.ventilation === 'Forzada' || item.ventilation === 'Natural', area: item => isFiniteNumber(item.area), plazas: item => isFiniteNumber(item.plazas) && item.plazas >= 0 },
          elevators: { name: item => typeof item.name === 'string', ita: item => /^ITA-[1-6]$/.test(String(item.ita)), power: item => isFiniteNumber(item.power), unit: item => item.unit === 'W' || item.unit === 'CV' },
          motors: { name: item => typeof item.name === 'string', power: item => isFiniteNumber(item.power), unit: item => item.unit === 'W' || item.unit === 'CV' },
          otherLoads: { name: item => typeof item.name === 'string', power: item => isFiniteNumber(item.power) },
        }
        const rules = fieldRules[field] ?? {}
        const invalid = Object.entries(rules).find(([, rule]) => !rule(row))?.[0]
        return { field: invalid ? `${prefix}.${invalid}` : prefix, reason: 'does not match the registered project field definition' }
      }
    }
  }
  if (!isFiniteNumber(value.parking) || value.parking < 0) return { field: 'inputs.parking', reason: 'must be a non-negative finite number' }
  if (![1, 2, 3].includes(value.irveOption as number)) return { field: 'inputs.irveOption', reason: 'must be one of 1, 2, or 3' }
  if (value.interiorConductor != null && !isInteriorConductor(value.interiorConductor)) return { field: 'inputs.interiorConductor', reason: 'must be one of H07V-U, H07V-R, or H07V-K' }
  // El bloque administrativo se comprueba campo por campo: un dato de instalación
  // malformado tiene que nombrarse, no desaparecer detrás de un rechazo genérico.
  if (Array.isArray(value.derivations)) {
    const derivations = value.derivations as unknown[]
    for (let index = 0; index < derivations.length; index += 1) {
      const derivation = derivations[index]
      if (!isRecord(derivation)) return { field: `inputs.derivations[${index}]`, reason: 'expected an object' }
      if (derivation.administrative == null) continue
      const issue = validateAdministrative(derivation.administrative, `inputs.derivations[${index}].administrative`)
      if (issue) return issue
    }
  }
  const optionalValidations: Array<[string, (item: unknown) => boolean]> = [
    ['lga', isLineState], ['di', isLineState],
    ['derivations', item => Array.isArray(item) && item.every(isDerivation)],
    ['lighting', item => Array.isArray(item) && item.every(isLightingRow)],
    ['meterCenter', isMeterCenter],
  ]
  for (const [field, validate] of optionalValidations) {
    if (value[field] != null && !validate(value[field])) return { field: `inputs.${field}`, reason: 'does not match the required project data shape' }
  }
  if (value.lgaPowerMode != null && value.lgaPowerMode !== 'auto' && value.lgaPowerMode !== 'manual') return { field: 'inputs.lgaPowerMode', reason: 'must be auto or manual' }
  if (value.installationType != null && !INSTALLATION_TYPES.includes(value.installationType as InstallationType)) return { field: 'inputs.installationType', reason: 'must be centralized, partial, or single-user' }
  return null
}

/**
 * Reads the file written by «Descargar datos → JSON».
 *
 * The export carries the project, its inputs and the derived blocks. The project
 * data, the inputs and the user's calculation parameters (`settings`) are restored:
 * the parameters travel with the file so the loaded project computes the same
 * numbers it did when exported; older files without them keep the browser's own.
 * The rest is recomputed by the engine and never restored.
 *
 * Validation is all-or-nothing: a rejected file returns no project at all, so the
 * caller can never apply half of it.
 */
export function readProjectExport(text: string): { ok: true, project: { inputs: CalculatorInputs, projectInfo: ProjectInfo, settings: Record<string, number | boolean | string> | null } } | { ok: false, error: string } {
  if (typeof text !== 'string' || text.trim() === '') {
    return { ok: false, error: 'El archivo está vacío.' }
  }

  let payload: unknown
  try {
    payload = JSON.parse(text)
  } catch {
    return { ok: false, error: 'El archivo no es un JSON válido.' }
  }

  if (!isRecord(payload) || payload.inputs === undefined) {
    return { ok: false, error: 'El archivo no contiene los datos de un proyecto exportado por esta calculadora.' }
  }

  const validationError = validateProjectInputs(payload.inputs)
  if (validationError) return { ok: false, error: `Campo ${validationError.field}: ${validationError.reason}. No se cargó nada.` }
  const inputs = readInputs(payload.inputs, { strict: true })
  if (!inputs) {
    return { ok: false, error: 'Los datos del proyecto del archivo no son válidos. No se cargó nada.' }
  }

  // S7: un archivo exportado antes de este cambio se abre con la misma migración
  // que un snapshot guardado, así que sus derivaciones siguen emparejando. Si la
  // migración falla, el proyecto llega igual sin migrar, nunca vacío.
  let settings: Record<string, number | boolean | string> | null = null
  if (payload.settings !== undefined) {
    const read = readCalculationSettings(payload.settings)
    if (!read.ok) return { ok: false, error: `Campo ${read.field}: ${read.reason}. No se cargó nada.` }
    settings = read.settings
  }
  return { ok: true, project: { inputs: migrateKeepingProject(inputs), projectInfo: readProjectInfo(payload.projectInfo), settings } }
}

/**
 * Los nombres propios se guardan recortados. El hueco vacío se queda vacío —no se
 * borra— para que reducir un grupo y volver a ampliarlo devuelva cada nombre a su
 * vivienda: los nombres no se mudan de hueco.
 */
function normalizeUnitNames<T extends object>(inputs: T): T {
  const trim = (name: unknown): unknown => typeof name === 'string' ? name.trim() : name
  const source = inputs as Record<string, unknown>
  const housing = source.housing
  const locals = source.locals
  return {
    ...inputs,
    housing: Array.isArray(housing)
      ? (housing as unknown[]).map((row: unknown) => {
          const dwellingNames = (row as { dwellingNames?: unknown } | null | undefined)?.dwellingNames
          return Array.isArray(dwellingNames)
            ? { ...(row as Record<string, unknown>), dwellingNames: (dwellingNames as unknown[]).map(trim) }
            : row
        })
      : housing,
    locals: Array.isArray(locals)
      ? (locals as unknown[]).map((row: unknown) => {
          const customName = (row as { customName?: unknown } | null | undefined)?.customName
          return typeof customName === 'string'
            ? { ...(row as Record<string, unknown>), customName: trim(customName) }
            : row
        })
      : locals,
  } as T
}

/**
 * Resultado de un guardado. Nunca es ambiguo: o se guardo, o se explica por que
 * no. Un fallo de almacenamiento no puede parecer un guardado correcto.
 */
export type SaveResult = { ok: true } | { ok: false, reason: 'unavailable' | 'quota', message: string }

/** Un almacenamiento que rechaza la escritura por cuota, o uno que no existe. */
function saveFailure(error: unknown, storage: StorageLike | undefined): SaveResult {
  const name = error && typeof error === 'object' && 'name' in error ? String(error.name) : ''
  const code = error && typeof error === 'object' && 'code' in error ? Number(error.code) : 0
  const quota = name === 'QuotaExceededError' || name === 'NS_ERROR_DOM_QUOTA_REACHED' || code === 22 || code === 1014
  return quota
    ? { ok: false, reason: 'quota', message: 'El almacenamiento del navegador está lleno: el proyecto no se guardó.' }
    : { ok: false, reason: 'unavailable', message: 'El almacenamiento del navegador no está disponible: el proyecto no se guardó.' }
}

/**
 * Guarda el proyecto y devuelve su estado real.
 */
export function saveCalculatorInputs(storage: StorageLike | undefined, inputs: CalculatorInputs): SaveResult {
  const hasProjectInputs = inputs.lga != null
    || inputs.di != null
    || (inputs.derivations ?? []).length > 0
    || inputs.housing.length > 0
    || inputs.locals.length > 0
    || inputs.garages.length > 0
    || inputs.elevators.length > 0
    || inputs.motors.length > 0
    || inputs.otherLoads.length > 0
    || (inputs.lighting ?? []).some(row => row.area > 0 || row.power > 0)
    || !isDefaultDocumentation(inputs.documentation)
    || !isDefaultMeterCenter(inputs.meterCenter)
    || (inputs.installationType != null && inputs.installationType !== 'centralized')
    || inputs.parking > 0
    || inputs.irveOption !== 1

  if (storage == null) return saveFailure(null, storage)

  try {
    if (!hasProjectInputs) {
      storage.removeItem(CALCULATOR_INPUTS_STORAGE_KEY)
      return { ok: true }
    }

    const snapshot = { version: CALCULATOR_SNAPSHOT_VERSION, ...normalizeUnitNames(inputs) }
    if (inputs.lga != null) snapshot.lga = inputs.lga
    else delete snapshot.lga
    if (inputs.di != null) snapshot.di = inputs.di
    else delete snapshot.di
    if ((inputs.derivations ?? []).length > 0) snapshot.derivations = inputs.derivations
    else delete snapshot.derivations
    if (!isDefaultMeterCenter(inputs.meterCenter)) snapshot.meterCenter = inputs.meterCenter
    else delete snapshot.meterCenter
    if (!isDefaultDocumentation(inputs.documentation)) snapshot.documentation = normalizeDocumentation(inputs.documentation)
    else delete snapshot.documentation

    storage.setItem(CALCULATOR_INPUTS_STORAGE_KEY, JSON.stringify(snapshot))
    return { ok: true }
  } catch (error) {
    // El fallo se informa: la calculadora sigue usable en memoria, pero el
    // tecnico no puede creer que su proyecto quedo guardado.
    return saveFailure(error, storage)
  }
}

/**
 * Instantánea derivada de la previsión de cargas, para el veredicto de
 * ITC-BT-04 que resuelve `/requisitos`.
 *
 * La página no recalcula la previsión: repetir P1–P5 allí la separaría de la
 * calculadora a la primera corrección. El cálculo guarda aquí el resumen ya
 * calculado —potencia total, viviendas, previsión de cada local, garajes, P5 de
 * recarga y cajas generales de protección— y la página solo lo clasifica con
 * `classifyDocumentation`. Vive bajo su propia clave: es dato derivado, no
 * entrada del proyecto, y por eso no entra en la exportación ni en el JSON de
 * importación.
 */
export const DOCUMENTATION_SNAPSHOT_STORAGE_KEY = 'electrocalc-documentation-snapshot:v1'

export interface DocumentationSnapshot {
  /** potencia total prevista P, en W */
  totalW: number
  /** viviendas de la previsión */
  homes: number
  /** previsión de cada local, en W */
  localPowers: number[]
  /** tipo de cada local, en paralelo con `localPowers` */
  localTypes: Array<'Comercial/oficina' | 'Industria'>
  /** garajes de la previsión */
  garages: Array<{ name: string, ventilation: 'Forzada' | 'Natural', plazas: number }>
  /** previsión P5, en W */
  irvePowerW: number
  /** cajas generales de protección, al menos 1 */
  cgpCount: number
  /** la previsión declara ascensor o motor en P2: el grupo j se deduce de ahí, sin preguntarlo */
  hasLiftingMachines: boolean
}

/**
 * Un garaje de la instantánea conserva lo único que leen los grupos g y h de la
 * ITC-BT-04 §3.1: la ventilación y las plazas. Una fila sin ventilación
 * conocida no puede decidir nada, así que se descarta entera.
 */
function readSnapshotGarage(value: unknown): { name: string, ventilation: 'Forzada' | 'Natural', plazas: number } | null {
  if (!isRecord(value) || (value.ventilation !== 'Forzada' && value.ventilation !== 'Natural')) return null

  return {
    name: typeof value.name === 'string' ? value.name : '',
    ventilation: value.ventilation,
    plazas: nonNegative(value.plazas),
  }
}

/**
 * Los tipos se normalizan sin cambiar de posición: `classifyDocumentation` los
 * lee en paralelo con `localPowers`, así que descartar uno desplazaría al resto.
 */
function readSnapshotTypes(value: unknown): Array<'Comercial/oficina' | 'Industria'> {
  return Array.isArray(value)
    ? (value as unknown[]).map((type: unknown) => type === 'Industria' ? 'Industria' : 'Comercial/oficina')
    : []
}

function readSnapshotPowers(value: unknown): number[] {
  return Array.isArray(value) ? (value as unknown[]).map(nonNegative) : []
}

function readSnapshotGarages(value: unknown): Array<{ name: string, ventilation: 'Forzada' | 'Natural', plazas: number }> {
  return Array.isArray(value)
    ? (value as unknown[]).map(readSnapshotGarage).filter((row): row is { name: string, ventilation: 'Forzada' | 'Natural', plazas: number } => row !== null)
    : []
}

/**
 * Una instantánea sin previsión no es un proyecto: la clave se borra para que
 * `/requisitos` distinga un proyecto vaciado con «Limpiar» de uno con números, y
 * pida completar la previsión en lugar de dar un veredicto sobre ceros.
 */
function isEmptySnapshot(snapshot: DocumentationSnapshot): boolean {
  return snapshot.totalW <= 0
    && snapshot.homes <= 0
    && snapshot.localPowers.every(power => power <= 0)
    && snapshot.garages.length === 0
    && snapshot.irvePowerW <= 0
}

/**
 * Una instantánea guardada se lee entera o no se lee: el veredicto no se emite
 * sobre datos a medias.
 */
function readSnapshot(value: unknown): DocumentationSnapshot | null {
  if (!isRecord(value) || value.version !== 1) return null
  if (
    !isFiniteNumber(value.totalW)
    || !isFiniteNumber(value.homes)
    || !isFiniteNumber(value.irvePowerW)
    || !isFiniteNumber(value.cgpCount)
    || !Array.isArray(value.localPowers)
    || !Array.isArray(value.localTypes)
    || !Array.isArray(value.garages)
  ) return null

  return {
    totalW: nonNegative(value.totalW),
    homes: nonNegative(value.homes),
    localPowers: readSnapshotPowers(value.localPowers),
    localTypes: readSnapshotTypes(value.localTypes),
    garages: readSnapshotGarages(value.garages),
    irvePowerW: nonNegative(value.irvePowerW),
    cgpCount: Math.max(1, Math.floor(nonNegative(value.cgpCount))),
    // Una instantánea escrita antes de este dato no declara elevación: el
    // veredicto antiguo ya venía de la casilla guardada del proyecto.
    hasLiftingMachines: value.hasLiftingMachines === true,
  }
}

/**
 * Guarda la instantánea derivada que lee `/requisitos`. Sin previsión, la clave
 * se elimina en lugar de guardar ceros.
 */
export function saveDocumentationSnapshot(storage: StorageLike, {
  totalW = 0,
  homes = 0,
  localPowers = [],
  localTypes = [],
  garages = [],
  irvePowerW = 0,
  cgpCount = 1,
  hasLiftingMachines = false,
}: Partial<DocumentationSnapshot> = {}): SaveResult {
  const next = {
    totalW: nonNegative(totalW),
    homes: nonNegative(homes),
    localPowers: readSnapshotPowers(localPowers),
    localTypes: readSnapshotTypes(localTypes),
    garages: readSnapshotGarages(garages),
    irvePowerW: nonNegative(irvePowerW),
    cgpCount: Math.max(1, Math.floor(nonNegative(cgpCount))),
    hasLiftingMachines: hasLiftingMachines === true,
  }

  try {
    if (isEmptySnapshot(next)) {
      storage.removeItem(DOCUMENTATION_SNAPSHOT_STORAGE_KEY)
      return { ok: true }
    }
    storage.setItem(DOCUMENTATION_SNAPSHOT_STORAGE_KEY, JSON.stringify({ version: 1, ...next }))
    return { ok: true }
  } catch (error) {
    // La instantánea alimenta /requisitos: si no se guardó, se dice.
    return saveFailure(error, storage)
  }
}

export function loadDocumentationSnapshot(storage: StorageLike): DocumentationSnapshot | null {
  try {
    const raw = storage.getItem(DOCUMENTATION_SNAPSHOT_STORAGE_KEY)
    if (!raw) return null
    return readSnapshot(JSON.parse(raw))
  } catch {
    return null
  }
}

export function clearProjectData(storage: StorageLike): void {
  for (const key of [CALCULATOR_INPUTS_STORAGE_KEY, PROJECT_INFO_STORAGE_KEY, DOCUMENTATION_SNAPSHOT_STORAGE_KEY]) {
    try {
      storage.removeItem(key)
    } catch {
      // Continue clearing other app-owned data when storage is partially unavailable.
    }
  }
}

/**
 * A first visit opens with the example building so the first screen shows real
 * numbers instead of a table of zeros. A deliberate clear must survive a reload,
 * so the marker disqualifies that path; loading the example again retires it.
 */
export function marksClearedProject(storage: StorageLike): boolean {
  try {
    return storage.getItem(NEW_PROJECT_STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

export function setClearedProjectMark(storage: StorageLike, on: boolean): void {
  try {
    if (on) storage.setItem(NEW_PROJECT_STORAGE_KEY, '1')
    else storage.removeItem(NEW_PROJECT_STORAGE_KEY)
  } catch {
    // The mark is a convenience, never a requirement: the calculator stays usable.
  }
}

/**
 * @param restored whether a saved project was restored from storage
 */
export function opensWithExample(storage: StorageLike, restored: boolean): boolean {
  if (restored) return false
  return !marksClearedProject(storage)
}
