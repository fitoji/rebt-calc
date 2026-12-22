import { useEffect, useState } from 'react'
import {
  saveCalculatorInputs,
  saveDocumentationSnapshot,
  type ElevatorRow,
  type GarageRow,
  type HousingRow,
  type LightingRow,
  type LocalRow,
  type MotorRow,
  type OtherLoadRow,
} from '../lib/calculator-storage.ts'
import { DEFAULT_CALCULATION_SETTINGS, type CalculationSettings } from '../lib/calculation-settings.ts'
import type { InteriorConductor } from '../lib/interior-conductors.ts'
import type { InstallationType } from '../lib/installation-config.ts'
import type { LoadForecastResult } from '../lib/load-forecast.ts'
import type { MeterCenter } from '../lib/meter-center.ts'
import { isPowerUnit } from '../lib/power-units.ts'
import type { Documentation } from '../lib/project-documentation.ts'
import { PROJECT_SORT_STORAGE_KEY, normalizeProjectSort, type ProjectSort } from '../lib/proyectos-sort.ts'
import { TAB_ORDER_STORAGE_KEY, normalizeTabOrder } from '../lib/tab-order.ts'
import type { InteriorAdministrative } from '../lib/interior-panel-inputs.ts'
import type { LineState } from '../lib/line-state.ts'
import type { ProjectInfo } from './project-info-dialog.tsx'

export const SETTINGS_STORAGE_KEY = 'electrocalc-settings'
export const PROJECT_INFO_STORAGE_KEY = 'electrocalc-project-info'

/**
 * El proyecto sin datos: la forma inicial del membrete y la que deja «Limpiar».
 * Los campos de la hoja 2 nacen vacíos y sin declarar, nunca con un valor puesto.
 */
export const emptyProjectInfo: ProjectInfo = {
  companyName: '',
  companyNif: '',
  companyAddress: '',
  workAddress: '',
  phone: '',
  email: '',
  installerNumber: '',
  logo: '',
  titularName: '',
  uso: '',
  addressCity: '',
  addressPostalCode: '',
  floors: '',
  installType: '',
  distributorName: '',
}

/** Una derivación tal como viaja en el snapshot persistido. */
export type PersistedDerivation = LineState & {
  id: string
  kind: 'dwelling' | 'local' | 'common-services' | 'garage' | 'irve' | 'custom'
  label: string
  sourceKey: string | null
  system: 'single-phase' | 'three-phase'
  housingAreaM2?: number
  housingDeclaredGrade?: 'Básica' | 'Elevada'
  administrative?: InteriorAdministrative
  interior?: { contractedPowerW: number; circuits: number; hasSurge: boolean; disabledCircuits?: string[] }
  interiorCircuits?: Array<{ id: string; description: string; use: 'alumbrado' | 'otros'; powerW: number; lengthM: number }>
}

export type SaveStatus = { state: 'pendiente' | 'guardado' | 'error'; message: string }

/**
 * Fusiona los parámetros guardados con los de fábrica. La unidad se valida al
 * leer: un valor desconocido cae a vatios sin descartar el resto.
 */
export function parseStoredSettings(raw: string): CalculationSettings {
  const parsed = JSON.parse(raw) as Partial<CalculationSettings>
  return {
    ...DEFAULT_CALCULATION_SETTINGS,
    ...parsed,
    powerUnit: isPowerUnit(parsed.powerUnit) ? parsed.powerUnit : 'W',
  }
}

/** Fusiona el membrete guardado con el vacío: una clave ausente queda vacía. */
export function parseStoredProjectInfo(raw: string): ProjectInfo {
  const parsed = JSON.parse(raw) as Partial<ProjectInfo>
  return { ...emptyProjectInfo, ...parsed }
}

/** Un membrete sin ningún dato declarado no se escribe en el almacenamiento. */
export function isProjectInfoEmpty(info: ProjectInfo): boolean {
  return Object.values(info).every(value => !value)
}

/** Valida el orden de pestañas guardado y completa las que falten. */
export function parseStoredTabOrder(raw: string): string[] {
  return normalizeTabOrder(JSON.parse(raw))
}

/** Valida el orden de la lista de proyectos guardado; un valor raro cae en «más recientes». */
export function parseStoredProjectSort(raw: string): ProjectSort {
  return normalizeProjectSort(JSON.parse(raw))
}


export type ProjectPersistenceOptions = {
  tabOrder: string[]
  tabOrderLoaded: boolean
  projectSort: ProjectSort
  projectSortLoaded: boolean
  settings: CalculationSettings
  projectInfo: ProjectInfo
  storageLoaded: boolean
}

/**
 * Restaura y guarda las preferencias y el proyecto en localStorage.
 *
 * Los siete efectos se declaran en el mismo orden que tenían en el componente:
 * el orden de las pestañas y el tema primero, la restauración del proyecto
 * después, y al final los guardados de parámetros y membrete. La instantánea de
 * las entradas se persiste en `useProjectAutosave`, que se llama más tarde
 * porque depende de la previsión ya calculada.
 */
export function useProjectPersistence({
  tabOrder,
  tabOrderLoaded,
  projectSort,
  projectSortLoaded,
  settings,
  projectInfo,
  storageLoaded,
}: ProjectPersistenceOptions): void {

  useEffect(() => {
    if (!tabOrderLoaded) return
    try { window.localStorage.setItem(TAB_ORDER_STORAGE_KEY, JSON.stringify(tabOrder)) } catch { /* storage can be unavailable */ }
  }, [tabOrder, tabOrderLoaded])
  useEffect(() => {
    if (!projectSortLoaded) return
    try { window.localStorage.setItem(PROJECT_SORT_STORAGE_KEY, JSON.stringify(projectSort)) } catch { /* storage can be unavailable */ }
  }, [projectSort, projectSortLoaded])
  useEffect(() => {
    if (!storageLoaded) return
    try { window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings)) } catch { /* Storage failure does not block calculator use. */ }
  }, [settings, storageLoaded])

  useEffect(() => {
    if (!storageLoaded) return
    try {
      if (isProjectInfoEmpty(projectInfo)) {
        window.localStorage.removeItem(PROJECT_INFO_STORAGE_KEY)
        return
      }
      window.localStorage.setItem(PROJECT_INFO_STORAGE_KEY, JSON.stringify(projectInfo))
    } catch { /* Storage failure does not block calculator use. */ }
  }, [projectInfo, storageLoaded])
}

export type ProjectAutosaveOptions = {
  /** El camino localStorage sólo persiste cuando la capa SQLite no está disponible. */
  enabled?: boolean
  storageLoaded: boolean
  housing: HousingRow[]
  locals: LocalRow[]
  garages: GarageRow[]
  elevators: ElevatorRow[]
  motors: MotorRow[]
  otherLoads: OtherLoadRow[]
  lighting: LightingRow[]
  installationType: InstallationType
  meterCenter: MeterCenter
  documentation: Documentation
  parking: number
  irveOption: number
  interiorConductor: InteriorConductor
  lga: LineState
  lgaPowerMode: 'auto' | 'manual'
  di: LineState
  derivations: PersistedDerivation[]
  lineTouched: boolean
  result: LoadForecastResult
}

/**
 * Guarda las entradas del proyecto y la instantánea de documentación en cada
 * cambio, y publica el estado real del guardado. Se llama donde estaba el
 * efecto original, después de la previsión, para no cambiar el orden de efectos.
 * Cuando la capa de proyectos con IndexedDB está activa, el autosave debounced
 * de la sesión es el que persiste y este efecto de fallback queda inactivo.
 */
export function useProjectAutosave({
  enabled = true,
  storageLoaded,
  housing,
  locals,
  garages,
  elevators,
  motors,
  otherLoads,
  lighting,
  installationType,
  meterCenter,
  documentation,
  parking,
  irveOption,
  interiorConductor,
  lga,
  lgaPowerMode,
  di,
  derivations,
  lineTouched,
  result,
}: ProjectAutosaveOptions): SaveStatus {
  const [saveStatus, setSaveStatus] = useState<SaveStatus>({ state: 'pendiente', message: '' })

  useEffect(() => {
    if (!storageLoaded || !enabled) return
    const savedProject = saveCalculatorInputs(window.localStorage, {
      housing, locals, garages, elevators, motors, otherLoads, lighting, installationType, meterCenter, documentation, parking, irveOption, interiorConductor,
      lga: lineTouched ? lga : null,
      lgaPowerMode,
      di: lineTouched ? di : null,
      derivations: derivations.length > 0 ? derivations : undefined,
    })
    // La instantánea sale de la previsión ya calculada: /requisitos clasifica
    // estos números con ITC-BT-04 en lugar de repetir P1–P5 por su cuenta.
    const savedSnapshot = saveDocumentationSnapshot(window.localStorage, {
      totalW: result.total,
      homes: result.homes,
      localPowers: result.localPowers,
      localTypes: locals.map(row => row.type),
      garages: garages.map(row => ({ name: row.name, ventilation: row.ventilation, plazas: row.plazas })),
      irvePowerW: result.p5,
      cgpCount: meterCenter.concentrations,
      hasLiftingMachines: elevators.length > 0 || motors.length > 0,
    })
    const failure = !savedProject.ok ? savedProject : !savedSnapshot.ok ? savedSnapshot : null
    setSaveStatus(failure
      ? { state: 'error', message: failure.message }
      : { state: 'guardado', message: '' })
  }, [enabled, storageLoaded, housing, locals, garages, elevators, motors, otherLoads, lighting, installationType, meterCenter, documentation, parking, irveOption, interiorConductor, lga, lgaPowerMode, di, derivations, lineTouched, result])

  return saveStatus
}
