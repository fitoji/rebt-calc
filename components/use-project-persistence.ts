import { useEffect, type Dispatch, type SetStateAction } from 'react'
import {
  loadCalculatorInputs,
  opensWithExample,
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
import { EXPLANATION_MODE_STORAGE_KEY, resolveExplanationMode, type ExplanationMode } from '../lib/explanation-mode.ts'
import type { InteriorConductor } from '../lib/interior-conductors.ts'
import type { InstallationType } from '../lib/installation-config.ts'
import type { LoadForecastResult } from '../lib/load-forecast.ts'
import { meterCenterFromInstallationType, type MeterCenter } from '../lib/meter-center.ts'
import { isPowerUnit } from '../lib/power-units.ts'
import { normalizeDocumentation, type Documentation } from '../lib/project-documentation.ts'
import { TAB_ORDER_STORAGE_KEY, normalizeTabOrder } from '../lib/tab-order.ts'
import { THEME_STORAGE_KEY, resolveInitialTheme, type Theme } from '../lib/theme.ts'
import type { InteriorAdministrative } from '../lib/interior-panel-inputs.ts'
import type { LineState } from '../lib/line-state.ts'
import type { ProjectInfo } from './project-info-dialog.tsx'

const SETTINGS_STORAGE_KEY = 'electrocalc-settings'
const PROJECT_INFO_STORAGE_KEY = 'electrocalc-project-info'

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

export type ProjectPersistenceSetters = {
  setTabOrder: Dispatch<SetStateAction<string[]>>
  setTabOrderLoaded: Dispatch<SetStateAction<boolean>>
  setTheme: Dispatch<SetStateAction<Theme>>
  setExplanationMode: Dispatch<SetStateAction<ExplanationMode>>
  setHousing: Dispatch<SetStateAction<HousingRow[]>>
  setLocals: Dispatch<SetStateAction<LocalRow[]>>
  setGarages: Dispatch<SetStateAction<GarageRow[]>>
  setElevators: Dispatch<SetStateAction<ElevatorRow[]>>
  setMotors: Dispatch<SetStateAction<MotorRow[]>>
  setOtherLoads: Dispatch<SetStateAction<OtherLoadRow[]>>
  setLighting: Dispatch<SetStateAction<LightingRow[]>>
  setMeterCenter: Dispatch<SetStateAction<MeterCenter>>
  setParking: Dispatch<SetStateAction<number>>
  setIrveOption: Dispatch<SetStateAction<number>>
  setInteriorConductor: Dispatch<SetStateAction<InteriorConductor>>
  setDocumentation: Dispatch<SetStateAction<Documentation>>
  setLga: Dispatch<SetStateAction<LineState>>
  setLineTouched: Dispatch<SetStateAction<boolean>>
  setLgaPowerMode: Dispatch<SetStateAction<'auto' | 'manual'>>
  setDi: Dispatch<SetStateAction<LineState>>
  setDerivations: Dispatch<SetStateAction<PersistedDerivation[]>>
  setSelectedDerivationId: Dispatch<SetStateAction<string | null>>
  setSettings: Dispatch<SetStateAction<CalculationSettings>>
  setProjectInfo: Dispatch<SetStateAction<ProjectInfo>>
  setStorageLoaded: Dispatch<SetStateAction<boolean>>
}

export type ProjectPersistenceOptions = {
  tabOrder: string[]
  tabOrderLoaded: boolean
  settings: CalculationSettings
  projectInfo: ProjectInfo
  storageLoaded: boolean
  onOpenExample: () => void
  setters: ProjectPersistenceSetters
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
  settings,
  projectInfo,
  storageLoaded,
  onOpenExample,
  setters,
}: ProjectPersistenceOptions): void {
  const {
    setTabOrder,
    setTabOrderLoaded,
    setTheme,
    setExplanationMode,
    setHousing,
    setLocals,
    setGarages,
    setElevators,
    setMotors,
    setOtherLoads,
    setLighting,
    setMeterCenter,
    setParking,
    setIrveOption,
    setInteriorConductor,
    setDocumentation,
    setLga,
    setLineTouched,
    setLgaPowerMode,
    setDi,
    setDerivations,
    setSelectedDerivationId,
    setSettings,
    setProjectInfo,
    setStorageLoaded,
  } = setters

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(TAB_ORDER_STORAGE_KEY)
      if (saved) setTabOrder(parseStoredTabOrder(saved))
    } catch { /* un storage malformado no debe romper la barra */ }
    // Marca que ya se leyó: guardar antes sobrescribiría el orden del usuario
    // durante el doble montaje de StrictMode.
    setTabOrderLoaded(true)
  }, [setTabOrder, setTabOrderLoaded])

  useEffect(() => {
    if (!tabOrderLoaded) return
    try { window.localStorage.setItem(TAB_ORDER_STORAGE_KEY, JSON.stringify(tabOrder)) } catch { /* storage can be unavailable */ }
  }, [tabOrder, tabOrderLoaded])

  useEffect(() => {
    let stored: string | null = null
    try { stored = window.localStorage.getItem(THEME_STORAGE_KEY) } catch { /* storage can be unavailable */ }
    const applied = document.documentElement.classList.contains('dark') ? 'dark' : 'light'
    const initial = resolveInitialTheme(stored ?? applied)
    setTheme(initial)
    document.documentElement.classList.toggle('dark', initial === 'dark')
  }, [setTheme])

  useEffect(() => {
    let stored: string | null = null
    try { stored = window.localStorage.getItem(EXPLANATION_MODE_STORAGE_KEY) } catch { /* storage can be unavailable */ }
    const initial = resolveExplanationMode(stored) as ExplanationMode
    setExplanationMode(initial)
    document.documentElement.dataset.explanationMode = initial
  }, [setExplanationMode])

  useEffect(() => {
    let restored = false
    try {
      const savedInputs = loadCalculatorInputs(window.localStorage)
      if (savedInputs) {
        restored = true
        setHousing(savedInputs.housing)
        setLocals(savedInputs.locals)
        setGarages(savedInputs.garages)
        setElevators(savedInputs.elevators)
        setMotors(savedInputs.motors)
        setOtherLoads(savedInputs.otherLoads)
        if (savedInputs.lighting) setLighting(savedInputs.lighting)
        if (savedInputs.meterCenter) setMeterCenter(savedInputs.meterCenter)
        else setMeterCenter(meterCenterFromInstallationType(savedInputs.installationType))
        setParking(savedInputs.parking)
        setIrveOption(savedInputs.irveOption)
        if (savedInputs.interiorConductor) setInteriorConductor(savedInputs.interiorConductor)
        setDocumentation(normalizeDocumentation(savedInputs.documentation))
        if (savedInputs.lga) { setLga(savedInputs.lga as LineState); setLineTouched(true) }
        if (savedInputs.lgaPowerMode) setLgaPowerMode(savedInputs.lgaPowerMode)
        if (savedInputs.di) { setDi(savedInputs.di as LineState); setLineTouched(true) }
        if (savedInputs.derivations) {
          setDerivations(savedInputs.derivations as PersistedDerivation[])
          setSelectedDerivationId((savedInputs.derivations as PersistedDerivation[])[0]?.id ?? null)
        }
      }
    } catch { /* Local storage may be unavailable in private browsing. */ }

    try {
      const saved = window.localStorage.getItem(SETTINGS_STORAGE_KEY)
      if (saved) {
        try {
          setSettings(parseStoredSettings(saved))
        } catch { window.localStorage.removeItem(SETTINGS_STORAGE_KEY) }
      }
    } catch { /* Keep default calculation parameters when storage is unavailable. */ }

    try {
      const savedProject = window.localStorage.getItem(PROJECT_INFO_STORAGE_KEY)
      if (savedProject) {
        try { setProjectInfo(parseStoredProjectInfo(savedProject)) } catch { window.localStorage.removeItem(PROJECT_INFO_STORAGE_KEY) }
      }
    } catch { /* Keep project information empty when storage is unavailable. */ }

    // Sin proyecto guardado y sin un vaciado deliberado: se abre con el edificio de
    // ejemplo, que es el documento de trabajo de referencia. Así la primera pantalla
    // enseña números y citas reales en vez de una tabla de ceros.
    if (opensWithExample(window.localStorage, restored)) onOpenExample()

    setStorageLoaded(true)
  }, [])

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
  setSaveStatus: Dispatch<SetStateAction<SaveStatus>>
}

/**
 * Guarda las entradas del proyecto y la instantánea de documentación en cada
 * cambio, y publica el estado real del guardado. Se llama donde estaba el
 * efecto original, después de la previsión, para no cambiar el orden de efectos.
 */
export function useProjectAutosave({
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
  setSaveStatus,
}: ProjectAutosaveOptions): void {
  useEffect(() => {
    if (!storageLoaded) return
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
  }, [storageLoaded, housing, locals, garages, elevators, motors, otherLoads, lighting, installationType, meterCenter, documentation, parking, irveOption, interiorConductor, lga, lgaPowerMode, di, derivations, lineTouched, result])
}
