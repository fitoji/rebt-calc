/**
 * Project-wide calculation: one load forecast, one LGA and a list of
 * individual derivations.
 *
 * The LGA is sized from the forecast total (which already carries the
 * building simultaneity). Each derivation is sized from its own installed
 * power, never from the building total. The sum of derivations may exceed the
 * LGA; that is expected and is reported as information, not as an error.
 */

import { sizeLine } from './line-sizing.ts'
import type { LineSizingResult } from './line-sizing.ts'
import { lineInputFromState } from './line-state.ts'
import { igaForHousingPower } from './housing-supply.ts'
import { issue } from './project-warnings.ts'
import type { ProjectIssue } from './project-warnings.ts'
import type { LineState } from '../components/line-modules.tsx'

/** Cifras hexadecimales del id de fila, en orden. */
const HEX_DIGITS = '0123456789abcdef'

/**
 * Bytes de entropía del id de fila: seis bytes son doce cifras hexadecimales,
 * 48 bits. Con siete cifras (28 bits) dos filas podían compartir id y
 * `updateDerivation` parcheaba juntas dos derivaciones distintas.
 */
const ROW_ID_BYTES = 6

/**
 * Identidad estable de una fila de previsión (S1): `r` y doce caracteres
 * hexadecimales. Nace con la fila, no depende de su posición y no se reutiliza
 * al borrarla. Es un único generador para que la migración pueda recibir otro
 * en las pruebas.
 *
 * La entropía sale de `crypto.getRandomValues`, que funciona también en
 * contextos no seguros (`http://`), y se cae a `Math.random` cuando no hay
 * `crypto` en absoluto. Nunca de `crypto.randomUUID`: ese método sólo existe en
 * contexto seguro, y un despliegue `http://` lo usaba para lanzar dentro de la
 * migración, con la app leyendo el fallo como «no hay proyecto guardado» (L8).
 *
 */
export function createRowId(): string {
  const bytes = new Uint8Array(ROW_ID_BYTES)
  const source = globalThis.crypto
  if (source != null && typeof source.getRandomValues === 'function') source.getRandomValues(bytes)
  else for (let index = 0; index < bytes.length; index += 1) bytes[index] = Math.floor(Math.random() * 256)

  // La primera letra no es decorativa: un id hecho sólo de dígitos sería
  // indistinguible del esquema posicional viejo (`dwelling-0-1`) al migrar, y
  // volvería a emparejar derivaciones por posición.
  let id = 'r'
  for (const byte of bytes) id += HEX_DIGITS[byte >> 4] + HEX_DIGITS[byte & 0x0f]
  return id
}

/** Separador entre la etiqueta numerada y el nombre propio que escribe el usuario. */
const UNIT_LABEL_SEPARATOR = ' · '

/**
 * Nombre propio de una unidad —un local o una vivienda— o `null` cuando no lo
 * hay. Se recorta al leerlo, nunca en cada pulsación: en blanco es «sin
 * nombre», así que no deja un separador colgando en la etiqueta.
 *
 * El nombre es metadato descriptivo: no cambia el uso, la categoría ni ningún
 * dato de cálculo de la unidad que lo lleva.
 */
export function unitName(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed === '' ? null : trimmed
}

/**
 * Etiqueta visible de una unidad: el número siempre, el nombre propio detrás.
 *
 * base: etiqueta numerada de la unidad, como `Local 1` o `Vivienda 3`.
 * name: nombre propio opcional.
 */
export function unitLabel(base: string, name: unknown): string {
  const custom = unitName(name)
  return custom == null ? base : `${base}${UNIT_LABEL_SEPARATOR}${custom}`
}

/**
 * Etiqueta numerada de una fila de locales. La fila guarda su rótulo en `name`
 * desde antes de los nombres propios; si viene vacío, responde el número de su
 * posición para que ninguna DI quede sin etiqueta.
 */
export function localRowLabel(row: { name?: unknown } | null | undefined, index: number): string {
  return unitName(row?.name) ?? `Local ${index + 1}`
}

/**
 * Rótulo del aparato que protege la derivación. El REBT sólo llama IGA al de
 * una vivienda (ITC-BT-25 §1.1); en un local, en los servicios generales, en un
 * garaje, en la recarga de vehículos o en una derivación declarada a mano la
 * ITC-BT-19/22 y la ITC-BT-28 hablan de interruptor general.
 */
export function deviceLabelFor(kind?: string): 'IGA' | 'Interruptor general' {
  return kind === 'dwelling' ? 'IGA' : 'Interruptor general'
}

/**
 * Encabezado de la columna del calibre en la tabla de derivaciones. La tabla
 * mezcla clases, así que sólo puede rotularse IGA cuando todas sus filas son
 * viviendas; en cualquier otro caso usa «Calibre», que vale para todas.
 */
export function diDeviceColumnLabel(derivations: ReadonlyArray<{ kind?: string }> = []): 'IGA' | 'Calibre' {
  return derivations.every(derivation => deviceLabelFor(derivation?.kind) === 'IGA') ? 'IGA' : 'Calibre'
}

/**
 * Calibre recomendado de una derivación, el que el selector del campo muestra
 * mientras el guardado vale 0: el IGA del escalón de potencia en una vivienda
 * (tabla A de la ITC-BT-25) y, en el resto, el que sugiere `Ib ≤ In ≤ Iz`.
 *
 * Una sola regla para la pestaña DI y la card de Cuadros. `null` cuando no hay
 * ni escalón ni sugerencia: el selector sigue funcionando y sólo ofrece la
 * serie normalizada, sin opción recomendada.
 */
export interface RecommendedProtectionInput {
  kind?: string
  housingIgaA?: number | null
  result?: { suggestedProtection?: { rating?: number | null } | null } | null
}

export function recommendedProtectionFor(derivation: RecommendedProtectionInput | null | undefined): number | null {
  const positive = (value: unknown): number | null => (typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null)
  if (derivation?.kind === 'dwelling') {
    const step = positive(derivation.housingIgaA)
    if (step != null) return step
  }
  return positive(derivation?.result?.suggestedProtection?.rating)
}

export type DerivationKind = 'dwelling' | 'local' | 'common-services' | 'garage' | 'irve' | 'custom'

export interface RowWithId {
  id?: unknown
}

export interface HousingForecastRow {
  id?: unknown
  level?: 'Básica' | 'Elevada'
  power: number
  homes: number
  area: number
  dwellingNames?: Array<string | null | undefined>
}

export interface LocalForecastRow {
  id?: unknown
  name?: unknown
  customName?: unknown
  type?: string
}

export interface GarageForecastRow {
  id?: unknown
  name: string
}

export interface LoadForecastInput {
  housing?: readonly HousingForecastRow[]
  locals?: readonly LocalForecastRow[]
  garages?: readonly GarageForecastRow[]
  /** No lo usa la generación de derivaciones; completa la forma de la previsión. */
  parking?: unknown
  irveOption?: unknown
}

export interface LoadForecastResult {
  p2?: number
  p5?: number
  localPowers?: readonly number[]
  garagePowers?: readonly number[]
}

export type DerivationDefaults = Pick<LineState,
  'cosPhi' | 'lengthM' | 'maxDropPercent' | 'method' | 'insulation' | 'neutralSection'
  | 'peSection' | 'controlSection' | 'tubeDiameter' | 'installation' | 'layout' | 'layers' | 'tubes'>

export interface DerivationState extends LineState {
  id: string
  kind: DerivationKind
  label: string
  sourceKey: string | null
  system: 'single-phase' | 'three-phase'
  housingAreaM2?: number
  housingDeclaredGrade?: 'Básica' | 'Elevada'
}

export interface GeneratedDerivation extends LineState {
  id: string
  kind: DerivationKind
  label: string
  sourceKey: string
  system: 'single-phase' | 'three-phase'
  housingAreaM2?: number
  housingDeclaredGrade?: 'Básica' | 'Elevada'
}

interface NewDerivationInput {
  id: string
  kind: DerivationKind
  label: string
  sourceKey: string
  system: 'single-phase' | 'three-phase'
  powerW: number
  housingAreaM2?: number
  housingDeclaredGrade?: 'Básica' | 'Elevada'
  defaults: DerivationDefaults
}

function createDerivation({ id, kind, label, sourceKey, system, powerW, housingAreaM2, housingDeclaredGrade, defaults }: NewDerivationInput): GeneratedDerivation {
  // The housing power step fixes its IGA; a local or a garage has no step.
  const housingIga = kind === 'dwelling' ? igaForHousingPower(powerW) : null

  return {
    id,
    kind,
    label,
    sourceKey,
    system,
    powerW,
    voltageV: system === 'three-phase' ? 400 : 230,
    cosPhi: defaults.cosPhi,
    lengthM: defaults.lengthM,
    maxDropPercent: defaults.maxDropPercent,
    method: defaults.method,
    insulation: defaults.insulation,
    circuits: 1,
    protectionA: 0,
    neutralSection: defaults.neutralSection,
    peSection: defaults.peSection,
    controlSection: defaults.controlSection,
    tubeDiameter: defaults.tubeDiameter,
    installation: defaults.installation,
    layout: defaults.layout,
    layers: defaults.layers,
    tubes: defaults.tubes,
    ...(housingIga == null ? {} : { housingIgaA: housingIga }),
    ...(kind !== 'dwelling' || housingAreaM2 == null ? {} : { housingAreaM2 }),
    ...(kind !== 'dwelling' || housingDeclaredGrade == null ? {} : { housingDeclaredGrade }),
  }
}

/**
 * La clave con la que se nombra la derivación de cada fila (S2): su id cuando lo
 * tiene y, cuando no, el esquema posicional anterior al cambio. Esa caída sólo
 * ocurre si la migración no pudo correr, y entonces la posición es lo único que
 * hay: sin ella varias filas emitían `dwelling-undefined-0` y compartían id, así
 * que editar una parcheaba la otra. La posición de una fila sin id salta los
 * huecos que ya ocupa el id escrito a mano de otra fila de la misma lista, para
 * no arrebatarle un id que por S2 le pertenece.
 */
function derivationKeys(rows: readonly RowWithId[]): string[] {
  const taken = new Set(rows.filter(hasRowId).map(row => row.id))
  let next = 0
  return rows.map(row => {
    if (hasRowId(row)) return row.id
    while (taken.has(String(next))) next += 1
    const key = String(next)
    next += 1
    taken.add(key)
    return key
  })
}

/**
 * Build one derivation per consumer from the load forecast.
 *
 * load: load forecast inputs (housing, locals, garages, ...).
 * loadResult: output of the load memo (p2, p5, localPowers, ...).
 * defaults: line inputs used for every generated derivation (usually the current DI state).
 */
export function buildDerivations(load: LoadForecastInput, loadResult: LoadForecastResult, defaults: DerivationDefaults): GeneratedDerivation[] {
  const derivations: GeneratedDerivation[] = []
  let dwellingNumber = 0

  const housing = load.housing ?? []
  const housingKeys = derivationKeys(housing)
  for (const [rowIndex, row] of housing.entries()) {
    const units = Math.max(0, Math.round(row.homes))
    for (let unit = 0; unit < units; unit += 1) {
      dwellingNumber += 1
      derivations.push(createDerivation({
        id: `dwelling-${housingKeys[rowIndex]}-${unit}`,
        kind: 'dwelling',
        label: unitLabel(`Vivienda ${dwellingNumber}`, row.dwellingNames?.[unit]),
        sourceKey: `housing:${rowIndex}`,
        system: 'single-phase',
        powerW: row.power,
        housingAreaM2: row.area,
        housingDeclaredGrade: row.level,
        defaults,
      }))
    }
  }

  // Igual que las líneas automáticas: una fila que no aporta potencia no se
  // convierte en una DI de 0 W. La fila sigue en la previsión; solo no se
  // dimensiona una derivación sin carga.
  const locals = load.locals ?? []
  const localKeys = derivationKeys(locals)
  for (const [index, row] of locals.entries()) {
    const powerW = loadResult.localPowers?.[index] ?? 0
    if (powerW <= 0) continue
    derivations.push(createDerivation({
      id: `local-${localKeys[index]}`,
      kind: 'local',
      label: unitLabel(localRowLabel(row, index), row.customName),
      sourceKey: `local:${index}`,
      system: row.type === 'Industria' ? 'three-phase' : 'single-phase',
      powerW,
      defaults,
    }))
  }

  // Servicios generales e IRVE solo generan DI cuando aportan potencia: una
  // línea de 0 W no se dimensiona y solo ensucia la lista de derivaciones.
  // buildDerivations se re-ejecuta al generar desde la previsión, así que la
  // línea aparece en cuanto el bloque deja de estar en cero.
  const p2 = loadResult.p2 ?? 0
  if (p2 > 0) {
    derivations.push(createDerivation({
      id: 'common-services',
      kind: 'common-services',
      label: 'Servicios generales',
      sourceKey: 'common-services',
      system: 'three-phase',
      powerW: p2,
      defaults,
    }))
  }

  const garages = load.garages ?? []
  const garageKeys = derivationKeys(garages)
  for (const [index, row] of garages.entries()) {
    const powerW = loadResult.garagePowers?.[index] ?? 0
    if (powerW <= 0) continue
    derivations.push(createDerivation({
      id: `garage-${garageKeys[index]}`,
      kind: 'garage',
      label: row.name,
      sourceKey: `garage:${index}`,
      system: 'single-phase',
      powerW,
      defaults,
    }))
  }

  const p5 = loadResult.p5 ?? 0
  if (p5 > 0) {
    derivations.push(createDerivation({
      id: 'irve',
      kind: 'irve',
      label: 'Recarga de vehículos eléctricos',
      sourceKey: 'irve',
      system: 'three-phase',
      powerW: p5,
      defaults,
    }))
  }

  return derivations
}

export interface ProjectCalculationInput {
  loadTotal: number
  lga: LineState
  lgaPowerMode?: 'auto' | 'manual'
  derivations?: readonly DerivationState[]
  hasLga?: boolean
}

export interface CalculatedDerivation extends DerivationState {
  result: LineSizingResult
}

export interface ProjectCalculation {
  lga: LineState & { result: LineSizingResult }
  derivations: CalculatedDerivation[]
  summary: ProjectSummary
}

export function calculateProject({ loadTotal, lga, lgaPowerMode = 'auto', derivations = [], hasLga = true }: ProjectCalculationInput): ProjectCalculation {
  const lgaState: LineState = {
    ...lga,
    powerW: lgaPowerMode === 'manual' ? lga.powerW : loadTotal,
  }
  const lgaResult = sizeLine(lineInputFromState(lgaState, 'three-phase', 'lga'))
  const calculatedDerivations = derivations.map(derivation => ({
    ...derivation,
    result: sizeLine(lineInputFromState(derivation, derivation.system, 'di')),
  }))

  return {
    lga: { ...lgaState, result: lgaResult },
    derivations: calculatedDerivations,
    summary: buildProjectSummary({ loadTotal, lgaResult, derivations: calculatedDerivations, hasLga }),
  }
}

function sourceIndex(sourceKey: string | null | undefined, prefix: string): number | null {
  if (!sourceKey?.startsWith(`${prefix}:`)) return null
  const index = Number(sourceKey.slice(prefix.length + 1))
  return Number.isInteger(index) ? index : null
}

/**
 * Refresh the generated powers when the load forecast changes.
 * Custom derivations are left untouched.
 */
export function syncDerivationPowers(derivations: DerivationState[], load: LoadForecastInput, loadResult: LoadForecastResult): DerivationState[] {
  let changed = false
  const next = derivations.map(derivation => {
    let powerW = derivation.powerW
    let system = derivation.system
    let voltageV = derivation.voltageV
    let housingIgaA = derivation.housingIgaA
    let housingAreaM2 = derivation.housingAreaM2
    let housingDeclaredGrade = derivation.housingDeclaredGrade

    if (derivation.sourceKey?.startsWith('housing:')) {
      const index = sourceIndex(derivation.sourceKey, 'housing')
      const row = index == null ? undefined : load.housing?.[index]
      if (row) {
        powerW = row.power
        housingIgaA = igaForHousingPower(row.power) ?? housingIgaA
        housingAreaM2 = row.area
        housingDeclaredGrade = row.level
      }
    } else if (derivation.sourceKey?.startsWith('local:')) {
      const index = sourceIndex(derivation.sourceKey, 'local')
      const row = index == null ? undefined : load.locals?.[index]
      if (row) {
        system = row.type === 'Industria' ? 'three-phase' : 'single-phase'
        voltageV = system === 'three-phase' ? 400 : 230
      }
      if (index != null) powerW = loadResult.localPowers?.[index] ?? powerW
    } else if (derivation.sourceKey === 'common-services') {
      powerW = loadResult.p2 ?? powerW
    } else if (derivation.sourceKey?.startsWith('garage:')) {
      const index = sourceIndex(derivation.sourceKey, 'garage')
      if (index != null) powerW = loadResult.garagePowers?.[index] ?? powerW
    } else if (derivation.sourceKey === 'irve') {
      powerW = loadResult.p5 ?? powerW
    }

    if (powerW === derivation.powerW && system === derivation.system && voltageV === derivation.voltageV && housingIgaA === derivation.housingIgaA && housingAreaM2 === derivation.housingAreaM2 && housingDeclaredGrade === derivation.housingDeclaredGrade) return derivation
    changed = true
    return { ...derivation, powerW, system, voltageV, ...(housingIgaA == null ? {} : { housingIgaA }), ...(housingAreaM2 == null ? {} : { housingAreaM2 }), ...(housingDeclaredGrade == null ? {} : { housingDeclaredGrade }) }
  })

  return changed ? next : derivations
}

export interface SummaryDerivation extends DerivationState {
  result?: { protection?: number | null } | null
}

export interface ProjectSummaryInput {
  loadTotal: number
  lgaResult?: { protection?: number | null; effectiveSection?: number | null; finalSection?: number | null } | null
  derivations: readonly SummaryDerivation[]
  hasLga?: boolean
}

export interface ProjectSummary {
  loadTotal: number
  lgaSection: number | null
  derivationCount: number
  derivationPower: number
  warnings: string[]
  issues: ProjectIssue[]
}

export function buildProjectSummary({ loadTotal, lgaResult, derivations, hasLga = true }: ProjectSummaryInput): ProjectSummary {
  const derivationPower = derivations.reduce((sum, derivation) => sum + Math.max(0, derivation.powerW), 0)
  const largestProtection = derivations.reduce(
    (max, derivation) => Math.max(max, derivation.result?.protection ?? 0),
    0,
  )
  const warnings: string[] = []
  const issues: ProjectIssue[] = []
  const warn = (code: string, message: string, source: string, subject?: string) => {
    warnings.push(message)
    issues.push(issue({ code, message, source, targetTab: 'di', ...(subject == null ? {} : { subject }) }))
  }

  if (derivations.length === 0) {
    warn('NO_DERIVATIONS', 'No hay derivaciones individuales generadas.', 'ITC-BT-15')
  }
  // Sin línea general (único usuario) no hay LGA que coordinar: avisar de su
  // protección sería un aviso sobre una línea que la instalación no tiene.
  if (hasLga && lgaResult?.protection != null && largestProtection > lgaResult.protection) {
    warn('LGA_DI_SELECTIVITY', `La protección de la LGA (${lgaResult.protection} A) es menor que la protección de la DI mayor (${largestProtection} A).`, 'ITC-BT-14 / 15')
  }
  // La DI de una vivienda la protege su IGA (ITC-BT-25), que sale del escalón de
  // potencia: si se declara otro calibre, Cuadros y DI dejan de coordinar. Con 0
  // el IGA es automático y con una potencia fuera de los escalones no hay IGA
  // con el que comparar, así que ninguno de los dos casos avisa.
  for (const derivation of derivations) {
    if (derivation.kind !== 'dwelling') continue
    const declared = derivation.protectionA ?? 0
    const igaA = derivation.housingIgaA ?? null
    if (declared <= 0 || igaA == null || declared === igaA) continue
    warn('DI_IGA_MISMATCH', `El IGA declarado de ${derivation.label} (${declared} A) no coincide con el escalón de potencia (${igaA} A).`, 'ITC-BT-25', derivation.label)
  }

  return {
    loadTotal,
    lgaSection: lgaResult?.effectiveSection ?? lgaResult?.finalSection ?? null,
    derivationCount: derivations.length,
    derivationPower,
    warnings,
    issues,
  }
}

/**
 * Campos que el usuario edita sobre una derivación y que una regeneración no
 * debe pisar. La potencia, el sistema y la superficie siguen a la previsión:
 * esos los refresca `syncDerivationPowers`.
 *
 * `administrative` entra aquí aunque no sea un campo de la línea: son los datos
 * declarados de la vivienda (titular, número, piso, puerta, superficie del local
 * y resistencia de tierra) y no se derivan de la previsión, así que regenerar
 * no puede borrarlos. Antes faltaba y cada regeneración los descartaba.
 */
const USER_EDITED_DERIVATION_FIELDS = [
  'lengthM', 'maxDropPercent', 'method', 'insulation', 'circuits', 'protectionA',
  'neutralSection', 'peSection', 'controlSection', 'tubeDiameter', 'installation',
  'layout', 'layers', 'tubes', 'sectionOverride', 'gammaOverride', 'cosPhi', 'interior', 'interiorCircuits',
  'administrative',
]

/**
 * Regenerar las derivaciones desde la previsión no puede borrar el trabajo ya
 * hecho: una derivación que sigue existiendo conserva lo que el usuario editó
 * —su cuadro, sus circuitos, su longitud, su sección— y solo toma de la
 * previsión lo que es derivado. Las que ya no existen salen, las nuevas entran.
 */
export function mergeDerivations<T extends { id: string }>(previousDerivations: readonly T[] = [], nextDerivations: readonly T[] = []): T[] {
  const byId = new Map<string, T>(previousDerivations.map(derivation => [derivation.id, derivation]))
  return nextDerivations.map(fresh => {
    const previous = byId.get(fresh.id)
    if (!previous) return fresh
    const kept: Record<string, unknown> = {}
    for (const field of USER_EDITED_DERIVATION_FIELDS) {
      const value = (previous as Record<string, unknown>)[field]
      if (value !== undefined) kept[field] = value
    }
    return { ...fresh, ...kept } as T
  })
}

/** Las tres listas de filas de la previsión que generan derivación. */
const PREVISION_ROW_LISTS: ReadonlyArray<readonly [string, 'dwelling' | 'local' | 'garage']> = [
  ['housing', 'dwelling'],
  ['locals', 'local'],
  ['garages', 'garage'],
]

/**
 * Esquema posicional de las derivaciones guardadas antes de S2: el índice de la
 * fila en su lista, no su identidad. Sólo esos ids se renombran; uno declarado a
 * mano, uno fijo o uno que ya nombra a su fila se deja como está.
 */
const LEGACY_DERIVATION_ID: Record<string, RegExp> = {
  dwelling: /^dwelling-(\d+)-(\d+)$/,
  local: /^local-(\d+)$/,
  garage: /^garage-(\d+)$/,
}

/** Un id de fila válido es texto no vacío. */
function hasRowId(row: RowWithId | null | undefined): row is { id: string } {
  return row != null && typeof row.id === 'string' && row.id !== ''
}

/**
 * Renombra el id posicional de una derivación al esquema de S2, o la descarta
 * cuando la fila a la que apunta ya no existe (S5).
 *
 * La forma decide, no una guarda sobre los ids de fila (L8): un id
 * `dwelling-<fila>-<unidad>`, `local-<número>`, `garage-<número>` es posicional
 * sólo cuando su segmento de posición son todo dígitos, que es lo que produce el
 * esquema viejo. Un id generado desde una fila —los ids de fila arrancan con
 * `r`— no encaja en ese patrón y se devuelve como está.
 *
 */
function migrateDerivationId(derivation: { id?: unknown; kind?: string }, rows: Record<string, RowWithId[]>): { id?: unknown; kind?: string } | null {
  const pattern = LEGACY_DERIVATION_ID[derivation.kind ?? '']
  if (pattern == null || typeof derivation.id !== 'string') return derivation

  const match = pattern.exec(derivation.id)
  if (!match) return derivation

  const kind = derivation.kind
  const list = PREVISION_ROW_LISTS.find(([, forKind]) => forKind === kind)?.[0]
  const listRows = rows[list ?? ''] ?? []
  // Un segmento de posición que ya es el id de una fila no es un índice: el id
  // se generó con ese id de fila escrito a mano y ya está migrado (S4). Sin esto
  // la segunda pasada lo tomaría por posicional y descartaría la derivación.
  if (listRows.some(row => hasRowId(row) && row.id === match[1])) return derivation

  const row = listRows[Number(match[1])]
  // La fila eliminada se descarta como hoy: una derivación sin fila no se
  // dimensiona ni se conserva a medias.
  if (!hasRowId(row)) return null

  const migrated = kind === 'dwelling' ? `dwelling-${row.id}-${match[2]}` : `${kind}-${row.id}`
  return migrated === derivation.id ? derivation : { ...derivation, id: migrated }
}

/**
 * Reintentos con el generador antes de caer a la secuencia de reserva. Una
 * entropía constante —`crypto` bloqueado o simulado devolviendo siempre los
 * mismos bytes— repetía el mismo id tomado y el reintento sin límite colgaba la
 * migración; con tope, siempre termina.
 */
const ROW_ID_ATTEMPTS = 8

/**
 * Un id de fila que nadie usa todavía: si el generador devuelve uno ya tomado
 * —por una fila con id escrito a mano o por otra fila de esta misma pasada— se
 * pide otro, con un tope de intentos. La importación no rechaza el archivo por
 * eso (L8).
 *
 * @param {Set<unknown>} used ids ya tomados por las filas de las tres listas
 * @param {() => string} createId
 * @returns {string}
 */
function takeRowId(used: Set<unknown>, createId: () => string): string {
  for (let attempt = 0; attempt < ROW_ID_ATTEMPTS; attempt += 1) {
    const id = createId()
    if (used.has(id)) continue
    used.add(id)
    return id
  }

  // Secuencia de reserva determinista: un contador con la misma forma que un id
  // de fila —`r` y doce cifras hexadecimales—, que no puede repetirse dentro de
  // la pasada porque cada id entregado queda en `used` y el contador sólo avanza.
  let counter = 0
  let id = ''
  do {
    counter += 1
    id = `r${counter.toString(16).padStart(12, '0')}`
  } while (used.has(id))
  used.add(id)
  return id
}

/**
 * Migración de una sola vez de un proyecto guardado o importado (S3). Asigna un
 * id a cada fila que no lo tenga y renombra los ids posicionales de sus
 * derivaciones para que sigan emparejando, sin tocar ningún otro campo: las
 * superficies, estancias, circuitos, datos administrativos, longitudes,
 * secciones y calibres quedan como estaban.
 *
 * Es idempotente (S4): un snapshot ya migrado se devuelve tal cual, sin generar
 * ids nuevos ni reordenar derivaciones. `sourceKey` sigue siendo posicional (L3):
 * se recalcula en cada regeneración y lo resuelve `syncDerivationPowers` contra la
 * lista viva, así que no necesita identidad.
 *
 * @template {object} T
 * @param {T} inputs
 * @param {() => string} [createId] generador de ids; las pruebas pasan uno determinista
 * @returns {T}
 */
export function migrateProjectInputs<T extends object>(inputs: T, createId: () => string = createRowId): T {
  if (typeof inputs !== 'object' || inputs === null) return inputs

  type DerivationLike = { id?: unknown; kind?: string }
  const lists = inputs as Record<string, RowWithId[] | DerivationLike[] | undefined>
  const used = new Set<unknown>()
  for (const [field] of PREVISION_ROW_LISTS) {
    for (const row of (lists[field] as RowWithId[] | undefined) ?? []) if (hasRowId(row)) used.add(row.id)
  }

  let changed = false
  const rows: Record<string, RowWithId[]> = {}
  for (const [field] of PREVISION_ROW_LISTS) {
    const list = lists[field] as RowWithId[] | undefined
    if (!Array.isArray(list)) continue
    const migrated = list.map(row => {
      if (hasRowId(row)) return row
      changed = true
      return { ...row, id: takeRowId(used, createId) }
    })
    rows[field] = migrated
  }

  const derivations = (inputs as { derivations?: DerivationLike[] }).derivations
  let migratedDerivations: DerivationLike[] | undefined = derivations
  if (Array.isArray(derivations)) {
    const next: DerivationLike[] = []
    for (const derivation of derivations) {
      const migrated = migrateDerivationId(derivation, rows)
      if (migrated === null) {
        changed = true
        continue
      }
      if (migrated !== derivation) changed = true
      next.push(migrated)
    }
    migratedDerivations = next
  }

  if (!changed) return inputs

  const result: Record<string, unknown> = { ...(inputs as Record<string, unknown>) }
  for (const [field] of PREVISION_ROW_LISTS) {
    const original = lists[field]
    const migrated = rows[field]
    if (Array.isArray(original) && migrated.some((row, index) => row !== original[index])) result[field] = migrated
  }
  if (Array.isArray(derivations) && migratedDerivations != null) result.derivations = migratedDerivations
  return result as T
}


