/**
 * Mapeo de los datos del proyecto y su previsión de cargas a las entradas del
 * croquis (`CroquisInputs`, `lib/croquis.ts`), según la tabla del plan 011 §5.
 *
 * Módulo puro: sin React, sin DOM, sin Tailwind y con tipos estructurales
 * mínimos para no arrastrar los tipos de la app:
 *   - `inputs` admite `Pick<CalculatorInputs, 'housing' | 'locals' | 'garages'
 *     | 'parking' | 'irveOption' | 'meterCenter'>`.
 *   - `result` admite `Pick<LoadForecastResult, 'total'>` (el resultado de
 *     `computeLoadForecast`, o un objeto con `{ total }`).
 *
 * Las viviendas se suman por filas (`Σ housing[].homes`, redondeadas y no
 * negativas como en `project-model.ts`), no por número de filas. Las plantas
 * salen de `projectInfo.floors` («Número de plantas», entero ≥ 1) y, si está
 * vacío o no es válido, de `meterCenter.buildingFloors` con el fallback de D1
 * (`Number.isInteger(n) && n >= 1 ? n : 1`).
 */

import type { CroquisGarage, CroquisInputs } from './croquis.ts'

/** Fila de viviendas del proyecto: sólo interesa la cantidad de viviendas. */
export interface CroquisProjectHousingRow {
  homes: number
}

/** Fila de locales del proyecto: sólo interesa su superficie. */
export interface CroquisProjectLocalRow {
  area: number
}

/** Fila de garajes del proyecto, tal como se pasa al croquis. */
export interface CroquisProjectGarageRow {
  ventilation: 'Forzada' | 'Natural'
  plazas: number
  area: number
}

/** Bloque de centralización del que sólo se leen las plantas del edificio (D1). */
export interface CroquisProjectMeterCenter {
  buildingFloors?: number
}

/** Datos administrativos del proyecto que alimentan el croquis (D1 revisada). */
export interface CroquisProjectInfo {
  floors?: string
}

/** Datos del proyecto que alimentan el croquis. */
export interface CroquisProjectInputs {
  housing: readonly CroquisProjectHousingRow[]
  locals: readonly CroquisProjectLocalRow[]
  garages: readonly CroquisProjectGarageRow[]
  parking: number
  irveOption: number
  meterCenter?: CroquisProjectMeterCenter | null
}

/** Resultado de la previsión del que sólo se lee la potencia total. */
export interface CroquisProjectPowerResult {
  total: number
}

function projectHomes(row: CroquisProjectHousingRow): number {
  const homes = row.homes
  if (typeof homes !== 'number' || !Number.isFinite(homes)) return 0
  return Math.max(0, Math.round(homes))
}

function projectLocalArea(row: CroquisProjectLocalRow): number {
  const area = row.area
  if (typeof area !== 'number' || !Number.isFinite(area) || area <= 0) return 0
  return area
}

function projectFloors(
  meterCenter: CroquisProjectMeterCenter | null | undefined,
  projectInfo: CroquisProjectInfo | null | undefined,
): number {
  const declaredFloors = projectInfo?.floors
  if (typeof declaredFloors === 'string') {
    const trimmed = declaredFloors.trim()
    const parsed = Number(trimmed)
    if (trimmed !== '' && Number.isInteger(parsed) && parsed >= 1) return parsed
  }
  const floors = meterCenter?.buildingFloors
  return typeof floors === 'number' && Number.isInteger(floors) && floors >= 1 ? floors : 1
}

/**
 * Construye las entradas del croquis a partir del proyecto y de su previsión.
 *
 * @param inputs filas de viviendas, locales y garajes, plazas de aparcamiento,
 *               escenario IRVE y plantas del edificio (D1).
 * @param result previsión de cargas; `result.total` es la P total del cajetín.
 * @param projectInfo datos administrativos del proyecto; `floors` («Número de
 *                    plantas») gana a `meterCenter.buildingFloors` si es un
 *                    entero ≥ 1 (D1 revisada).
 */
export function croquisInputsFromProject(
  inputs: CroquisProjectInputs,
  result: CroquisProjectPowerResult,
  projectInfo?: CroquisProjectInfo | null,
): CroquisInputs {
  const homes = inputs.housing.reduce((sum, row) => sum + projectHomes(row), 0)
  const garages: CroquisGarage[] = inputs.garages.map(row => ({
    ventilation: row.ventilation,
    plazas: row.plazas,
    area: row.area,
  }))
  const locals = {
    count: inputs.locals.length,
    area: inputs.locals.reduce((sum, row) => sum + projectLocalArea(row), 0),
  }

  return {
    homes,
    floors: projectFloors(inputs.meterCenter, projectInfo),
    locals,
    parking: inputs.parking,
    garages,
    irveOption: inputs.irveOption,
    powerW: result.total,
  }
}
