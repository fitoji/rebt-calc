'use client'

import { useEffect, useMemo, useRef, useState, type Dispatch, type ReactNode, type RefObject, type SetStateAction } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import { Check, ChevronDown, ChevronRight, Download, FolderOpen, GripVertical, Menu as MenuIcon, RotateCcw, Trash2, Building2, Table2, SlidersHorizontal, FileJson, HelpCircle, ClipboardCheck, Moon, Sun, Maximize2, Minimize2, PanelRightClose, PanelRightOpen, TriangleAlert } from 'lucide-react'
import { Menu } from '@base-ui/react/menu'
import { HOUSING_POWER_STEPS } from '../lib/normative-tables.ts'
import { clearProjectData, loadCalculatorInputs, marksClearedProject, opensWithExample, readProjectExport, setClearedProjectMark, type CalculatorInputs, type DocumentationSnapshot, type ProjectInfo as StoredProjectInfo } from '../lib/calculator-storage.ts'
import { DEFAULT_CALCULATION_SETTINGS } from '../lib/calculation-settings.ts'
import { itaPowerW } from '../lib/service-loads.ts'
import { computeLoadForecast } from '../lib/load-forecast.ts'
import { emptyLighting, exampleGarages, exampleLighting, exampleLocals, initialHousing } from '../lib/load-examples.ts'
import { buildMarkdownReport, buildPlainTextReport } from '../lib/export-formats.ts'
import { limitsForInstallation, type InstallationType } from '../lib/installation-config.ts'
import { DEFAULT_METER_CENTER, evaluateMeterCenter, installationTypeFor, meterCenterFromInstallationType, normalizeMeterCenterForDwellings, suggestMeterCount } from '../lib/meter-center.ts'
import { DEFAULT_DOCUMENTATION, normalizeDocumentation, type Documentation } from '../lib/project-documentation.ts'
import type { MeterCenterState } from '@/components/meter-center-card'
import { DOCUMENTATION_CRITERIA } from '../lib/documentation-criteria.ts'
import { EMPTY_INTERIOR_ADMINISTRATIVE, type InteriorAdministrative, type InteriorDwelling } from '../lib/interior-panel-inputs.ts'
import type { CircuitRow, CircuitSupply } from '@/components/interior-circuits-panel'
import { defaultCircuitsFor, evaluateInterior, resolveInterior } from '../lib/interior-installation.ts'
import { housingCircuitsFor, resolveC4Split } from '../lib/housing-circuits.ts'
import { igaForDerivation } from '../lib/housing-supply.ts'
import { BASIC_MAX_SURFACE_M2, electrificationGradeWarning } from '../lib/electrification-grade.ts'
import { explainLineCalculation, explainLoadForecast, explainMeterCenter } from '../lib/calculation-explanations.ts'
import { SiteFooter } from '@/components/site-footer'
import { SiteHeader } from '@/components/site-header'
import { ProyectosTab } from '@/components/proyectos-tab'
import { useProjects } from '@/components/use-projects'
import { slugifyProjectName } from '../lib/projects-db.ts'
import { nextTheme, THEME_STORAGE_KEY, resolveInitialTheme, toggleLabel, type Theme } from '../lib/theme.ts'
import { EXPLANATION_MODE_STORAGE_KEY, explanationModeLabel, resolveExplanationMode } from '../lib/explanation-mode.ts'
import { formatPower, formatPowerValue } from '../lib/power-units.ts'
import { Button } from '@/components/ui/button'
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsIndicator, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { computeLine, LineTablesDialog, diResultElements, lgaResultElements, type ExplanationMode, type LineState, type TableKey } from '@/components/line-modules'
import { buildDerivations, calculateProject, mergeDerivations, recommendedProtectionFor, syncDerivationPowers } from '../lib/project-model.ts'
import { buildLoadReport } from '../lib/load-report.ts'
import { buildLoadReportPdf } from '../lib/load-report-pdf.ts'
import { lgaNeutralSection, protectiveSection } from '../lib/conductor-sections.ts'
import { defaultLineState } from '../lib/line-state.ts'
import { Elec3PreviewDialog } from '@/components/elec3-preview'
import { Elec2PreviewDialog } from '@/components/elec2-preview'
import { buildDwellingDocument } from '../lib/elec3.ts'
import { dwellingDocumentInput } from '../lib/elec3-dwelling.ts'
import { DEFAULT_INTERIOR_CONDUCTOR, type InteriorConductor } from '../lib/interior-conductors.ts'
import { RailResult, type RailDwellingSummary, type RailLineSummary, type RailSelectedDerivation } from '@/components/rail-result'
import { computeVisibleTabs, cuadrosHasEdits, resolveActiveTab } from '../lib/tab-visibility.ts'
import { collectProjectIssues } from '../lib/project-warnings.ts'
import { TAB_ORDER_STORAGE_KEY, normalizeTabOrder, orderVisibleTabs } from '../lib/tab-order.ts'
import { useTabReorder } from '@/components/use-tab-reorder'
import { CalculationSettingsDialog } from '@/components/calculation-settings-dialog'
import { ProjectInfoDialog } from '@/components/project-info-dialog'
import type { ProjectInfo } from '@/components/project-info-dialog'
import { DownloadDialog } from '@/components/download-dialog'
import { PROJECT_INFO_STORAGE_KEY, SETTINGS_STORAGE_KEY, emptyProjectInfo, parseStoredProjectInfo, parseStoredSettings, parseStoredTabOrder, useProjectAutosave, useProjectPersistence, type PersistedDerivation as Derivation, type SaveStatus } from '@/components/use-project-persistence'
import { summarizeDocumentation } from '../lib/documentation-summary.ts'
import { cn } from '@/lib/utils'
import { flushSync } from 'react-dom'
import { ResumenTab } from '@/components/resumen-tab'
import { CargasTab } from '@/components/cargas-tab'
import { LgaTab } from '@/components/lga-tab'
import { DiTab } from '@/components/di-tab'
import { InterioresTab } from '@/components/interiores-tab'
import { EsquemaTab } from '@/components/esquema-tab'
import { AdministrativosTab } from '@/components/administrativos-tab'
import type { CalculationSettings, ElevatorRow, GarageRow, HousingRow, LightingRow, LocalRow, MotorRow, OtherLoadRow } from '@/components/load-calculator-types'

/*
 * El cambio de tema y de modo repinta toda la paleta. La View Transition cruza
 * el antes y el después en 300ms en vez de teleportar los colores. Si el
 * navegador no la soporta o el sistema pide menos movimiento, se aplica directo.
 */
type ViewTransitionDocument = Document & {
  startViewTransition?: (callback: () => void) => { finished: Promise<void> }
}

function withViewTransition(update: () => void) {
  const doc = document as ViewTransitionDocument
  if (typeof doc.startViewTransition !== 'function' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    update()
    return
  }
  doc.startViewTransition(() => { flushSync(update) })
}

const defaultSettings: CalculationSettings = DEFAULT_CALCULATION_SETTINGS as CalculationSettings

const NORM_BY_TAB: Record<'resumen' | 'cargas' | 'lga' | 'di' | 'interiores' | 'esquema' | 'administrativos' | 'proyectos', string> = { resumen: 'ITC-BT-10 / 14 / 15', cargas: 'ITC-BT-10', lga: 'ITC-BT-14', di: 'ITC-BT-15', interiores: 'ITC-BT-25 / 19', esquema: 'ITC-BT-14 / 15 / 25', administrativos: 'ITC-BT-03', proyectos: 'ITC-BT-04' }
// Orden de los módulos: decide hacia dónde entra el panel al cambiar de pestaña.
// Datos administrativos va antes de Proyectos: el primero es del proyecto y el
// segundo administra los proyectos guardados en este navegador.
const TAB_ORDER = ['resumen', 'cargas', 'lga', 'di', 'interiores', 'esquema', 'administrativos', 'proyectos'] as const
type TabValue = (typeof TAB_ORDER)[number]
const TAB_META: Record<TabValue, { label: string; dot: string }> = {
  resumen: { label: 'Resumen', dot: 'bg-tab-resumen' },
  cargas: { label: 'Previsión de cargas', dot: 'bg-tab-cargas' },
  lga: { label: 'LGA', dot: 'bg-tab-lga' },
  di: { label: 'DI', dot: 'bg-tab-di' },
  interiores: { label: 'Cuadros', dot: 'bg-tab-interiores' },
  esquema: { label: 'Esquema', dot: 'bg-tab-esquema' },
  administrativos: { label: 'Administrativos', dot: 'bg-tab-administrativos' },
  proyectos: { label: 'Proyectos', dot: 'bg-brand' },
}
/**
 * Agrupa las acciones del rail por lo que la persona reconoce —proyecto,
 * configuración, salida, referencias— para que el orden no dependa de dónde
 * vive cada handler. El rail es estado del proyecto, no de la pestaña activa.
 */
function RailGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2" aria-label={title}>
      <p className="px-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-faint">{title}</p>
      {children}
    </section>
  )
}

function resolveEffectiveId<T>(selected: string | null, items: T[], idOf: (item: T) => string): string | null {
  const first = items[0]
  if (first == null) return null
  if (selected != null && items.some(item => idOf(item) === selected)) return selected
  return idOf(first)
}

function resolveDerivationSelection(derivations: Derivation[], di: LineState, selectedDerivationId: string | null) {
  const selectedDerivation = derivations.find(derivation => derivation.id === selectedDerivationId) ?? null
  const selectedState = selectedDerivation ?? di
  const selectedSystem = selectedDerivation?.system ?? 'single-phase'
  const selectedDerivationIndex = selectedDerivation == null ? -1 : derivations.findIndex(derivation => derivation.id === selectedDerivation.id)
  return { selectedDerivation, selectedState, selectedSystem, selectedDerivationIndex }
}

function resolveDiReport(selectedDerivation: Derivation | null, di: LineState): { diReportState: LineState; diReportSystem: 'three-phase' | 'single-phase'; diReportLabel: string | null } {
  const diReportState = selectedDerivation ?? di
  const diReportSystem = selectedDerivation?.system ?? 'single-phase'
  const diReportLabel = selectedDerivation?.label ?? null
  return { diReportState, diReportSystem, diReportLabel }
}

function resolveLgaSections(lgaResult: ReturnType<typeof computeLine>, lga: LineState): { lgaPrintedSection: number | null; lgaNeutral: number; lgaProtective: number } {
  const lgaPrintedSection = lgaResult.effectiveSection ?? lgaResult.finalSection
  const lgaNeutral = lgaNeutralSection(lgaPrintedSection) ?? lga.neutralSection
  const lgaProtective = lgaPrintedSection == null ? lga.peSection : protectiveSection(lgaPrintedSection)
  return { lgaPrintedSection, lgaNeutral, lgaProtective }
}

function railTabValue(activeTabValue: TabValue): Exclude<TabValue, 'administrativos' | 'resumen' | 'proyectos'> {
  return activeTabValue === 'administrativos' || activeTabValue === 'resumen' || activeTabValue === 'proyectos' ? 'cargas' : activeTabValue
}

function exampleElevators(): ElevatorRow[] {
  return [{ name: 'Ascensor 1', ita: 'ITA-1', power: itaPowerW('ITA-1'), unit: 'W' }]
}

function exampleMotors(): MotorRow[] {
  return [{ name: 'Motor 1', power: 1, unit: 'CV' }]
}

function isProjectPayloadEmpty(inputs: CalculatorInputs): boolean {
  return inputs.housing.length === 0
    && inputs.locals.length === 0
    && inputs.garages.length === 0
    && inputs.elevators.length === 0
    && inputs.motors.length === 0
    && inputs.otherLoads.length === 0
    && !(inputs.lighting ?? []).some(row => row.area > 0 || row.power > 0)
    && inputs.parking === 0
    && inputs.irveOption === 1
    && (inputs.derivations ?? []).length === 0
    && inputs.lga == null
    && inputs.di == null
}

function toStoredProjectInfo(info: ProjectInfo): StoredProjectInfo {
  return {
    companyName: info.companyName ?? '',
    companyNif: info.companyNif ?? '',
    companyAddress: info.companyAddress ?? '',
    workAddress: info.workAddress ?? '',
    phone: info.phone ?? '',
    email: info.email ?? '',
    installerNumber: info.installerNumber ?? '',
    logo: info.logo ?? '',
    titularName: info.titularName ?? '',
    uso: info.uso ?? '',
    addressCity: info.addressCity ?? '',
    addressPostalCode: info.addressPostalCode ?? '',
    installType: info.installType ?? '',
    distributorName: info.distributorName ?? '',
  }
}

/** Todo lo que la previsión necesita para regenerar las derivaciones de la DI. */
type DiRegenerationSource = {
  housing: HousingRow[]
  locals: LocalRow[]
  garages: GarageRow[]
  elevators: ElevatorRow[]
  motors: MotorRow[]
  otherLoads: OtherLoadRow[]
  lighting: LightingRow[]
  parking: number
  irveOption: number
  settings: CalculationSettings
  di: LineState
}

/** Modelo de la calculadora: estado, cálculo y datos derivados que consume la vista. */
function useLoadCalculatorModel() {
  const [housing, setHousing] = useState<HousingRow[]>([])

  // ITC-BT-25 §2.3.2: el grado declarado manda en el cálculo y el dato nunca se
  // rechaza, pero si lo declarado contradice la instrucción se avisa con un toast.
  const warnHousingGrade = (level: HousingRow['level'], conditions: Parameters<typeof electrificationGradeWarning>[0]) => {
    const warning = electrificationGradeWarning({ ...conditions, declaredGrade: level === 'Básica' ? 'basic' : 'elevated' })
    if (warning) toast.warning(warning.title, { description: warning.description, duration: 9000 })
  }
  const updateHousingLevel = (index: number, level: HousingRow['level']) => {
    const previous = housing[index]
    setHousing(current => current.map((house, position) => position === index ? { ...house, level, power: level === 'Básica' ? settings.basicHousingPower : settings.elevatedHousingPower } : house))
    if (previous) warnHousingGrade(level, { areaM2: previous.area })
  }
  const updateHousingArea = (index: number, area: number) => {
    const previous = housing[index]
    setHousing(current => current.map((house, position) => position === index ? { ...house, area } : house))
    // Solo al cruzar el umbral: escribir «180» pasa por 1 y 18 sin avisar.
    if (previous && previous.area <= BASIC_MAX_SURFACE_M2 && area > BASIC_MAX_SURFACE_M2) warnHousingGrade(previous.level, { areaM2: area })
  }
  /**
   * Nombre de una vivienda dentro de su grupo. El hueco se conserva aunque el
   * grupo se reduzca: reducir y volver a ampliar devuelve cada nombre a su
   * vivienda, y ningún nombre se muda a otra al borrar filas.
   */
  const setDwellingName = (index: number, slot: number, value: string) => setHousing(current => current.map((house, position) => {
    if (position !== index) return house
    const length = Math.max(slot + 1, house.dwellingNames?.length ?? 0)
    const names = Array.from({ length }, (_, at) => (at === slot ? value : house.dwellingNames?.[at] ?? ''))
    return { ...house, dwellingNames: names }
  }))
  /** Las viviendas se numeran de corrido: esta es la primera de la fila. */
  const firstDwellingNumber = (index: number) => housing
    .slice(0, index)
    .reduce((total, house) => total + Math.max(0, Math.round(house.homes)), 0) + 1
  const nonConformingHousing = housing
    .map((row, index) => ({ index, warning: electrificationGradeWarning({ declaredGrade: row.level === 'Básica' ? 'basic' : 'elevated', areaM2: row.area }) }))
    .filter((entry): entry is { index: number, warning: NonNullable<ReturnType<typeof electrificationGradeWarning>> } => entry.warning != null)
  const [locals, setLocals] = useState<LocalRow[]>([])
  const [garages, setGarages] = useState<GarageRow[]>([])
  const [elevators, setElevators] = useState<ElevatorRow[]>([])
  const [motors, setMotors] = useState<MotorRow[]>([])
  const [otherLoads, setOtherLoads] = useState<OtherLoadRow[]>([])
  const [lighting, setLighting] = useState<LightingRow[]>(emptyLighting)
  // Estado real del guardado: el técnico no puede creer que su proyecto quedó
  // en el navegador cuando el almacenamiento lo rechazó.
  const [parking, setParking] = useState(0)
  const [irveOption, setIrveOption] = useState(1)
  // Tipo de conductor de los circuitos interiores (ITC-BT-26): se imprime en el
  // campo «Tipo de conductor» del ELEC-3. Por defecto se instala H07V-K.
  const [interiorConductor, setInteriorConductor] = useState<InteriorConductor>(DEFAULT_INTERIOR_CONDUCTOR)
  const [activeTab, setActiveTab] = useState<TabValue>('cargas')
  const [tabOrder, setTabOrder] = useState<string[]>(() => normalizeTabOrder([]))
  const [tabOrderLoaded, setTabOrderLoaded] = useState(false)
  const tabListRef = useRef<HTMLDivElement>(null)
  const [meterCenter, setMeterCenter] = useState<MeterCenterState>({ ...DEFAULT_METER_CENTER })
  // Los datos de documentación viajan con la previsión: no son cargas del edificio.
  const [documentation, setDocumentation] = useState<Documentation>(() => ({ ...DEFAULT_DOCUMENTATION }))
  const [theme, setTheme] = useState<Theme>('light')
  const [explanationMode, setExplanationMode] = useState<ExplanationMode>('calculation')
  const [showLineTables, setShowLineTables] = useState(false)
  const [lineTableFocus, setLineTableFocus] = useState<TableKey[] | null>(null)
  const [lineTouched, setLineTouched] = useState(false)
  const [lgaState, setLgaState] = useState<LineState>(() => defaultLineState('lga'))
  const [di, setDi] = useState<LineState>(() => defaultLineState('di'))
  const [derivationsState, setDerivations] = useState<Derivation[]>([])
  const [selectedDerivationId, setSelectedDerivationId] = useState<string | null>(null)
  const [selectedDwellingId, setSelectedDwellingId] = useState<string | null>(null)
  const [selectedSupplyId, setSelectedSupplyId] = useState<string | null>(null)
  // La card de datos administrativos navega su propia vivienda (A1): cambiar de
  // pestaña no mueve la vivienda que estabas mirando en Cuadros.
  const [selectedAdministrativeDwellingId, setSelectedAdministrativeDwellingId] = useState<string | null>(null)
  const [lgaPowerMode, setLgaPowerMode] = useState<'auto' | 'manual'>('auto')
  // Vistas del contenido, no preferencias guardadas: se abren cuando se
  // necesita una tabla ancha y vuelven al estado de lectura al recargar.
  const [wideLayout, setWideLayout] = useState(false)
  const [railCollapsed, setRailCollapsed] = useState(false)
  const openLineTables = (tables?: TableKey[]) => { setLineTableFocus(tables ?? null); setShowLineTables(true) }
  // El botón de tabla de un valor abre el panel único enfocado en su tabla (S3, S4):
  // un solo sitio decide qué tabla se pide, en vez de repetir el array en cada card.
  const openReferenceTable = (key: TableKey) => openLineTables([key])
  const updateLga = (patch: Partial<LineState>) => { setLineTouched(true); if ('powerW' in patch) setLgaPowerMode('manual'); setLgaState(current => ({ ...current, ...patch })) }
  const changeLgaPowerMode = (mode: 'auto' | 'manual') => {
    setLineTouched(true)
    // Al pasar a manual arranca con la potencia que se estaba viendo: la previsión
    // redondeada que el modo automático deriva en el render, no un valor viejo.
    if (mode === 'manual' && lgaPowerMode === 'auto') setLgaState(current => ({ ...current, powerW: Math.round(result.total) }))
    setLgaPowerMode(mode)
  }
  const updateDi = (patch: Partial<LineState>) => {
    setLineTouched(true)
    setDi(current => ({ ...current, ...patch }))
    // Con la DI base como plantilla, editar sus valores con la pestaña DI abierta
    // regenera las derivaciones igual que al entrar (S1).
    if (activeTab === 'di' && storageLoaded) regenerateDiDerivations({ ...currentDiSource(), di: { ...di, ...patch } })
  }
  const toggleTheme = () => {
    const next = nextTheme(theme)
    withViewTransition(() => {
      setTheme(next)
      document.documentElement.classList.toggle('dark', next === 'dark')
      try { window.localStorage.setItem(THEME_STORAGE_KEY, next) } catch { /* keep the choice in memory */ }
    })
  }
  const changeExplanationMode = (next: ExplanationMode) => {
    withViewTransition(() => {
      setExplanationMode(next)
      document.documentElement.dataset.explanationMode = next
      try { window.localStorage.setItem(EXPLANATION_MODE_STORAGE_KEY, next) } catch { /* keep the choice in memory */ }
    })
  }
  const [showDownload, setShowDownload] = useState(false)
  const [elec3DwellingId, setElec3DwellingId] = useState<string | null>(null)
  const [elec2DwellingId, setElec2DwellingId] = useState<string | null>(null)
  const [showSettings, setShowSettings] = useState(false)
  const [showProjectInfo, setShowProjectInfo] = useState(false)
  const [settings, setSettings] = useState<CalculationSettings>(defaultSettings)
  const [projectInfo, setProjectInfo] = useState<ProjectInfo>({ ...emptyProjectInfo })
  const [storageLoaded, setStorageLoaded] = useState(false)
  const powerUnit = settings.powerUnit
  const power = (watts: number) => formatPower(watts, powerUnit)
  const powerValue = (watts: number) => formatPowerValue(watts, powerUnit)
  const projectFileInput = useRef<HTMLInputElement>(null)
  const [projectLoad, setProjectLoad] = useState<{ kind: 'ok' | 'error'; message: string } | null>(null)
  const projects = useProjects()
  const [hydratedProjectId, setHydratedProjectId] = useState<string | null>(null)
  const appliedProjectSourceRef = useRef<string | null>(null)
  const settingsRestoredRef = useRef<boolean>(false)

  // El edificio de ejemplo es el punto de partida de un proyecto nuevo: la primera
  // visita nunca se encuentra la calculadora en ceros. «Limpiar» deja una marca para
  // que ese vaciado deliberado sobreviva a la recarga.
  const seedExampleProject = () => {
    setClearedProjectMark(window.localStorage, false)
    setHousing(initialHousing())
    setLocals(exampleLocals())
    setGarages(exampleGarages())
    setElevators(exampleElevators())
    setMotors(exampleMotors())
    setOtherLoads([])
    setLighting(exampleLighting)
    setMeterCenter({ ...DEFAULT_METER_CENTER })
    setLgaState(current => ({ ...current, maxDropPercent: 0.5, sectionOverride: 0 }))
    setDi(current => ({ ...current, maxDropPercent: 1, sectionOverride: 0 }))
    setParking(30)
    setIrveOption(3)
    setInteriorConductor(DEFAULT_INTERIOR_CONDUCTOR)
    setDerivations([])
    setLgaPowerMode('auto')
  }

  const reset = () => {
    seedExampleProject()
    // Con el ejemplo recién cargado y la pestaña DI abierta, la previsión ya es la
    // nueva: las derivaciones se regeneran como hacía el efecto al cambiar de datos.
    if (activeTab === 'di' && storageLoaded) {
      regenerateDiDerivations({
        housing: initialHousing(), locals: exampleLocals(), garages: exampleGarages(), elevators: exampleElevators(), motors: exampleMotors(),
        otherLoads: [], lighting: exampleLighting, parking: 30, irveOption: 3, settings, di: { ...di, maxDropPercent: 1, sectionOverride: 0 },
      })
    }
  }

  // Restauración desde localStorage: la lectura vive en el componente dueño del
  // estado y corre una sola vez, antes de los guardados del hook.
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

  useProjectPersistence({ tabOrder, tabOrderLoaded, settings, projectInfo, storageLoaded })

  const updateProjectInfo = (key: keyof ProjectInfo, value: string) => setProjectInfo(current => ({ ...current, [key]: value }))

  const result = useMemo(
    () => computeLoadForecast({ housing, locals, garages, elevators, motors, otherLoads, lighting, parking, irveOption, settings }),
    [housing, locals, garages, elevators, motors, otherLoads, lighting, parking, irveOption, settings],
  )

  // La previsión arrastra decimales de coeficientes; la LGA se dimensiona con la
  // potencia entera que se ve en pantalla, no con 194.675,73863636365 W. En modo
  // automático la potencia se deriva de la previsión durante el render; el estado
  // solo manda cuando se edita a mano.
  const lga = useMemo(
    () => (lgaPowerMode === 'auto' ? { ...lgaState, powerW: Math.round(result.total) } : lgaState),
    [lgaState, lgaPowerMode, result.total],
  )

  // Las derivaciones generadas copian la potencia y el sistema de la previsión.
  // Se refrescan durante el render en vez de en un efecto, así pantalla, guardado
  // y JSON leen el mismo valor en el mismo render sin un segundo repintado.
  const derivations = useMemo(
    // `syncDerivationPowers` conserva los campos propios de cada derivación (sólo
    // reemplaza potencia y sistema), aunque su firma los tipa como DerivationState.
    () => syncDerivationPowers(derivationsState, { housing, locals, garages, parking, irveOption }, result) as Derivation[],
    [derivationsState, housing, locals, garages, parking, irveOption, result],
  )

  const updateDerivations = (transform: (current: Derivation[]) => Derivation[]) => {
    setDerivations(current => transform(syncDerivationPowers(current, { housing, locals, garages, parking, irveOption }, result) as Derivation[]))
  }

  // La centralización de contadores manda sobre el supuesto de enlace.
  const suggestedMeters = useMemo(() => suggestMeterCount({
    dwellings: result.homes,
    locals: locals.length,
    hasCommonServices: result.p2 > 0,
    hasIrve: parking > 0,
  }), [result.homes, result.p2, locals.length, parking])
  const effectiveMeterCenter = useMemo(
    () => normalizeMeterCenterForDwellings({ ...meterCenter, meters: meterCenter.meters ?? suggestedMeters }, result.homes),
    [meterCenter, suggestedMeters, result.homes],
  )
  // Una vivienda es una unifamiliar: un solo suministro, sin línea general, y la
  // ITC-BT-15 le asigna el 1,5 % de caída a la DI. El resto de supuestos se
  // derivan de la centralización de contadores.
  const installationType = useMemo(
    () => (result.homes === 1 ? 'single-user' : installationTypeFor(effectiveMeterCenter)),
    [effectiveMeterCenter, result.homes],
  )
  // Al sumar viviendas una colocación individual deja de valer: se guarda ya
  // concentrada para que la card, el JSON y los límites no queden vencidos.
  useEffect(() => {
    setMeterCenter(current => normalizeMeterCenterForDwellings(current, result.homes))
  }, [result.homes])
  const meterEvaluation = useMemo(
    () => evaluateMeterCenter(effectiveMeterCenter, { powerW: result.total }),
    [effectiveMeterCenter, result.total],
  )
  const meterExplanation = useMemo(
    () => explainMeterCenter(effectiveMeterCenter, meterEvaluation),
    [effectiveMeterCenter, meterEvaluation],
  )

  const dwellingDerivations = useMemo(() => derivations.filter(derivation => derivation.kind === 'dwelling'), [derivations])
  const effectiveDwellingId = resolveEffectiveId(selectedDwellingId, dwellingDerivations, derivation => derivation.id)
  const interiorDwellings: InteriorDwelling[] = useMemo(
    () => dwellingDerivations.map(derivation => ({
      id: derivation.id,
      label: derivation.label,
      powerW: derivation.powerW,
      housingIgaA: derivation.housingIgaA,
      protectionA: derivation.protectionA,
      recommendedProtection: recommendedProtectionFor(derivation),
      housingAreaM2: derivation.housingAreaM2,
      housingDeclaredGrade: derivation.housingDeclaredGrade,
      administrative: derivation.administrative,
      interior: derivation.interior,
    })),
    [dwellingDerivations],
  )
  // La vivienda de esta card se resuelve igual que la del panel de circuitos:
  // sin selección válida cae a la primera derivación de vivienda.
  const effectiveAdministrativeDwellingId = resolveEffectiveId(selectedAdministrativeDwellingId, interiorDwellings, dwelling => dwelling.id)
  const updateDerivationInterior = (id: string, patch: Partial<{ contractedPowerW: number; circuits: number; hasSurge: boolean; surgeType: 'tipo1' | 'tipo2' | 'tipo3'; lengths: Record<string, number>; rooms: Array<{ id: string; type: string; area: number; length: number }>; hasHeating: boolean; hasCooling: boolean; hasDryer: boolean; c4Mode: 1 | 2 | 3; c4Pair: string; sectionOverride: Record<string, number>; differentials: Array<{ id: string; type: 'AC' | 'A' | 'F' | 'B' | null; sensitivityMa: number; selective: boolean; rdcDd: boolean; circuits: string[] }> }>) => {
    setLineTouched(true)
    updateDerivations(current => current.map(derivation => derivation.id === id
      ? { ...derivation, interior: { ...resolveInterior(derivation.powerW, derivation.interior), ...patch } }
      : derivation))
  }

  // Los datos administrativos son de cada instalación y viajan en su derivación,
  // que ya se guarda en el snapshot v6: la card sólo devuelve el texto escrito y
  // `lib/administrative.ts` resuelve la herencia al imprimir la hoja 2.
  const updateDerivationAdministrative = (id: string, patch: Partial<InteriorAdministrative>) => {
    setLineTouched(true)
    updateDerivations(current => current.map(derivation => derivation.id === id
      ? { ...derivation, administrative: { ...EMPTY_INTERIOR_ADMINISTRATIVE, ...derivation.administrative, ...patch } }
      : derivation))
  }

  const circuitSupplies: CircuitSupply[] = useMemo(
    () => derivations.filter(derivation => derivation.kind !== 'dwelling').map(derivation => ({
      id: derivation.id,
      label: derivation.label,
      system: derivation.system,
      powerW: derivation.powerW,
      method: derivation.method,
      insulation: derivation.insulation,
      installation: derivation.installation,
      layout: derivation.layout,
      circuits: derivation.interiorCircuits ?? [],
    })),
    [derivations],
  )
  const effectiveSupplyId = resolveEffectiveId(selectedSupplyId, circuitSupplies, supply => supply.id)
  const updateDerivationCircuits = (id: string, circuits: CircuitRow[]) => {
    setLineTouched(true)
    updateDerivations(current => current.map(derivation => derivation.id === id ? { ...derivation, interiorCircuits: circuits } : derivation))
  }

  // Los límites de caída dependen del supuesto de enlace. Se aplican cuando el
  // supuesto cambia, no al montar: un proyecto guardado conserva sus valores y,
  // si difieren del límite, el panel lo advierte.
  const appliedScenario = useRef<InstallationType | null>(null)
  useEffect(() => {
    if (appliedScenario.current === null) {
      appliedScenario.current = installationType
      return
    }
    if (appliedScenario.current === installationType) return
    appliedScenario.current = installationType
    const limits = limitsForInstallation(installationType)
    setLineTouched(true)
    if (limits.lga != null) setLgaState(current => ({ ...current, maxDropPercent: limits.lga as number }))
    setDi(current => ({ ...current, maxDropPercent: limits.di }))
    setDerivations(current => current.map(derivation => ({ ...derivation, maxDropPercent: limits.di })))
  }, [installationType])

  const updateMeterCenter = (patch: Partial<MeterCenterState>) => {
    const next = { ...meterCenter, ...patch }
    // La colocación manda sobre el conjunto: individual solo admite CPM y una
    // concentración no puede resolverse con una CPM.
    if (patch.placement === 'individual') next.assembly = 'cpm'
    else if (patch.placement === 'concentrated' && next.assembly === 'cpm') next.assembly = 'local'
    setMeterCenter(next)
    // Los límites de caída los aplica el efecto que observa el supuesto de
    // enlace: así hay una sola fuente cuando el supuesto cambia por la
    // centralización o por quedar el proyecto como unifamiliar.
  }

  const localSaveStatus = useProjectAutosave({
    enabled: projects.fallback.active,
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
  })
  const saveStatus: SaveStatus = projects.fallback.active ? localSaveStatus : projects.saveStatus

  // Recuento informativo: las plazas de los garajes no intervienen en P4.
  const garageParkingSpaces = garages.reduce((sum, row) => sum + Math.max(0, row.plazas || 0), 0)
  // Superficie construida informativa: la superficie por vivienda no interviene en P1.
  const dwellingArea = housing.reduce((sum, row) => sum + Math.max(0, row.area || 0) * Math.max(0, row.homes), 0)

  const loadExplanation = useMemo(
    () => explainLoadForecast({ housing, locals, garages, elevators, motors, otherLoads, lighting, parking, irveOption }, result, settings),
    [housing, locals, garages, elevators, motors, otherLoads, lighting, parking, irveOption, result, settings],
  )

  const project = useMemo(
    () => calculateProject({ loadTotal: result.total, lga, lgaPowerMode, derivations, hasLga: installationType !== 'single-user' }),
    [result.total, lga, lgaPowerMode, derivations, installationType],
  )
  const calculatedDerivations = project.derivations as Array<Derivation & { result: ReturnType<typeof computeLine> }>

  // Un ELEC-3 por vivienda, armado con el estado vivo: la DI que ya calculó la
  // pestaña DI y los circuitos de la ITC-BT-25 de esa vivienda. No hay archivo
  // intermedio ni se relee nada de disco. El ELEC-2 de la misma vivienda sale de
  // esta misma llamada: las dos hojas no pueden discrepar.
  const dwellingDocument = (dwelling: (typeof calculatedDerivations)[number] | null) => dwelling == null
    ? null
    : buildDwellingDocument(dwellingDocumentInput({
        derivation: dwelling,
        interior: resolveInterior(dwelling.powerW, dwelling.interior),
        circuits: housingCircuitsFor(dwelling.powerW, { hasIrve: parking > 0, ...resolveC4Split(dwelling.interior), disabledCircuits: dwelling.interior?.disabledCircuits ?? [] }),
        projectInfo,
        // Sin línea general no hay tramo aguas arriba: el ELEC-3 no puede sumar
        // una LGA que la instalación no tiene.
        lga: installationType === 'single-user' ? null : project.lga,
        hasIrve: parking > 0,
        conductorType: interiorConductor,
      }))

  const elec3Dwelling = elec3DwellingId == null
    ? null
    : calculatedDerivations.find(derivation => derivation.id === elec3DwellingId) ?? null
  const elec3Document = dwellingDocument(elec3Dwelling)

  const elec2Dwelling = elec2DwellingId == null
    ? null
    : calculatedDerivations.find(derivation => derivation.id === elec2DwellingId) ?? null
  const elec2Document = dwellingDocument(elec2Dwelling)

  const generateDerivations = () => {
    const built = buildDerivations({ housing, locals, garages, parking, irveOption }, result, di) as Derivation[]
    // Regenerar agrega y quita derivaciones, pero no borra los cuadros ni las
    // líneas ya editadas de las que siguen existiendo.
    setDerivations(current => mergeDerivations(current, built) as Derivation[])
    setSelectedDerivationId(built[0]?.id ?? null)
  }

  const currentDiSource = (): DiRegenerationSource => ({ housing, locals, garages, elevators, motors, otherLoads, lighting, parking, irveOption, settings, di })

  // Al entrar en la pestaña DI las derivaciones se regeneran solas, sin pulsar el
  // botón, para que nunca enseñe valores viejos cuando se agregaron locales o
  // viviendas (S1). Corre en el evento que la abre —no en un efecto— y conserva la
  // selección si sigue existiendo, cayendo a la primera si desapareció (S2). La
  // previsión se recalcula con el snapshot recibido para cubrir también cargar
  // ejemplo, importar un proyecto o cambiar parámetros con la pestaña ya abierta.
  const regenerateDiDerivations = (source: DiRegenerationSource) => {
    const sourceResult = computeLoadForecast({
      housing: source.housing, locals: source.locals, garages: source.garages, elevators: source.elevators,
      motors: source.motors, otherLoads: source.otherLoads, lighting: source.lighting,
      parking: source.parking, irveOption: source.irveOption, settings: source.settings,
    })
    const built = buildDerivations({ housing: source.housing, locals: source.locals, garages: source.garages, parking: source.parking, irveOption: source.irveOption }, sourceResult, source.di) as Derivation[]
    setDerivations(current => mergeDerivations(current, built) as Derivation[])
    // Las derivaciones fusionadas son las de `built` (mergeDerivations sólo
    // conserva campos, nunca ids), así que basta con mirar ahí.
    setSelectedDerivationId(selected => selected != null && built.some(derivation => derivation.id === selected) ? selected : built[0]?.id ?? null)
  }

  // S4: sólo con el snapshot ya restaurado; la pantalla de carga impide llegar antes.
  const changeTab = (next: TabValue) => {
    setActiveTab(next)
    if (next === 'di' && storageLoaded) regenerateDiDerivations(currentDiSource())
  }

  const changeSettings: Dispatch<SetStateAction<CalculationSettings>> = (updater) => {
    const nextSettings = typeof updater === 'function' ? updater(settings) : updater
    setSettings(nextSettings)
    if (activeTab === 'di' && storageLoaded) regenerateDiDerivations({ ...currentDiSource(), settings: nextSettings })
  }

  const updateDerivation = (id: string, patch: Partial<Derivation>) => {
    updateDerivations(current => current.map(derivation => derivation.id === id ? { ...derivation, ...patch } : derivation))
  }

  const { selectedDerivation, selectedState, selectedSystem, selectedDerivationIndex } = resolveDerivationSelection(derivations, di, selectedDerivationId)
  const updateSelectedDerivation = (patch: Partial<LineState>) => {
    if (selectedDerivation) updateDerivation(selectedDerivation.id, patch)
    else updateDi(patch)
  }
  // Las flechas recorren la misma lista que genera la previsión, como el
  // selector de vivienda de Cuadros. Con la DI base (sin selección) la
  // primera flecha hacia la derecha entra en la primera derivación.
  const navigateDerivation = (delta: -1 | 1) => {
    const next = derivations[selectedDerivationIndex + delta]
    if (next) setSelectedDerivationId(next.id)
  }

  const railDerivationPowerW = useMemo(
    () => calculatedDerivations.reduce((sum, derivation) => sum + Math.max(0, derivation.powerW), 0),
    [calculatedDerivations],
  )
  const railDwelling = useMemo<RailDwellingSummary | null>(() => {
    const dwelling = dwellingDerivations.find(derivation => derivation.id === effectiveDwellingId)
    if (!dwelling) return null
    // Mismo cuadro que resuelve la pestaña Cuadros: el grado fija los circuitos.
    const interior = resolveInterior(dwelling.powerW, dwelling.interior)
    const evaluation = evaluateInterior({ igaA: igaForDerivation(dwelling), powerW: dwelling.powerW, ...interior, circuits: Math.max(0, defaultCircuitsFor(dwelling.powerW) - (interior.disabledCircuits?.length ?? 0)) })
    const step = HOUSING_POWER_STEPS.find(([, watts]) => Number(watts) === dwelling.powerW)
    return {
      label: dwelling.label,
      powerW: dwelling.powerW,
      grade: step ? String(step[0]) : null,
      igaA: evaluation.igaA,
      maxPowerW: evaluation.maxPowerW,
      differentials: evaluation.differentials,
      sensitivityMa: evaluation.sensitivityMa,
    }
  }, [dwellingDerivations, effectiveDwellingId])

  const clear = () => {
    try { clearProjectData(window.localStorage) } catch { /* In-memory reset still applies when storage is unavailable. */ }
    setClearedProjectMark(window.localStorage, true)
    setHousing([])
    setLocals([])
    setGarages([])
    setElevators([])
    setMotors([])
    setOtherLoads([])
    setLighting(emptyLighting)
    setMeterCenter({ ...DEFAULT_METER_CENTER })
    setDocumentation({ ...DEFAULT_DOCUMENTATION })
    setParking(0)
    setIrveOption(1)
    setDerivations([])
    setSelectedDerivationId(null)
    setSelectedDwellingId(null)
    setSelectedSupplyId(null)
    setSelectedAdministrativeDwellingId(null)
    // The trimmed lines return to their defaults and leave the snapshot, so a
    // cleared project cannot reopen with the previous lengths and overrides.
    setLgaState(defaultLineState('lga'))
    setDi(defaultLineState('di'))
    setLineTouched(false)
    setLgaPowerMode('auto')
    setProjectInfo({ ...emptyProjectInfo })
  }

  /**
   * Replaces the whole project with the one the file describes. `readProjectExport`
   * validated the file as a whole, so nothing here can be applied halfway.
   */
  const applyProject = (inputs: NonNullable<ReturnType<typeof loadCalculatorInputs>>, info: ProjectInfo, importedSettings: CalculationSettings | null) => {
    // A loaded project is not an emptied one: the mark that keeps «Limpiar» across
    // a reload has to retire, or a reload would reopen the example instead.
    setClearedProjectMark(window.localStorage, false)
    if (importedSettings) setSettings(importedSettings)
    setHousing(inputs.housing)
    setLocals(inputs.locals)
    setGarages(inputs.garages)
    setElevators(inputs.elevators)
    setMotors(inputs.motors)
    setOtherLoads(inputs.otherLoads)
    setLighting(inputs.lighting ?? emptyLighting)
    setMeterCenter((inputs.meterCenter ?? meterCenterFromInstallationType(inputs.installationType)) as MeterCenterState)
    setDocumentation(normalizeDocumentation(inputs.documentation))
    setParking(inputs.parking)
    setIrveOption(inputs.irveOption)
    setInteriorConductor(inputs.interiorConductor ?? DEFAULT_INTERIOR_CONDUCTOR)
    if (inputs.lga) setLgaState(inputs.lga as LineState)
    if (inputs.lgaPowerMode) setLgaPowerMode(inputs.lgaPowerMode)
    if (inputs.di) setDi(inputs.di as LineState)
    // The lines only reach the snapshot once they count as part of the project.
    setLineTouched(inputs.lga != null || inputs.di != null)
    setDerivations((inputs.derivations ?? []) as Derivation[])
    setSelectedDerivationId(inputs.derivations?.[0]?.id ?? null)
    setProjectInfo(info)
    // Con la pestaña DI abierta, el proyecto importado trae una previsión nueva:
    // las derivaciones se regeneran y conservan lo declarado, como al entrar.
    if (activeTab === 'di' && storageLoaded) {
      regenerateDiDerivations({
        housing: inputs.housing, locals: inputs.locals, garages: inputs.garages, elevators: inputs.elevators,
        motors: inputs.motors, otherLoads: inputs.otherLoads, lighting: inputs.lighting ?? emptyLighting,
        parking: inputs.parking, irveOption: inputs.irveOption, settings: importedSettings ?? settings,
        di: (inputs.di as LineState | undefined) ?? di,
      })
    }
  }

  const loadProjectFile = (file: File | undefined): Promise<boolean> => {
    if (!file) return Promise.resolve(false)
    return new Promise(resolve => {
      const reader = new FileReader()
      reader.onerror = () => {
        setProjectLoad({ kind: 'error', message: 'No se pudo leer el archivo.' })
        resolve(false)
      }
      reader.onload = () => {
        const parsed = readProjectExport(String(reader.result ?? ''))
        if (!parsed.ok) {
          setProjectLoad({ kind: 'error', message: parsed.error })
          resolve(false)
          return
        }
        applyProject(parsed.project.inputs, parsed.project.projectInfo, parsed.project.settings as CalculationSettings | null)
        setProjectLoad({ kind: 'ok', message: `Proyecto cargado desde ${file.name}. Se reemplazó el proyecto anterior.` })
        resolve(true)
      }
      reader.readAsText(file)
    })
  }

  // Restauración: con la base lista manda la fila activa; si la capa no está
  // disponible, el camino localStorage de siempre. Espera a `projects.loaded` y
  // marca el proyecto aplicado para no pisar ediciones en cada guardado.
  useEffect(() => {
    if (!projects.loaded) return
    const active = projects.fallback.active ? null : projects.activeProject
    const sourceKey = active != null ? `project:${active.id}` : 'local'
    if (appliedProjectSourceRef.current === sourceKey) return
    appliedProjectSourceRef.current = sourceKey

    let restored = false
    if (active != null) {
      const info = active.projectInfo ?? { ...emptyProjectInfo }
      setProjectInfo(info)
      restored = !isProjectPayloadEmpty(active.payload)
      if (!restored && opensWithExample(window.localStorage, false)) {
        seedExampleProject()
      } else {
        const keepClearedMark = !restored && marksClearedProject(window.localStorage)
        applyProject(active.payload, info, null)
        if (keepClearedMark) setClearedProjectMark(window.localStorage, true)
      }
      setHydratedProjectId(active.id)
    } else {
      setHydratedProjectId(null)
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
          if (savedInputs.lga) { setLgaState(savedInputs.lga as LineState); setLineTouched(true) }
          if (savedInputs.lgaPowerMode) setLgaPowerMode(savedInputs.lgaPowerMode)
          if (savedInputs.di) { setDi(savedInputs.di as LineState); setLineTouched(true) }
          if (savedInputs.derivations) {
            setDerivations(savedInputs.derivations as Derivation[])
            setSelectedDerivationId((savedInputs.derivations as Derivation[])[0]?.id ?? null)
          }
        }
      } catch { /* Local storage may be unavailable in private browsing. */ }
    }

    if (!settingsRestoredRef.current) {
      settingsRestoredRef.current = true
      try {
        const saved = window.localStorage.getItem(SETTINGS_STORAGE_KEY)
        if (saved) {
          try {
            setSettings(parseStoredSettings(saved))
          } catch { window.localStorage.removeItem(SETTINGS_STORAGE_KEY) }
        }
      } catch { /* Keep default calculation parameters when storage is unavailable. */ }
    }

    if (active == null) {
      try {
        const savedProject = window.localStorage.getItem(PROJECT_INFO_STORAGE_KEY)
        if (savedProject) {
          try { setProjectInfo(parseStoredProjectInfo(savedProject)) } catch { window.localStorage.removeItem(PROJECT_INFO_STORAGE_KEY) }
        }
      } catch { /* Keep project information empty when storage is unavailable. */ }
      // Sin proyecto guardado y sin un vaciado deliberado: se abre con el edificio
      // de ejemplo, que es el documento de trabajo de referencia. Así la primera pantalla
      // enseña números y citas reales en vez de una tabla de ceros.
      if (opensWithExample(window.localStorage, restored)) seedExampleProject()
    }

    // El servidor no tiene `window`: el estado inicial tiene que ser `false` y la
    // pantalla de carga tapa el primer render hasta leer el almacenamiento.
    // react-doctor-disable-next-line react-doctor/no-initialize-state
    setStorageLoaded(true)
    // applyProject cambia de identidad en cada render: la hidratación solo
    // debe correr cuando cambia el proyecto origen, no en cada guardado.
    // react-doctor-disable-next-line react-doctor/exhaustive-deps
  }, [projects.loaded, projects.fallback.active, projects.activeProject])

  const projectPayload = useMemo<CalculatorInputs>(() => ({
    housing, locals, garages, elevators, motors, otherLoads, lighting, installationType, meterCenter, documentation, parking, irveOption, interiorConductor,
    lga: lineTouched ? lga : null,
    lgaPowerMode,
    di: lineTouched ? di : null,
    derivations: derivations.length > 0 ? derivations : undefined,
  }), [housing, locals, garages, elevators, motors, otherLoads, lighting, installationType, meterCenter, documentation, parking, irveOption, interiorConductor, lga, lgaPowerMode, di, derivations, lineTouched])

  const projectDocumentationSnapshot = useMemo<DocumentationSnapshot>(() => ({
    totalW: result.total,
    homes: result.homes,
    localPowers: result.localPowers,
    localTypes: locals.map(row => row.type),
    garages: garages.map(row => ({ name: row.name, ventilation: row.ventilation, plazas: row.plazas })),
    irvePowerW: result.p5,
    cgpCount: meterCenter.concentrations,
    hasLiftingMachines: elevators.length > 0 || motors.length > 0,
  }), [result, locals, garages, meterCenter.concentrations, elevators.length, motors.length])

  // Autosave debounced a la fila activa (F5/S5): los tres slices se guardan
  // juntos ~500 ms después del último cambio. El flush y el espejo síncrono los
  // protegen al cerrar la pestaña; una pestaña sin lock no agenda nada.
  useEffect(() => {
    if (!storageLoaded) return
    const activeId = projects.activeProjectId
    if (activeId == null || hydratedProjectId !== activeId) return
    if (projects.fallback.active || projects.readOnly) return
    projects.scheduleSaveActiveProject({
      payload: projectPayload,
      projectInfo: toStoredProjectInfo(projectInfo),
      documentationSnapshot: projectDocumentationSnapshot,
    })
  }, [storageLoaded, hydratedProjectId, projects.activeProjectId, projects.fallback.active, projects.readOnly, projects.scheduleSaveActiveProject, projectPayload, projectInfo, projectDocumentationSnapshot])

  // «Guardar ahora» / «Reintentar guardado» fuerzan el flush del autosave: se
  // cancela el temporizador pendiente y se escribe el estado actual al instante.
  const saveProjectNow = async (): Promise<boolean> => {
    if (projects.activeProjectId == null || projects.fallback.active || projects.readOnly) return false
    return projects.flushSaveActiveProject({
      payload: projectPayload,
      projectInfo: toStoredProjectInfo(projectInfo),
      documentationSnapshot: projectDocumentationSnapshot,
    })
  }

  const importDatabaseFile = (bytes: Uint8Array): Promise<boolean> => projects.importDatabase(bytes)

  const downloadDatabase = () => {
    const bytes = projects.exportDatabase()
    if (bytes == null) return
    const projectName = projects.activeProject?.name ?? 'proyecto'
    const blob = new Blob([new Uint8Array(bytes)], { type: 'application/vnd.sqlite3' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `electrocalc-${slugifyProjectName(projectName)}.db`
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  }

  const lgaResult = useMemo(() => computeLine(lga, 'three-phase', 'lga'), [lga])
  const diResult = useMemo(() => computeLine(di, 'single-phase', 'di'), [di])
  // El informe imprime la misma derivación que la pantalla: con derivaciones
  // generadas, `di` es una plantilla que el proyecto ya no usa. `diResult` se
  // conserva porque el JSON exportado sigue publicando la DI base.
  const diReportState = selectedDerivation ?? di
  const diReportSystem = selectedDerivation?.system ?? 'single-phase'
  const diReportResult = useMemo(() => computeLine(diReportState, diReportSystem, 'di'), [diReportState, diReportSystem])
  const diReportLabel = selectedDerivation?.label ?? null
  // El calibre recomendado de la derivación que se está editando: el IGA de su
  // escalón de potencia en una vivienda y, en el resto, el que sugiere
  // Ib ≤ In ≤ Iz. La DI base, sin derivación elegida, usa el de su propia línea.
  const diRecommendedProtection = recommendedProtectionFor({
    kind: selectedDerivation?.kind,
    housingIgaA: selectedState.housingIgaA,
    result: calculatedDerivations.find(derivation => derivation.id === selectedDerivation?.id)?.result ?? diResult,
  })

  // El rail repite las cifras que ya existen: cada pestaña resume su propio
  // resultado, así que acá sólo se leen los que ya produjeron la previsión, el
  // dimensionado de líneas y el cuadro interior. Ninguna línea se recalcula: la
  // tarjeta recibe el resultado del motor y los conductores que ya armó el panel.
  const railLga: RailLineSummary = {
    ...lgaResult,
    maxDropPercent: lga.maxDropPercent,
    elements: lgaResultElements(lga, lgaResult),
  }
  const railSelectedDerivation = useMemo<RailSelectedDerivation | null>(() => {
    if (!selectedDerivation) return null
    const calculated = calculatedDerivations.find(derivation => derivation.id === selectedDerivation.id)
    if (!calculated) return null
    return {
      ...calculated.result,
      label: selectedDerivation.label,
      powerW: selectedDerivation.powerW,
      maxDropPercent: selectedDerivation.maxDropPercent,
      elements: diResultElements(calculated, calculated.result, selectedDerivation.system),
    }
  }, [selectedDerivation, calculatedDerivations])
  // ITC-BT-14 tabla 1 and ITC-BT-18 tabla 2 derive these from the phase
  // section, so the report can never print a neutral thinner than the norm.
  const { lgaPrintedSection, lgaNeutral, lgaProtective } = resolveLgaSections(lgaResult, lga)
  const lgaExplanation = useMemo(() => explainLineCalculation(lga, lgaResult, { system: 'three-phase', line: 'lga', powerUnit }), [lga, lgaResult, powerUnit])
  const diExplanation = useMemo(() => explainLineCalculation(diReportState, diReportResult, { system: diReportSystem, line: 'di', powerUnit }), [diReportState, diReportResult, diReportSystem, powerUnit])

  const downloadFile = (extension: string, mime: string, content: string) => {
    const blob = new Blob([content], { type: mime })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `prevision-cargas-${new Date().toISOString().slice(0, 10)}.${extension}`
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  }

  const reportInputs = () => ({
    projectInfo,
    result,
    powerUnit,
    settings,
    housing,
    elevators,
    motors,
    otherLoads,
    lighting,
    locals,
    garages,
    parking,
    irveOption,
    meterCenter,
    effectiveMeterCenter,
    suggestedMeters,
    meterEvaluation,
    installationType,
    lga,
    lgaResult,
    lgaNeutral,
    lgaProtective,
    diReportState,
    diReportResult,
    diReportLabel,
    interiorDwellings,
    circuitSupplies,
  })

  const downloadJson = () => {
    const exportData = {
      exportedAt: new Date().toISOString(),
      projectInfo,
      inputs: { housing, locals, garages, elevators, motors, otherLoads, lighting, installationType, meterCenter, documentation, parking, irveOption, interiorConductor, lga, lgaPowerMode, di, derivations },
      settings,
      calculations: result,
      lines: {
        lga: { inputs: lga, result: lgaResult },
        di: { inputs: di, result: diResult },
        meterCenter: { inputs: effectiveMeterCenter, result: meterEvaluation },
      },
      project: {
        lga: project.lga,
        derivations: project.derivations,
        summary: project.summary,
      },
    }
    downloadFile('json', 'application/json;charset=utf-8', JSON.stringify(exportData, null, 2))
  }

  const downloadMarkdown = () => downloadFile('md', 'text/markdown;charset=utf-8', buildMarkdownReport(buildLoadReport(reportInputs())))
  const downloadText = () => downloadFile('txt', 'text/plain;charset=utf-8', buildPlainTextReport(buildLoadReport(reportInputs())))

  const downloadReport = () => {
    const doc = buildLoadReportPdf({
      ...reportInputs(),
      loadExplanation,
      meterExplanation,
      lgaExplanation,
      diExplanation,
      calculatedDerivations,
      interiorConductor,
      documentKind: DOCUMENT_KIND,
    })
    doc.save(`memoria-tecnica-prevision-cargas-${new Date().toISOString().slice(0, 10)}.pdf`)
  }

  // La barra y su hook se calculan antes del return temprano: React no puede
  // cambiar el número de hooks entre el render de carga y el render final.
  const visibleTabs = computeVisibleTabs({
    homes: result.homes,
    hasDerivations: derivations.length > 0,
    cuadrosStarted: cuadrosHasEdits(derivations),
  })
  const orderedVisibleTabs = orderVisibleTabs(visibleTabs, tabOrder)
  const { getTabProps, getGripProps, status: reorderStatus } = useTabReorder({
    order: tabOrder,
    visibleTabs: orderedVisibleTabs,
    onOrderChange: setTabOrder,
    listRef: tabListRef,
  })

  // Las pestañas surgen a medida que el proyecto las necesita: con 0 viviendas
  // solo se ve Previsión; ≥1 vivienda suma DI; >2 viviendas suma LGA (REBT: una
  // unifamiliar o dos adosadas no la necesitan); al generar las derivaciones suma
  // Cuadros, y la primera edición de Cuadros suma Esquema.
  // El documento técnico se titula según el veredicto de la ITC-BT-04: proyecto
  // o memoria técnica de diseño son documentos distintos y no se intercambian.
  // Se calcula con una función pura, sin hook: el componente tiene un return
  // temprano de carga y un useMemo después de ese return cambia el número de
  // hooks entre renders. La función conserva la clasificación completa: el
  // resumen necesita el grupo que decide, no sólo el veredicto que imprime el PDF.
  const documentationSummary = summarizeDocumentation({
    totalW: result.total,
    homes: result.homes,
    localPowers: result.localPowers,
    localTypes: locals.map(row => row.type),
    garages: garages.map(row => ({ name: row.name, ventilation: row.ventilation, plazas: row.plazas })),
    parking,
    irvePowerW: result.p5,
    cgpCount: Math.max(1, meterCenter.concentrations ?? 1),
    hasLiftingMachines: elevators.length > 0 || motors.length > 0,
    documentation,
    powerUnit,
  })
  const DOCUMENT_KIND = documentationSummary.documentKindText

  // El resumen lee la clasificación ya calculada; no vuelve a decidir umbrales.
  const documentationRows = documentationSummary.rows
  const documentReason = documentationSummary.reason
  const declaredCriteria = DOCUMENTATION_CRITERIA
    .map(({ key, label }) => {
      const value = documentation[key]
      const shown = typeof value === 'number'
        ? (value > 0 ? power(value) : null)
        : (value ? 'Sí' : null)
      return shown == null ? null : { label, value: shown }
    })
    .filter((row): row is { label: string; value: string } => row != null)

  // El resumen no recalcula nada: recoge los avisos estructurados que ya emitieron
  // los módulos. El código de regla, no el texto, decide cuáles se repiten.
  const allIssues = collectProjectIssues({
    projectIssues: project.summary.issues,
    housingIssues: nonConformingHousing.map(({ index, warning }) => ({ ...warning, subject: `Vivienda ${index + 1}` })),
    meterIssues: meterEvaluation.issues,
    lineIssues: [
      ...lgaResult.issues,
      ...diResult.issues,
      ...calculatedDerivations.flatMap(derivation => derivation.result.issues?.map(lineIssue => ({ ...lineIssue, subject: derivation.label })) ?? []),
    ],
  })

  // Valor de la barra: incluye Datos administrativos, que no calcula nada.
  const activeTabValue = resolveActiveTab(activeTab, visibleTabs) as TabValue
  // La pestaña activa tiñe el primary y el foco de toda la calculadora,
  // incluidos los diálogos en portal; al desmontar se limpia para que /ayuda
  // y /requisitos no hereden el color de la última pestaña.
  useEffect(() => {
    document.documentElement.dataset.activeTab = activeTabValue
    return () => { delete document.documentElement.dataset.activeTab }
  }, [activeTabValue])
  // El rail no tiene tarjeta administrativa ni de resumen (components/rail-result.tsx
  // no es superficie de este corte): en esas pestañas su tarjeta sigue resumiendo
  // la previsión de cargas.
  const effectiveActiveTab = railTabValue(activeTabValue)


  return {
    updateHousingLevel, updateHousingArea, setDwellingName, firstDwellingNumber, nonConformingHousing,
    tabListRef, openLineTables, openReferenceTable, updateLga, changeLgaPowerMode,
    toggleTheme, changeExplanationMode, powerUnit, power, powerValue,
    projectFileInput, reset, updateProjectInfo, result, lga,
    derivations, suggestedMeters, installationType, meterEvaluation, meterExplanation,
    effectiveDwellingId, interiorDwellings, effectiveAdministrativeDwellingId, updateDerivationInterior, updateDerivationAdministrative,
    circuitSupplies, effectiveSupplyId, updateDerivationCircuits, updateMeterCenter, saveStatus,
    garageParkingSpaces, dwellingArea, loadExplanation, project, calculatedDerivations,
    elec3Dwelling, elec3Document, elec2Dwelling, elec2Document, generateDerivations,
    changeTab, changeSettings, updateDerivation, updateSelectedDerivation, navigateDerivation,
    railDerivationPowerW, railDwelling, clear, loadProjectFile, lgaResult,
    diRecommendedProtection, railLga, railSelectedDerivation, downloadJson, downloadMarkdown,
    downloadText, downloadReport, orderedVisibleTabs, DOCUMENT_KIND, documentationRows,
    documentReason, declaredCriteria, allIssues, activeTabValue, effectiveActiveTab,
    selectedDerivation, selectedState, selectedSystem, selectedDerivationIndex, lgaPrintedSection,
    getTabProps, getGripProps, reorderStatus, housing, setHousing,
    locals, setLocals, garages, setGarages, elevators,
    setElevators, motors, setMotors, otherLoads, setOtherLoads,
    lighting, setLighting, parking, setParking, irveOption,
    setIrveOption, interiorConductor, setInteriorConductor, meterCenter, documentation,
    setDocumentation, theme, explanationMode, showLineTables, setShowLineTables,
    lineTableFocus, di, selectedDerivationId, setSelectedDerivationId, setSelectedDwellingId,
    selectedSupplyId, setSelectedSupplyId, setSelectedAdministrativeDwellingId, lgaPowerMode, wideLayout,
    setWideLayout, railCollapsed, setRailCollapsed, showDownload, setShowDownload,
    elec3DwellingId, setElec3DwellingId, elec2DwellingId, setElec2DwellingId, showSettings,
    setShowSettings, showProjectInfo, setShowProjectInfo, settings, setSettings,
    projectInfo, projectLoad, storageLoaded, projects,
    saveProjectNow, importDatabaseFile, downloadDatabase,
  }
}

export function LoadCalculator() {
  const model = useLoadCalculatorModel()
  if (!model.storageLoaded) {
    return <main className="mode-shell relative isolate min-h-screen bg-surface-page text-ink" aria-busy="true"><ModeBackdrop /><div className="mx-auto shell-width px-5 py-10 text-sm text-ink-faint" role="status">Cargando datos guardados…</div></main>
  }

  const {
    updateHousingLevel, updateHousingArea, setDwellingName, firstDwellingNumber, nonConformingHousing,
    tabListRef, openLineTables, openReferenceTable, updateLga, changeLgaPowerMode,
    toggleTheme, changeExplanationMode, powerUnit, power, powerValue,
    projectFileInput, reset, updateProjectInfo, result, lga,
    derivations, suggestedMeters, installationType, meterEvaluation, meterExplanation,
    effectiveDwellingId, interiorDwellings, effectiveAdministrativeDwellingId, updateDerivationInterior, updateDerivationAdministrative,
    circuitSupplies, effectiveSupplyId, updateDerivationCircuits, updateMeterCenter, saveStatus,
    garageParkingSpaces, dwellingArea, loadExplanation, project, calculatedDerivations,
    elec3Dwelling, elec3Document, elec2Dwelling, elec2Document, generateDerivations,
    changeTab, changeSettings, updateDerivation, updateSelectedDerivation, navigateDerivation,
    railDerivationPowerW, railDwelling, clear, loadProjectFile, lgaResult,
    diRecommendedProtection, railLga, railSelectedDerivation, downloadJson, downloadMarkdown,
    downloadText, downloadReport, orderedVisibleTabs, DOCUMENT_KIND, documentationRows,
    documentReason, declaredCriteria, allIssues, activeTabValue, effectiveActiveTab,
    selectedDerivation, selectedState, selectedSystem, selectedDerivationIndex, lgaPrintedSection,
    getTabProps, getGripProps, reorderStatus, housing, setHousing,
    locals, setLocals, garages, setGarages, elevators,
    setElevators, motors, setMotors, otherLoads, setOtherLoads,
    lighting, setLighting, parking, setParking, irveOption,
    setIrveOption, interiorConductor, setInteriorConductor, meterCenter, documentation,
    setDocumentation, theme, explanationMode, showLineTables, setShowLineTables,
    lineTableFocus, di, selectedDerivationId, setSelectedDerivationId, setSelectedDwellingId,
    selectedSupplyId, setSelectedSupplyId, setSelectedAdministrativeDwellingId, lgaPowerMode, wideLayout,
    setWideLayout, railCollapsed, setRailCollapsed, showDownload, setShowDownload,
    elec3DwellingId, setElec3DwellingId, elec2DwellingId, setElec2DwellingId, showSettings,
    setShowSettings, showProjectInfo, setShowProjectInfo, settings, setSettings,
    projectInfo, projectLoad, storageLoaded, projects,
    saveProjectNow, importDatabaseFile, downloadDatabase,
  } = model
  return (
    <main className="mode-shell relative isolate min-h-screen bg-surface-page text-ink" data-explanation-mode={explanationMode} data-wide={wideLayout ? 'true' : undefined}>
      <ModeBackdrop />
      <LoadCalculatorHeader
        activeTabValue={activeTabValue}
        explanationMode={explanationMode}
        theme={theme}
        onToggleTheme={toggleTheme}
        changeExplanationMode={changeExplanationMode}
      />
      <div className="mx-auto shell-width px-5 py-8 lg:px-8">
        <div className="mb-8 max-w-3xl"><h2 className="text-3xl font-bold tracking-tight sm:text-4xl">De la previsión de cargas a cada derivación</h2><p className="mt-3 text-base leading-7 text-ink-subtle">Calcula la previsión del edificio, dimensiona la LGA y genera una DI por vivienda, local, garaje o servicios generales.</p></div>
        <CalculationSettingsDialog open={showSettings} onOpenChange={setShowSettings} settings={settings} setSettings={changeSettings} />
        <ProjectInfoDialog open={showProjectInfo} onOpenChange={setShowProjectInfo} projectInfo={projectInfo} onChange={updateProjectInfo} />
        <LoadCalculatorSaveStatus saveStatus={saveStatus} onDownloadJson={downloadJson} />
        <Tabs value={activeTabValue} onValueChange={value => changeTab(value as TabValue)} className="gap-6">
          <LoadCalculatorTabBar
            activeTabValue={activeTabValue}
            tabListRef={tabListRef}
            orderedVisibleTabs={orderedVisibleTabs}
            getTabProps={getTabProps}
            getGripProps={getGripProps}
            onChangeTab={changeTab}
            wideLayout={wideLayout}
            setWideLayout={setWideLayout}
            railCollapsed={railCollapsed}
            setRailCollapsed={setRailCollapsed}
          />
          <p role="status" className="sr-only">{reorderStatus}</p>
          <div className={cn('grid min-w-0 items-start gap-6 shell-grid', railCollapsed ? 'xl:grid-cols-[minmax(0,1fr)_0px] xl:gap-0' : 'xl:grid-cols-[minmax(0,1fr)_320px]')}>
            <div className="tab-content min-w-0">
          <TabsContent value="resumen" className="tab-panel">
            <ResumenTab
              projectInfo={projectInfo}
              power={power}
              result={result}
              installationType={installationType}
              lga={lga}
              lgaPrintedSection={lgaPrintedSection}
              lgaResult={lgaResult}
              project={project}
              calculatedDerivations={calculatedDerivations}
              allIssues={allIssues}
              onNavigateTab={tab => changeTab(tab as TabValue)}
              documentKind={DOCUMENT_KIND}
              documentReason={documentReason}
              documentationRows={documentationRows}
              declaredCriteria={declaredCriteria}
              onGenerateDerivations={generateDerivations}
            />
          </TabsContent>
          <TabsContent value="cargas" className="tab-panel">
            <CargasTab
              housing={housing}
              setHousing={setHousing}
              updateHousingLevel={updateHousingLevel}
              updateHousingArea={updateHousingArea}
              setDwellingName={setDwellingName}
              firstDwellingNumber={firstDwellingNumber}
              nonConformingHousing={nonConformingHousing}
              dwellingArea={dwellingArea}
              power={power}
              powerValue={powerValue}
              powerUnit={powerUnit}
              result={result}
              settings={settings}
              locals={locals}
              setLocals={setLocals}
              garages={garages}
              setGarages={setGarages}
              garageParkingSpaces={garageParkingSpaces}
              elevators={elevators}
              setElevators={setElevators}
              motors={motors}
              setMotors={setMotors}
              otherLoads={otherLoads}
              setOtherLoads={setOtherLoads}
              lighting={lighting}
              setLighting={setLighting}
              parking={parking}
              setParking={setParking}
              irveOption={irveOption}
              setIrveOption={setIrveOption}
              documentation={documentation}
              setDocumentation={setDocumentation}
              openReferenceTable={openReferenceTable}
              explanationMode={explanationMode}
              loadExplanation={loadExplanation}
            />
          </TabsContent>
          <TabsContent value="lga" className="tab-panel">
            <LgaTab
              meterCenter={meterCenter}
              updateMeterCenter={updateMeterCenter}
              suggestedMeters={suggestedMeters}
              meterEvaluation={meterEvaluation}
              meterExplanation={meterExplanation}
              explanationMode={explanationMode}
              showSourceNotes={settings.showSourceNotes}
              allowIndividual={result.homes <= 1}
              installationType={installationType}
              lga={lga}
              updateLga={updateLga}
              openLineTables={openLineTables}
              lgaPowerMode={lgaPowerMode}
              changeLgaPowerMode={changeLgaPowerMode}
              loadTotal={result.total}
              powerUnit={powerUnit}
            />
          </TabsContent>
          <TabsContent value="di" className="tab-panel">
            <DiTab
              generateDerivations={generateDerivations}
              derivations={derivations}
              calculatedDerivations={calculatedDerivations}
              selectedDerivationId={selectedDerivationId}
              setSelectedDerivationId={setSelectedDerivationId}
              power={power}
              updateDerivation={updateDerivation}
              projectSummary={project.summary}
              selectedDerivation={selectedDerivation}
              selectedState={selectedState}
              updateSelectedDerivation={updateSelectedDerivation}
              openLineTables={openLineTables}
              showSourceNotes={settings.showSourceNotes}
              installationType={installationType}
              explanationMode={explanationMode}
              selectedSystem={selectedSystem}
              powerUnit={powerUnit}
              onEditPower={() => changeTab('cargas')}
              selectedDerivationIndex={selectedDerivationIndex}
              navigateDerivation={navigateDerivation}
              diRecommendedProtection={diRecommendedProtection}
            />
          </TabsContent>
          <TabsContent value="interiores" className="tab-panel">
            <InterioresTab
              dwellings={interiorDwellings}
              selectedId={effectiveDwellingId}
              onSelectDwelling={setSelectedDwellingId}
              onChangeInterior={updateDerivationInterior}
              onChangeIga={(id, value) => updateDerivation(id, { protectionA: value })}
              onViewElec3={setElec3DwellingId}
              onViewElec2={setElec2DwellingId}
              interiorConductor={interiorConductor}
              onInteriorConductorChange={setInteriorConductor}
              openReferenceTable={openReferenceTable}
              powerUnit={powerUnit}
              hasIrve={parking > 0}
              explanationMode={explanationMode}
              showSourceNotes={settings.showSourceNotes}
              supplies={circuitSupplies}
              selectedSupplyId={effectiveSupplyId}
              onSelectSupply={setSelectedSupplyId}
              onChangeCircuits={updateDerivationCircuits}
            />
          </TabsContent>
          <TabsContent value="esquema" className="tab-panel">
            <EsquemaTab
              lga={lga}
              lgaResult={lgaResult}
              derivations={calculatedDerivations}
              installationType={installationType}
              generateDerivations={generateDerivations}
              onOpenDerivations={() => changeTab('di')}
            />
          </TabsContent>
          <TabsContent value="administrativos" className="tab-panel">
            <AdministrativosTab
              projectInfo={projectInfo}
              updateProjectInfo={updateProjectInfo}
              dwellings={interiorDwellings}
              selectedId={effectiveAdministrativeDwellingId}
              onSelectDwelling={setSelectedAdministrativeDwellingId}
              onChangeAdministrative={updateDerivationAdministrative}
              powerUnit={powerUnit}
              onViewElec3={setElec3DwellingId}
              onOpenTables={() => openReferenceTable('T25-A')}
            />
          </TabsContent>
          <TabsContent value="proyectos" className="tab-panel">
            <ProyectosTab
              projects={projects.projects}
              activeProjectId={projects.activeProjectId}
              activeProject={projects.activeProject}
              readOnly={projects.readOnly}
              notice={projects.lock.notice}
              error={projects.error}
              saveStatus={saveStatus}
              onTakeControl={projects.takeControl}
              onCreate={projects.createProject}
              onRename={projects.renameProject}
              onDuplicate={projects.duplicateProject}
              onDelete={projects.deleteProject}
              onSelect={projects.setActiveProject}
              onSaveNow={saveProjectNow}
              onImportJsonFile={loadProjectFile}
              onImportDatabase={importDatabaseFile}
              onDownloadDatabase={downloadDatabase}
              onExportJson={downloadJson}
            />
          </TabsContent>

            </div>
<LoadCalculatorRail
            railCollapsed={railCollapsed}
            effectiveActiveTab={effectiveActiveTab}
            powerUnit={powerUnit}
            result={result}
            installationType={installationType}
            project={project}
            railLga={railLga}
            calculatedDerivations={calculatedDerivations}
            railDerivationPowerW={railDerivationPowerW}
            railSelectedDerivation={railSelectedDerivation}
            railDwelling={railDwelling}
            openReferenceTable={openReferenceTable}
            openLineTables={openLineTables}
            projectFileInput={projectFileInput}
            loadProjectFile={loadProjectFile}
            reset={reset}
            setShowSettings={setShowSettings}
            projectInfo={projectInfo}
            setShowProjectInfo={setShowProjectInfo}
            showDownload={showDownload}
            setShowDownload={setShowDownload}
            documentKind={DOCUMENT_KIND}
            downloadReport={downloadReport}
            downloadJson={downloadJson}
            downloadMarkdown={downloadMarkdown}
            downloadText={downloadText}
            clear={clear}
            projectLoad={projectLoad}
          />
          </div>        </Tabs>
        <LoadCalculatorDialogs
          showLineTables={showLineTables}
          setShowLineTables={setShowLineTables}
          lineTableFocus={lineTableFocus}
          elec3DwellingId={elec3DwellingId}
          setElec3DwellingId={setElec3DwellingId}
          elec3Document={elec3Document}
          elec3DwellingLabel={elec3Dwelling?.label}
          elec2DwellingId={elec2DwellingId}
          setElec2DwellingId={setElec2DwellingId}
          elec2Document={elec2Document}
          elec2DwellingLabel={elec2Dwelling?.label}
          onSurgeTypeChange={(id, type) => updateDerivationInterior(id, { surgeType: type })}
        />
      </div>
      <SiteFooter />
    </main>
  )
}


function ModeBackdrop() {
  return (
    <div aria-hidden="true" className="mode-backdrop">
      <div className="mode-backdrop-grid" />
      <div className="mode-backdrop-dots" />
      <span className="mode-blob mode-blob-a" />
      <span className="mode-blob mode-blob-b" />
      <span className="mode-blob mode-blob-c" />
    </div>
  )
}

export default LoadCalculator

function LoadCalculatorHeader({ activeTabValue, explanationMode, theme, onToggleTheme, changeExplanationMode }: {
  activeTabValue: TabValue
  explanationMode: ExplanationMode
  theme: Theme
  onToggleTheme: () => void
  changeExplanationMode: (next: ExplanationMode) => void
}) {
  return (
          <SiteHeader titleAs="h1">
            <div className="flex flex-wrap items-center justify-end gap-2"><div className="hidden items-center gap-3 text-right sm:flex"><div><p className="text-xs text-ink-faint">Referencia normativa</p><p className="text-sm font-semibold text-brand">{NORM_BY_TAB[activeTabValue]} · REBT</p></div></div><div className="flex items-center gap-2"><label htmlFor="explanation-mode" className="min-w-[4.5rem] text-right text-xs font-semibold text-ink-faint">{explanationModeLabel(explanationMode)}</label><Switch id="explanation-mode" checked={explanationMode === 'didactic'} onCheckedChange={checked => changeExplanationMode(checked ? 'didactic' : 'calculation')} aria-label="Activar modo didáctico" /></div><Button type="button" variant="ghost" size="icon" aria-label={toggleLabel(theme)} title={toggleLabel(theme)} onClick={onToggleTheme}>{theme === 'dark' ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}</Button><Link href="/requisitos" aria-label="Requisitos para proyecto o memoria técnica" title="Requisitos para proyecto o memoria técnica" className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-ink-faint transition-colors hover:bg-control-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring"><ClipboardCheck aria-hidden="true" className="size-4" /></Link><Link href="/ayuda" aria-label="Cómo usar la app" title="Cómo usar la app" className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-ink-faint transition-colors hover:bg-control-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring"><HelpCircle aria-hidden="true" className="size-4" /></Link></div>
          </SiteHeader>
  )
}

function LoadCalculatorSaveStatus({ saveStatus, onDownloadJson }: { saveStatus: SaveStatus; onDownloadJson: () => void }) {
  return (
    <>
              {saveStatus.state === 'error' ? (
                <div role="alert" className="mb-4 flex flex-col gap-3 rounded-card border border-danger-line bg-danger-soft p-4 sm:flex-row sm:items-center sm:justify-between">
                  <p className="flex items-start gap-2 text-sm leading-6 text-ink">
                    <TriangleAlert className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden="true" />
                    <span><strong className="font-semibold">No se pudo guardar en este navegador.</strong> {saveStatus.message} El proyecto sigue en pantalla, pero se perdería al cerrar la pestaña.</span>
                  </p>
                  <Button type="button" variant="outline" className="h-auto shrink-0 gap-2 rounded-control px-4 py-2.5 font-semibold" onClick={() => onDownloadJson()}><FileJson data-icon="inline-start" /> Descargar JSON de emergencia</Button>
                </div>
              ) : (
                <p className="mb-4 flex items-center gap-2 text-xs text-ink-faint" role="status">
                  <Check className={`size-3.5 ${saveStatus.state === 'guardado' ? 'text-brand' : 'text-ink-faint'}`} aria-hidden="true" />
                  {saveStatus.state === 'guardado' ? 'Guardado en este dispositivo' : 'Guardando…'}
                </p>
              )}
    </>
  )
}

function LoadCalculatorTabBar({ activeTabValue, tabListRef, orderedVisibleTabs, getTabProps, getGripProps, onChangeTab, wideLayout, setWideLayout, railCollapsed, setRailCollapsed }: {
  activeTabValue: TabValue
  tabListRef: RefObject<HTMLDivElement | null>
  orderedVisibleTabs: string[]
  getTabProps: (tab: string) => Record<string, unknown>
  getGripProps: (tab: string) => Record<string, unknown>
  onChangeTab: (tab: TabValue) => void
  wideLayout: boolean
  setWideLayout: (updater: (current: boolean) => boolean) => void
  railCollapsed: boolean
  setRailCollapsed: (updater: (current: boolean) => boolean) => void
}) {
  const toolbarRef = useRef<HTMLDivElement>(null)
  // La barra puede cambiar de alto (pestañas visibles según el proyecto o el
  // salto entre menú móvil y barra de escritorio): publica su alto real para
  // que la barra de total y el rail se peguen debajo sin superponerse.
  useEffect(() => {
    const node = toolbarRef.current
    const shell = node?.closest<HTMLElement>('.mode-shell')
    if (!node || !shell) return
    const update = () => shell.style.setProperty('--sticky-tabs-height', `${Math.ceil(node.getBoundingClientRect().height)}px`)
    update()
    const observer = new ResizeObserver(update)
    observer.observe(node)
    return () => {
      observer.disconnect()
      shell.style.removeProperty('--sticky-tabs-height')
    }
  }, [])
  // Cuando el header sale del viewport, sus accesos (Requisitos y Ayuda) se
  // suman a la barra sticky para no tener que volver arriba a buscarlos.
  const [headerHidden, setHeaderHidden] = useState(false)
  useEffect(() => {
    const header = document.querySelector('header')
    if (!header) return
    const observer = new IntersectionObserver(
      ([entry]) => setHeaderHidden(!entry.isIntersecting),
      { threshold: 0 },
    )
    observer.observe(header)
    return () => observer.disconnect()
  }, [])
  return (
              <div ref={toolbarRef} className="tab-toolbar -mx-5 flex flex-col gap-2 px-5 md:flex-row md:flex-wrap md:items-center md:justify-between md:gap-x-3 md:gap-y-2 lg:-mx-8 lg:px-8">
                {/* En móvil la barra de pestañas no cabe: un botón burger abre
                    el menú de módulos. Desde md vuelve la barra con el reorden. */}
                <div className="w-full md:hidden">
                  <TabMenu activeTabValue={activeTabValue} orderedVisibleTabs={orderedVisibleTabs} onChangeTab={onChangeTab} />
                </div>
                {/* La fila queda reservada para las pestañas, compactas y alineadas
                    a la izquierda; los controles de vista van debajo, a la derecha.
                    El control de ancho queda fuera del tablist: un tablist sólo
                    contiene tabs, y así el reorden mide únicamente las pestañas. */}
                <div ref={tabListRef} className="hidden min-w-0 max-w-full md:block">
                  <TabsList data-active-tab={activeTabValue} className="tab-bar relative flex h-auto w-fit max-w-full items-center justify-start gap-1 rounded-tab-track border border-line bg-paper p-1">
                    <TabsIndicator />
                    {orderedVisibleTabs.map(tab => (
                      <TabsTrigger
                        key={tab}
                        value={tab}
                        data-tab={tab}
                        {...getTabProps(tab)}
                        className="tab-trigger relative z-10 h-auto flex-none gap-1.5 whitespace-nowrap rounded-tab px-2.5 py-1.5 text-center text-xs font-semibold sm:text-sm"
                      >
                        <span aria-hidden="true" {...getGripProps(tab)} className="tab-grip shrink-0"><GripVertical className="size-3.5" /></span>
                        <span aria-hidden="true" className={cn('tab-dot size-1.5 shrink-0 rounded-full', TAB_META[tab as TabValue].dot)} />
                        {TAB_META[tab as TabValue].label}
                      </TabsTrigger>
                    ))}
                  </TabsList>
                </div>
                {/* Controles de vista agrupados: siempre visibles en escritorio,
                    incluso con el rail minimizado, para poder restaurarlo. */}
                <div className="hidden items-center justify-end gap-1 md:flex md:ml-auto">
                  {headerHidden && (
                    <span className="inline-flex items-center gap-1 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 motion-safe:duration-200">
                      <HoverCard>
                        <HoverCardTrigger
                          render={
                            <Link
                              href="/requisitos"
                              aria-label="Requisitos para proyecto o memoria técnica"
                              className="inline-flex size-7 shrink-0 items-center justify-center rounded-lg text-ink-faint transition-colors hover:bg-control-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring"
                            />
                          }
                        >
                          <ClipboardCheck aria-hidden="true" className="size-4" />
                        </HoverCardTrigger>
                        <HoverCardContent side="bottom" align="end" className="w-64 rounded-panel border border-line bg-paper p-3 shadow-panel">
                          <p className="text-xs font-semibold text-ink-strong">Requisitos</p>
                          <p className="mt-1 text-xs leading-5 text-ink-faint">Requisitos para proyecto o memoria técnica</p>
                        </HoverCardContent>
                      </HoverCard>
                      <HoverCard>
                        <HoverCardTrigger
                          render={
                            <Link
                              href="/ayuda"
                              aria-label="Cómo usar la app"
                              className="inline-flex size-7 shrink-0 items-center justify-center rounded-lg text-ink-faint transition-colors hover:bg-control-hover hover:text-foreground focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring"
                            />
                          }
                        >
                          <HelpCircle aria-hidden="true" className="size-4" />
                        </HoverCardTrigger>
                        <HoverCardContent side="bottom" align="end" className="w-64 rounded-panel border border-line bg-paper p-3 shadow-panel">
                          <p className="text-xs font-semibold text-ink-strong">Ayuda</p>
                          <p className="mt-1 text-xs leading-5 text-ink-faint">Cómo usar la app</p>
                        </HoverCardContent>
                      </HoverCard>
                    </span>
                  )}
                  <HoverCard>
                    <HoverCardTrigger
                      render={
                        <Button
                          type="button"
                          variant="outline"
                          size="icon-sm"
                          aria-pressed={wideLayout}
                          aria-label="Ancho completo"
                          onClick={() => setWideLayout(current => !current)}
                        />
                      }
                    >
                      {wideLayout ? <Minimize2 aria-hidden="true" className="size-3.5" /> : <Maximize2 aria-hidden="true" className="size-3.5" />}
                    </HoverCardTrigger>
                    <HoverCardContent side="bottom" align="end" className="w-64 rounded-panel border border-line bg-paper p-3 shadow-panel">
                      <p className="text-xs font-semibold text-ink-strong">Ancho completo</p>
                      <p className="mt-1 text-xs leading-5 text-ink-faint">{wideLayout ? 'Volver al ancho centrado' : 'Ocupar todo el ancho de la pantalla'}</p>
                    </HoverCardContent>
                  </HoverCard>
                  <HoverCard>
                    <HoverCardTrigger
                      render={
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label="Panel de proyecto"
                          aria-expanded={!railCollapsed}
                          aria-controls="project-rail"
                          onClick={() => setRailCollapsed(current => !current)}
                        />
                      }
                    >
                      {railCollapsed ? <PanelRightOpen aria-hidden="true" /> : <PanelRightClose aria-hidden="true" />}
                    </HoverCardTrigger>
                    <HoverCardContent side="bottom" align="end" className="w-64 rounded-panel border border-line bg-paper p-3 shadow-panel">
                      <p className="text-xs font-semibold text-ink-strong">Panel de proyecto</p>
                      <p className="mt-1 text-xs leading-5 text-ink-faint">{railCollapsed ? 'Mostrar el panel de proyecto' : 'Minimizar el panel de proyecto'}</p>
                    </HoverCardContent>
                  </HoverCard>
                </div>
              </div>
  )
}

function TabMenu({ activeTabValue, orderedVisibleTabs, onChangeTab }: {
  activeTabValue: TabValue
  orderedVisibleTabs: string[]
  onChangeTab: (tab: TabValue) => void
}) {
  const activeMeta = TAB_META[activeTabValue]
  return (
    <Menu.Root>
      <Menu.Trigger
        render={
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="tab-menu-trigger h-auto min-h-11 w-full justify-between gap-2 rounded-tab-track border-line bg-paper px-3 py-2 text-sm font-semibold text-ink-strong shadow-card"
          />
        }
      >
        <span className="flex min-w-0 items-center gap-2">
          <MenuIcon aria-hidden="true" className="size-4 text-ink-muted" />
          <span aria-hidden="true" className={cn('tab-dot size-1.5 shrink-0 rounded-full', activeMeta.dot)} />
          <span className="truncate">
            <span className="sr-only">Módulos: </span>
            {activeMeta.label}
          </span>
        </span>
        <ChevronDown
          aria-hidden="true"
          className="size-4 text-ink-muted transition-transform duration-200 group-data-[popup-open]/button:rotate-180"
        />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner side="bottom" align="start" sideOffset={6} className="isolate z-50">
          <Menu.Popup
            data-active-tab={activeTabValue}
            aria-label="Cambiar de módulo"
            className="tab-menu max-h-(--available-height) w-(--anchor-width) origin-(--transform-origin) overflow-y-auto rounded-panel border border-line bg-popover p-1.5 text-popover-foreground shadow-panel outline-none data-open:animate-in data-open:duration-200 data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:duration-200 data-closed:fade-out-0 data-closed:zoom-out-95"
          >
            <p className="px-2.5 pb-1 pt-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-faint">Módulos</p>
            <Menu.RadioGroup
              value={activeTabValue}
              onValueChange={value => onChangeTab(value as TabValue)}
              className="flex flex-col gap-0.5"
            >
              {orderedVisibleTabs.map(tab => {
                const meta = TAB_META[tab as TabValue]
                return (
                  <Menu.RadioItem
                    key={tab}
                    value={tab}
                    data-tab={tab}
                    label={meta.label}
                    closeOnClick
                    className="tab-menu-item"
                  >
                    <span aria-hidden="true" className={cn('size-1.5 shrink-0 rounded-full', meta.dot)} />
                    <span className="min-w-0 flex-1 truncate">{meta.label}</span>
                    <Menu.RadioItemIndicator className="tab-menu-check">
                      <Check aria-hidden="true" className="size-4" />
                    </Menu.RadioItemIndicator>
                  </Menu.RadioItem>
                )
              })}
            </Menu.RadioGroup>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}

function LoadCalculatorRail({
  railCollapsed, effectiveActiveTab, powerUnit, result, installationType, project, railLga, calculatedDerivations,
  railDerivationPowerW, railSelectedDerivation, railDwelling, openReferenceTable, openLineTables, projectFileInput,
  loadProjectFile, reset, setShowSettings, projectInfo, setShowProjectInfo, showDownload, setShowDownload, documentKind,
  downloadReport, downloadJson, downloadMarkdown, downloadText, clear, projectLoad,
}: {
  railCollapsed: boolean
  effectiveActiveTab: Exclude<TabValue, 'administrativos' | 'resumen' | 'proyectos'>
  powerUnit: 'W' | 'kW'
  result: ReturnType<typeof computeLoadForecast>
  installationType: InstallationType
  project: ReturnType<typeof calculateProject>
  railLga: RailLineSummary
  calculatedDerivations: Array<Derivation & { result: ReturnType<typeof computeLine> }>
  railDerivationPowerW: number
  railSelectedDerivation: RailSelectedDerivation | null
  railDwelling: RailDwellingSummary | null
  openReferenceTable: (key: TableKey) => void
  openLineTables: (tables?: TableKey[]) => void
  projectFileInput: RefObject<HTMLInputElement | null>
  loadProjectFile: (file: File | undefined) => void
  reset: () => void
  setShowSettings: (value: boolean) => void
  projectInfo: ProjectInfo
  setShowProjectInfo: (value: boolean) => void
  showDownload: boolean
  setShowDownload: (value: boolean) => void
  documentKind: string
  downloadReport: () => void
  downloadJson: () => void
  downloadMarkdown: () => void
  downloadText: () => void
  clear: () => void
  projectLoad: { kind: 'ok' | 'error'; message: string } | null
}) {
  return (
    <aside id="project-rail" data-collapsed={railCollapsed ? 'true' : undefined} aria-hidden={railCollapsed ? true : undefined} inert={railCollapsed} className="rail-panel flex min-w-0 flex-col gap-4 overflow-x-hidden [&>*]:shrink-0 xl:sticky xl:top-[var(--rail-sticky-top)] xl:max-h-[var(--rail-sticky-max)] xl:self-start xl:overflow-y-auto"><RailResult
                // Datos administrativos no calcula nada: la tarjeta sigue la previsión.
                tab={effectiveActiveTab}
                unit={powerUnit}
                loadTotal={result.total}
                loadRows={([
                  ['P1', 'Viviendas', result.p1, result.homes > 0],
                  ['P2', 'Servicios generales', result.p2, result.p2 > 0],
                  ['P3', 'Locales y oficinas', result.p3, result.p3 > 0],
                  ['P4', 'Garajes', result.p4, result.p4 > 0],
                  ['P5', 'IRVE', result.p5, result.p5 > 0],
                ] as const).filter(row => Boolean(row[3]))}
                installationType={installationType}
                lgaPowerW={project.lga.powerW}
                lga={railLga}
                derivationCount={calculatedDerivations.length}
                derivationPowerW={railDerivationPowerW}
                selectedDerivation={railSelectedDerivation}
                dwelling={railDwelling}
                onOpenTables={() => openReferenceTable('T25-A')}
                onOpenLineTables={openLineTables}
              />
                            <RailGroup title="Proyecto">
                  <Button type="button" variant="outline" className="w-full h-auto gap-2 rounded-control px-4 py-3 font-semibold" onClick={() => projectFileInput.current?.click()}><FolderOpen data-icon="inline-start" /> Cargar proyecto</Button>
                  <Input ref={projectFileInput} type="file" accept="application/json,.json" className="hidden" onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; loadProjectFile(file) }} />
                  <Button type="button" variant="outline" className="w-full h-auto gap-2 rounded-control px-4 py-3 font-semibold" onClick={reset}><RotateCcw data-icon="inline-start" /> Cargar ejemplo</Button>
                </RailGroup>
                <RailGroup title="Configuración">
    <button type="button" className="grid w-full grid-cols-[auto_1fr] items-center gap-x-3 gap-y-2 rounded-card border border-line bg-paper p-5 text-left shadow-card transition-colors hover:border-brand-line hover:bg-brand-soft/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand" onClick={() => setShowSettings(true)}>
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand"><SlidersHorizontal className="size-4" /></span>
                  <span className="min-w-0 text-sm font-bold">Parámetros de cálculo</span>
                  <span className="col-span-2 text-xs leading-5 text-ink-faint">Ajusta viviendas, garajes, coeficientes y equipos en un solo lugar.</span>
                  <span className="col-span-2 flex items-center justify-end gap-1 text-xs font-semibold text-brand">Configurar<ChevronRight className="size-3.5" aria-hidden="true" /></span>
                </button>
                <section className="rounded-card border border-line bg-paper p-5 shadow-card">
                  <div className="mb-3"><h3 className="text-sm font-bold">Datos de la memoria técnica</h3><p className="mt-1 text-xs leading-5 text-ink-faint">Completa los datos que aparecerán en la cabecera del PDF.</p></div>
                  {(projectInfo.logo || projectInfo.companyName) && <div className="mb-3 flex items-center gap-3 rounded-control border border-line bg-surface-muted/60 p-3">{projectInfo.logo && <span className="flex h-10 max-w-[140px] shrink-0 items-center justify-center rounded-lg border border-line bg-paper p-1.5"><img src={projectInfo.logo} alt={`Logo de ${projectInfo.companyName || 'la empresa'}`} className="max-h-full w-auto max-w-[132px] object-contain" /></span>}<span className="min-w-0"><span className="block truncate text-sm font-semibold">{projectInfo.companyName || 'Sin nombre de empresa'}</span><span className="mt-0.5 block text-xs text-ink-faint">Membrete del PDF</span></span></div>}
                  <Button type="button" variant="outline" className="w-full h-auto gap-2 rounded-control px-4 py-3 font-semibold w-full" onClick={() => setShowProjectInfo(true)}><Building2 data-icon="inline-start" /> Editar datos del proyecto</Button>
                </section>
                </RailGroup>

            
                <DownloadDialog
                  open={showDownload}
                  onOpenChange={setShowDownload}
                  documentKind={documentKind}
                  onDownloadReport={downloadReport}
                  onDownloadJson={downloadJson}
                  onDownloadMarkdown={downloadMarkdown}
                  onDownloadText={downloadText}
                />
                <RailGroup title="Salida">
                  <Button type="button" variant="default" className="w-full h-auto gap-2 rounded-control px-4 py-3 font-semibold" onClick={() => setShowDownload(true)}><Download data-icon="inline-start" /> Descargar datos</Button>
                </RailGroup>
                <RailGroup title="Referencias">
    <button type="button" aria-haspopup="dialog" aria-controls="line-tables-dialog" className="flex w-full items-center justify-between rounded-control border border-line bg-paper px-4 py-3 text-left text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand" onClick={() => openLineTables()}>
            <span>Tablas y referencias</span><span className="flex items-center gap-2 text-brand"><span className="text-xs">Ver tablas</span><Table2 className="size-4" /></span>
          </button>
                </RailGroup>
                <div className="flex flex-col gap-2 border-t border-line pt-4">
                  <Button type="button" variant="outline" className="w-full h-auto gap-2 rounded-control px-4 py-3 font-semibold text-danger" aria-label="Limpiar datos del proyecto y memoria técnica" onClick={clear}><Trash2 data-icon="inline-start" /> Limpiar</Button>
                  {projectLoad && <p role={projectLoad.kind === 'error' ? 'alert' : 'status'} className={`text-xs leading-5 ${projectLoad.kind === 'error' ? 'text-danger' : 'text-ink-faint'}`}>{projectLoad.message}</p>}
                </div>
              </aside>
  )
}

function LoadCalculatorDialogs({
  showLineTables, setShowLineTables, lineTableFocus, elec3DwellingId, setElec3DwellingId, elec3Document, elec3DwellingLabel,
  elec2DwellingId, setElec2DwellingId, elec2Document, elec2DwellingLabel, onSurgeTypeChange,
}: {
  showLineTables: boolean
  setShowLineTables: (open: boolean) => void
  lineTableFocus: TableKey[] | null
  elec3DwellingId: string | null
  setElec3DwellingId: (id: string | null) => void
  elec3Document: ReturnType<typeof buildDwellingDocument> | null
  elec3DwellingLabel: string | undefined
  elec2DwellingId: string | null
  setElec2DwellingId: (id: string | null) => void
  elec2Document: ReturnType<typeof buildDwellingDocument> | null
  elec2DwellingLabel: string | undefined
  onSurgeTypeChange: (id: string, type: 'tipo1' | 'tipo2' | 'tipo3') => void
}) {
  return (
    <>
      <LineTablesDialog open={showLineTables} onOpenChange={setShowLineTables} tables={lineTableFocus ?? undefined} />
      <Elec3PreviewDialog open={elec3DwellingId != null} onOpenChange={open => { if (!open) setElec3DwellingId(null) }} document={elec3Document} dwellingLabel={elec3DwellingLabel} />
      <Elec2PreviewDialog open={elec2DwellingId != null} onOpenChange={open => { if (!open) setElec2DwellingId(null) }} document={elec2Document} dwellingLabel={elec2DwellingLabel} onSurgeTypeChange={elec2DwellingId == null ? undefined : type => onSurgeTypeChange(elec2DwellingId, type)} />
    </>
  )
}
