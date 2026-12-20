/**
 * Geometría y rótulos del croquis del proyecto (elevación orientativa).
 *
 * Módulo puro: sin React, sin DOM, sin Tailwind. Adapta las reglas de la
 * referencia `data/croquis/` a los datos del proyecto (viviendas, plantas,
 * locales, aparcamiento, garajes e IRVE) y concentra las decisiones del plan
 * 011 en un único objeto `CroquisSpec` que el componente SVG sólo dibuja.
 *
 * Reglas de honestidad:
 *   - El cajetín dice «Croquis orientativo · sin escala»; nunca se rotula una
 *     escala gráfica (`ESC 1:100`) ni cotas de proyecto.
 *   - Las cotas del dibujo son convenciones de la referencia (3 m por planta y
 *     el ancho total derivado de las unidades), rotuladas como aproximadas.
 *
 * D1 (plantas): el número de plantas llega de `meterCenter.buildingFloors` con
 * fallback 1 (`Number.isInteger(n) && n >= 1 ? n : 1`), porque la UI puede
 * dejar `NaN` en memoria si el campo de texto recibe algo no numérico.
 * D5 C (garajes): una fila se dibuja si `plazas > 0 || area > 0`; el rótulo
 * muestra `N plazas` si hay plazas y, si no, la superficie en m². La fila 0/0
 * queda afuera.
 */

import { IRVE_OPTIONS, irveForecastSpots } from './irve-forecast.ts'

/** Dimensiones de la lámina (mismas que la referencia, viewBox 860×560). */
export const CROQUIS_VIEW_W = 860
export const CROQUIS_VIEW_H = 560
/** Línea de terreno dentro de la lámina, en px. */
export const CROQUIS_GROUND_Y = 440
/** Convención de la referencia para las cotas aproximadas: 25 px por metro. */
export const CROQUIS_PX_PER_METER = 25
/** Nota fija del cajetín: el croquis no es un plano a escala. */
export const CROQUIS_SHEET_NOTE = 'Croquis orientativo · sin escala'

export type CroquisTipologia = 'edificio' | 'adosada' | 'aislada'

export interface CroquisGarage {
  ventilation: 'Forzada' | 'Natural'
  plazas: number
  area: number
}

export interface CroquisLocals {
  /** Número de locales en planta baja. */
  count: number
  /** Suma de superficies de esos locales, en m². */
  area: number
}

export interface CroquisInputs {
  /** Σ `housing[].homes` (viviendas, no grupos). */
  homes: number
  /** `meterCenter.buildingFloors`; fallback 1 si no es entero ≥ 1. */
  floors: number
  locals: CroquisLocals
  /** Plazas de aparcamiento en superficie (`parking`). */
  parking: number
  garages: CroquisGarage[]
  /** Escenario IRVE (1–3, ver `IRVE_OPTIONS`). */
  irveOption: number
  /** Potencia total del proyecto en W (`result.total`). */
  powerW: number
}

export interface CroquisGeometry {
  /** Ancho total del bloque, en px. */
  totalW: number
  /** Ancho de cada bloque/unidad, en px (en edificio coincide con `totalW`). */
  unitW: number
  /** Bloques de ancho `unitW`: adosada 2, aislada 1, edificio 1 bloque único. */
  units: number
  /** Altura de cada planta en px: 40 con ≥ 5 plantas, 56 si no. */
  floorH: number
  /** Plantas normalizadas (entero ≥ 1). */
  levels: number
}

export interface CroquisGarageData {
  plazas: number
  area: number
  /** `N plazas` si hay plazas; si no, `M m²`. */
  label: string
}

export interface CroquisTitleBlock {
  powerW: number
  homes: number
  levels: number
  /** Plazas de la playa de aparcamiento en superficie. */
  parkingSpots: number
  /** Nº de filas de garaje dibujables (D5 C). */
  garageCount: number
  /** Σ plazas de esas filas de garaje. */
  garagePlazas: number
  /** Plazas totales del proyecto: aparcamiento + garajes dibujables. */
  totalSpots: number
  localsCount: number
  localsAreaM2: number
}

export interface CroquisLabels {
  /** Título por tipología, en mayúsculas como la lámina. */
  title: string
  /** `ELEVACIÓN · N PLANTAS · M VIVIENDAS`. */
  subtitle: string
  /** «Croquis orientativo · sin escala». */
  sheetNote: string
  /** Etiqueta del poste EV según `irveOption`; vacía si no se dibuja. */
  ev: string
  /** Cota horizontal aproximada: `≈ 12,40 m`. */
  width: string
  /** Cota vertical aproximada: `≈ 9,00 m` (3 m por planta). */
  height: string
  /** «Aparcamiento · N plazas»; vacía si no hay plazas en superficie. */
  surfaceParking: string
  /** «Garaje · vent. forzada · N plazas» (o `M m²`); vacía si no se dibuja. */
  forcedGarage: string
  /** «Garaje · vent. natural · N plazas» (o `M m²`); vacía si no se dibuja. */
  naturalGarage: string
  /** «Locales en planta baja · N · M m²»; vacía si no hay locales. */
  locals: string
}

export interface CroquisSpec {
  tipologia: CroquisTipologia
  geometry: CroquisGeometry
  hasSurfaceParking: boolean
  hasForcedGarage: boolean
  hasNaturalGarage: boolean
  hasLocals: boolean
  hasEv: boolean
  isEmpty: boolean
  /** Hay viviendas que dibujar (con 0 no se pintan ventanas de vivienda). */
  hasDwellingWindows: boolean
  /**
   * Ventanas de vivienda por planta: en edificio `min(viviendas, 6)` (0 sin
   * viviendas); en adosada/aislada 2 por unidad.
   */
  windowsPerFloor: number
  /** Plazas que cubre la previsión IRVE (0 si no se dibuja poste EV). */
  evSpots: number
  forcedGarage: CroquisGarageData | null
  naturalGarage: CroquisGarageData | null
  labels: CroquisLabels
  titleBlock: CroquisTitleBlock
}

const EV_LABELS: Record<number, string> = {
  [IRVE_OPTIONS.allWithoutSpl]: 'Recarga VE · todas las plazas sin SPL (Cs = 1)',
  [IRVE_OPTIONS.allWithSpl]: 'Recarga VE · todas las plazas con SPL (Cs = 0,3)',
  [IRVE_OPTIONS.legalMinimum]: 'Recarga VE · mínimo legal 10 % de las plazas',
}

function toCount(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return 0
  return Math.floor(value)
}

function toArea(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return 0
  return value
}

function toPower(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return 0
  return value
}

function formatDecimal(value: number): string {
  return value.toFixed(2).replace('.', ',')
}

function formatPlazas(plazas: number): string {
  return `${plazas} ${plazas === 1 ? 'plaza' : 'plazas'}`
}

function formatArea(area: number): string {
  const rounded = Math.round(area * 100) / 100
  const text = Number.isInteger(rounded) ? String(rounded) : String(rounded).replace('.', ',')
  return `${text} m²`
}

/**
 * Tipología según viviendas: ≥ 3 edificio, 2 adosada, 1 aislada.
 *
 * Con 0 viviendas no hay adosada ni aislada que dibujar: se usa el bloque de
 * edificio **sin ventanas de vivienda**, porque el proyecto puede tener sólo
 * locales, aparcamiento o garajes.
 */
function tipologiaFor(homes: number): CroquisTipologia {
  if (homes >= 3) return 'edificio'
  if (homes === 2) return 'adosada'
  if (homes === 1) return 'aislada'
  return 'edificio'
}

function garageSummary(rows: CroquisGarage[]): CroquisGarageData | null {
  if (rows.length === 0) return null
  const plazas = rows.reduce((sum, row) => sum + toCount(row.plazas), 0)
  const area = rows.reduce((sum, row) => sum + toArea(row.area), 0)
  return {
    plazas,
    area,
    // D5 C: el rótulo lleva el dato que existe.
    label: plazas > 0 ? formatPlazas(plazas) : formatArea(area),
  }
}

/** Deriva el croquis completo (geometría, elementos activos y rótulos). */
export function croquisSpec(inputs: CroquisInputs): CroquisSpec {
  const homes = toCount(inputs.homes)
  const localsCount = toCount(inputs.locals?.count)
  // D1: entero ≥ 1, fallback 1 (0, 1.5, NaN, negativos o ausentes → 1).
  const declaredLevels = Number.isInteger(inputs.floors) && inputs.floors >= 1 ? inputs.floors : 1
  // S7: con locales y viviendas, el local ocupa la planta baja y las viviendas
  // van en las plantas superiores. Si lo declarado es una sola planta, se
  // dibuja una planta de viviendas sobre el local (mínimo 2 niveles); si ya hay
  // dos o más, las plantas declaradas incluyen la PB del local.
  const levels = localsCount > 0 && homes > 0 ? Math.max(declaredLevels, 2) : declaredLevels
  const localsArea = toArea(inputs.locals?.area)
  const parking = toCount(inputs.parking)
  const powerW = toPower(inputs.powerW)
  const irveOption = inputs.irveOption

  const tipologia = tipologiaFor(homes)

  // Anchos de la referencia (px): edificio centrado con tope 420, adosada
  // 2×150 y aislada 180.
  const floorH = levels >= 5 ? 40 : 56
  let totalW: number
  let unitW: number
  let units: number
  if (tipologia === 'edificio') {
    totalW = Math.min(420, 220 + 22 * homes)
    unitW = totalW
    units = 1
  } else if (tipologia === 'adosada') {
    unitW = 150
    units = 2
    totalW = unitW * units
  } else {
    unitW = 180
    units = 1
    totalW = unitW
  }

  const hasDwellingWindows = homes > 0
  const windowsPerFloor = tipologia === 'edificio'
    ? (homes > 0 ? Math.min(homes, 6) : 0)
    : 2

  // D5 C: una fila de garaje se dibuja si declaró plazas o superficie; la
  // fila 0/0 (como el Garaje 2 Natural del ejemplo semilla) queda afuera.
  const garageRows = Array.isArray(inputs.garages) ? inputs.garages : []
  const drawableGarages = garageRows.filter(row =>
    toCount(row.plazas) > 0 || toArea(row.area) > 0,
  )
  const forcedGarage = garageSummary(drawableGarages.filter(row => row.ventilation === 'Forzada'))
  const naturalGarage = garageSummary(drawableGarages.filter(row => row.ventilation === 'Natural'))

  const hasSurfaceParking = parking > 0
  const hasForcedGarage = forcedGarage !== null
  const hasNaturalGarage = naturalGarage !== null
  const hasLocals = localsCount > 0

  const hasEv = hasSurfaceParking && Object.hasOwn(EV_LABELS, irveOption)
  const evSpots = hasEv ? irveForecastSpots({ parking, option: irveOption }) : 0

  const isEmpty = homes === 0 && !hasLocals && drawableGarages.length === 0 && parking === 0

  const garagePlazas = drawableGarages.reduce((sum, row) => sum + toCount(row.plazas), 0)

  const title = tipologia === 'edificio'
    ? (homes > 0 ? `EDIFICIO DE ${homes} VIVIENDAS` : 'EDIFICIO SIN VIVIENDAS')
    : tipologia === 'adosada'
      ? 'VIVIENDAS ADOSADAS'
      : 'VIVIENDA UNIFAMILIAR'

  const subtitle = `ELEVACIÓN · ${levels} ${levels === 1 ? 'PLANTA' : 'PLANTAS'} · ${homes} ${homes === 1 ? 'VIVIENDA' : 'VIVIENDAS'}`

  return {
    tipologia,
    geometry: { totalW, unitW, units, floorH, levels },
    hasSurfaceParking,
    hasForcedGarage,
    hasNaturalGarage,
    hasLocals,
    hasEv,
    isEmpty,
    hasDwellingWindows,
    windowsPerFloor,
    evSpots,
    forcedGarage,
    naturalGarage,
    labels: {
      title,
      subtitle,
      sheetNote: CROQUIS_SHEET_NOTE,
      ev: hasEv ? EV_LABELS[irveOption] : '',
      width: `≈ ${formatDecimal(totalW / CROQUIS_PX_PER_METER)} m`,
      height: `≈ ${formatDecimal(levels * 3)} m`,
      surfaceParking: hasSurfaceParking ? `Aparcamiento · ${formatPlazas(parking)}` : '',
      forcedGarage: forcedGarage ? `Garaje · vent. forzada · ${forcedGarage.label}` : '',
      naturalGarage: naturalGarage ? `Garaje · vent. natural · ${naturalGarage.label}` : '',
      locals: hasLocals
        ? `Locales en planta baja · ${localsCount} · ${formatArea(localsArea)}`
        : '',
    },
    titleBlock: {
      powerW,
      homes,
      levels,
      parkingSpots: parking,
      garageCount: drawableGarages.length,
      garagePlazas,
      totalSpots: parking + garagePlazas,
      localsCount,
      localsAreaM2: localsArea,
    },
  }
}
