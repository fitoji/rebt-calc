'use client'

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight, DraftingCompass, FileText, Info, Plus, Table2, Trash2, TriangleAlert, X } from 'lucide-react'
import { toast } from 'sonner'
import { bindDrag, bindDragPreview, dragThreshold } from '@ui-sdk/core'

import { BoeLink, BOE_REBT, InfoHint, SourceNote } from '@/components/source-note'
import { CalculationSteps, type ExplanationStep } from '@/components/calculation-steps'
import { CircuitSectionSelect } from '@/components/circuit-section-select'
import { ProtectionSelect } from '@/components/line-modules'
import { DifferentialTypesDialog } from '@/components/differential-types-dialog'
import { explainDwelling, resolveInteriorInputs as resolveInteriorInputsBase } from '../lib/dwelling-explanation.mjs'
import { TableButton } from '@/components/table-button'
import { Button } from '@/components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Checkbox } from '@/components/ui/checkbox'
import { FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { DIFFERENTIAL_SENSITIVITY_MA, defaultCircuitsFor, evaluateInterior, resolveInterior } from '../lib/interior-installation.mjs'
import { DIFFERENTIAL_RATED_CURRENTS_A, UPSTREAM_SENSITIVITY_MA, addDifferential, assignCircuit, canAssignCircuit, normalizeDifferentials, removeCircuit, removeDifferential } from '../lib/differentials.mjs'
import { C4_PAIRS, C12_BASE_IDS, HOUSING_CIRCUIT_MAX_DROP, HOUSING_CIRCUIT_TABLE, HOUSING_CIRCUIT_TABLE_NOTES, c4BranchPoints, circuitPowerW, housingCircuitLength, housingCircuitFactor, housingCircuitForecastW, housingCircuitIb, housingCircuitSimultaneityPercent, housingCircuitSizing, housingCircuitsFor, housingGradeFor, resolveC12Base, resolveC4Split, sectionOverrideWarning } from '../lib/housing-circuits.mjs'
import { MAX_POINTS, POINT_CIRCUITS, POINT_CIRCUIT_LABELS, ROOM_LABELS, ROOM_NAME_MAX_LENGTH, ROOM_TYPES, applyPointOverrides, declarableCircuits, declaredPointsWarnings, declaredPointsWarningsByRoom, pointLimitWarnings, roomLabels, suggestedLengthFor, totalPoints } from '../lib/housing-points.mjs'
import { HOUSING_POWER_STEPS, ICP_RATINGS } from '../lib/normative-tables.mjs'
import { declaredGradeOf, electrificationGradeWarning } from '../lib/electrification-grade.mjs'
import { formatPower, formatPowerValue, powerFieldValue, storePower } from '../lib/power-units.mjs'
import { INTERIOR_CONDUCTORS, type InteriorConductor } from '../lib/interior-conductors.mjs'
import { igaForDerivation } from '../lib/housing-supply.mjs'

/**
 * Los datos administrativos de una instalación (S5): número, piso, puerta,
 * superficie del local, resistencia de tierra y el titular cuando difiere del
 * proyecto. Viajan como texto declarado en `derivation.administrative`, dentro del
 * snapshot. El vacío significa «no declarado» y `lib/administrative.mjs` resuelve
 * la herencia al imprimir la hoja 2: la card nunca copia ni convierte.
 */
export type InteriorAdministrative = {
  numero: string
  piso: string
  puerta: string
  superficieLocalM2: string
  resistenciaTierraOhm: string
  titularName: string
}

export type InstallationType = 'sinTubo' | 'tuboEncastrado' | 'tuboSinEncastrar' | 'enterrado'

const INSTALLATION_TYPE_ITEMS: Array<{ value: InstallationType; label: string }> = [
  { value: 'sinTubo', label: 'Sin tubo protector (sistema)' },
  { value: 'tuboEncastrado', label: 'Bajo tubo · encastrado' },
  { value: 'tuboSinEncastrar', label: 'Bajo tubo · sin encastrar' },
  { value: 'enterrado', label: 'Conductor enterrado' },
]

export type SurgeType = 'tipo1' | 'tipo2' | 'tipo3'

const SURGE_TYPE_ITEMS: Array<{ value: SurgeType; label: string }> = [
  { value: 'tipo1', label: 'Tipo 1 · descargas atmosféricas' },
  { value: 'tipo2', label: 'Tipo 2 · sobretensiones por maniobras' },
  { value: 'tipo3', label: 'Tipo 3 · protección en el punto de utilización' },
]

export type DifferentialType = 'AC' | 'A' | 'F' | 'B'

/** Un diferencial declarado: tipo de onda, sensibilidad y circuitos que protege. */
export type DifferentialDevice = {
  id: string
  type: DifferentialType | null
  inA: number | null
  sensitivityMa: number
  selective: boolean
  rdcDd: boolean
  circuits: string[]
}

const DIFFERENTIAL_TYPE_ITEMS: Array<{ value: DifferentialType; label: string }> = [
  { value: 'AC', label: 'AC · corriente alterna sinusoidal' },
  { value: 'A', label: 'A · alterna y pulsante' },
  { value: 'F', label: 'F · frecuencia variable' },
  { value: 'B', label: 'B · continua y alterna' },
]

/** El bloque de una instalación que todavía no declaró nada: las seis claves, vacías. */
export const EMPTY_INTERIOR_ADMINISTRATIVE: InteriorAdministrative = { numero: '', piso: '', puerta: '', superficieLocalM2: '', resistenciaTierraOhm: '', titularName: '' }

export type InteriorDwelling = {
  id: string
  label: string
  powerW: number
  housingIgaA?: number
  /** IGA declarado para esta derivación; el mismo valor que edita la tabla de DI (0 = el recomendado). */
  protectionA?: number
  /** Calibre recomendado por su escalón de potencia; el selector lo marca y lo muestra con el campo en 0. */
  recommendedProtection?: number | null
  housingAreaM2?: number
  /** Grado que la previsión de cargas declara para esta vivienda (ITC-BT-25 §2.3.2). */
  housingDeclaredGrade?: 'Básica' | 'Elevada'
  /** Lo que esta instalación declara para la hoja 2; lo que falte se hereda del proyecto. */
  administrative?: Partial<InteriorAdministrative>
  interior?: {
    contractedPowerW: number
    circuits: number
    hasSurge: boolean
    lengths?: Record<string, number>
    rooms?: Array<{ id?: string; type: string; area: number; length: number; nombre?: string; C1?: number; C2?: number; C3?: number; C5?: number; C6?: number; C7?: number }>
    hasHeating?: boolean
    hasCooling?: boolean
    hasDryer?: boolean
    pointsOverride?: Record<string, number>
    circuitPowerOverride?: Record<string, number>
    /** Sección elegida por circuito; ausente = la calculada. */
    sectionOverride?: Record<string, number>
    /** Aislamiento de la instalación en kΩ: un valor para toda la vivienda. */
    insulationKohm?: number
    /** Qué columna de canalización del ELEC-3 se imprime para esta vivienda. */
    installationType?: InstallationType
    buriedDepthM?: number
    surgeType?: SurgeType
    hasDifferential?: boolean
    differentialType?: DifferentialType
    /** ITC-BT-25 tabla 1 nota (8): 1 circuito C4, 2 o 3 circuitos independientes. */
    c4Mode?: 1 | 2 | 3
    /** Par de aparatos que comparte circuito cuando `c4Mode` es 2. */
    c4Pair?: string
    /** Circuitos que el proyecto desactiva: no se listan ni se tienen en cuenta. */
    disabledCircuits?: string[]
    /** Qué circuito amplía C12 (C3, C4 o C5); sin declarar, C12 no hereda nada. */
    c12Base?: C12Base
    /** Diferenciales declarados con su tipo y agrupación de circuitos. */
    differentials?: DifferentialDevice[]
  }
}

const fmt = (value: number) => new Intl.NumberFormat('es-ES', { maximumFractionDigits: 0 }).format(value)
const fmtDec = (value: number) => new Intl.NumberFormat('es-ES', { maximumFractionDigits: 1 }).format(value)
/** Dos decimales fijos: caída e intensidad de cálculo. */
const fmt2 = (value: number) => new Intl.NumberFormat('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value)
/** Color de fila por circuito. El hover repite el tinte para que la fila no se destiña al pasar el cursor. */
const CIRCUIT_ROW_TINT: Record<string, string> = {
  C1: 'bg-circuit-yellow hover:bg-circuit-yellow',
  C2: 'bg-circuit-red hover:bg-circuit-red',
  C3: 'bg-circuit-gray hover:bg-circuit-gray',
  C4: 'bg-circuit-gray-soft hover:bg-circuit-gray-soft',
  'C4.1': 'bg-circuit-gray-soft hover:bg-circuit-gray-soft',
  'C4.2': 'bg-circuit-gray-soft hover:bg-circuit-gray-soft',
  'C4.3': 'bg-circuit-gray-soft hover:bg-circuit-gray-soft',
  C6: 'bg-circuit-yellow hover:bg-circuit-yellow',
  C7: 'bg-circuit-red hover:bg-circuit-red',
  C8: 'bg-circuit-orange hover:bg-circuit-orange',
  C9: 'bg-circuit-sky hover:bg-circuit-sky',
  C10: 'bg-circuit-green-soft hover:bg-circuit-green-soft',
  C11: 'bg-circuit-lilac hover:bg-circuit-lilac',
  C12: 'bg-circuit-gray hover:bg-circuit-gray',
  C13: 'bg-circuit-green hover:bg-circuit-green',
}
/** La serie sale del registro normativo: aquí solo se formatea para el texto. */
const ICP_SERIES_TEXT = `${ICP_RATINGS.map(rating => fmtDec(rating)).join(' · ')} A`

/** Puntos que una estancia declara además de su mínimo de la tabla 2 (S1). */
export type DeclaredCircuit = 'C1' | 'C2' | 'C3' | 'C4' | 'C5' | 'C6' | 'C7'

/** Circuito base que C12 puede ampliar (ITC-BT-25 tabla 1). */
export type C12Base = 'C3' | 'C4' | 'C5'

/** Opciones del selector de C12: el id del base y el nombre que publica la tabla 1. */
const C12_BASE_ITEMS: Array<{ value: C12Base; label: string }> = C12_BASE_IDS.map(id => {
  const circuit = HOUSING_CIRCUIT_TABLE.find(row => row.id === id)
  return { value: id, label: circuit == null ? id : `${id} · ${circuit.name}` }
})

/**
 * Una estancia de la vivienda. Los seis campos de puntos son opcionales: una
 * estancia guardada sin ellos sigue siendo válida y cuenta sólo su mínimo (S6).
 * C6 y C7 sólo se ofrecen con electrificación elevada (S1). El nombre es
 * opcional y tampoco suma una columna: se edita dentro de la celda de tipo (S10).
 */
export type InteriorRoomRow = { id: string; type: string; area: number; length: number; nombre?: string; C1?: number; C2?: number; C3?: number; C4?: number; C5?: number; C6?: number; C7?: number }

export type InteriorInputsState = {
  contractedPowerW: number
  circuits: number
  hasSurge: boolean
  lengths: Record<string, number>
  rooms: InteriorRoomRow[]
  hasHeating: boolean
  hasCooling: boolean
  hasDryer: boolean
  pointsOverride: Record<string, number>
  circuitPowerOverride: Record<string, number>
  sectionOverride: Record<string, number>
  insulationKohm?: number
  installationType?: InstallationType
  buriedDepthM?: number
  surgeType?: SurgeType
  hasDifferential?: boolean
  differentialType?: DifferentialType
  c4Mode: 1 | 2 | 3
  c4Pair: string
  disabledCircuits: string[]
  c12Base?: C12Base
  differentials?: DifferentialDevice[]
}

export function resolveInteriorInputs(dwelling: InteriorDwelling): InteriorInputsState {
  // `c12Base` no lo resuelve el módulo compartido: la declaración viaja tal cual
  // en el interior de la derivación y la card la lee con `resolveC12Base`, la
  // misma regla que usa el resto de la app (S1, S5).
  return { ...(resolveInteriorInputsBase(dwelling) as InteriorInputsState), c12Base: dwelling.interior?.c12Base }
}

/** Points typed by the user: a whole, non-negative number, `0` when the field is empty. */
function pointCount(raw: string) {
  const parsed = Math.floor(Number(raw))
  return Number.isFinite(parsed) ? Math.max(0, parsed) : 0
}

/** Power typed by the user: a positive number of watts, `null` when the field is empty or not a power. */
function manualPower(raw: string, unit: 'W' | 'kW') {
  if (raw.trim() === '') return null
  const watts = storePower(Number(raw), unit)
  return Number.isFinite(watts) && watts > 0 ? watts : null
}

function roomLabel(type: string) {
  return ROOM_LABELS[type as keyof typeof ROOM_LABELS] ?? type
}

/** Un aviso de S9, tal como lo emite el módulo compartido. */
type RoomPointWarning = { room: string; label: string; circuit: string; minimum: number; declared: number; message: string }

/**
 * Puntos declarados de una estancia, uno por circuito (S1).
 *
 * El campo sólo se dibuja en los circuitos que la estancia ofrece en el grado de
 * su vivienda: C3 y C4 en la cocina, C5 en baño y cocina, nunca en el resto, y C6 y C7 sólo
 * con electrificación elevada. Cada campo se anuncia con su circuito y con la
 * etiqueta de su estancia —la que comparte con la tabla y con los avisos (S10)—,
 * así que dos estancias del mismo tipo no se confunden. El campo vacío no declara
 * nada: la estancia vuelve a contar su mínimo de tabla 2.
 *
 * El campo que declara por debajo del mínimo de la tabla 2 se marca como inválido
 * y se describe con el mismo aviso que la card lista bajo la tabla (S9): el texto
 * sigue saliendo del módulo compartido, aquí sólo se ata al campo.
 */
function RoomPointField({ room, circuit, grade, roomIndex, warning, label, onPatch }: { room: InteriorRoomRow; circuit: DeclaredCircuit; grade: 'basic' | 'elevated'; roomIndex: number; warning?: RoomPointWarning; label: string; onPatch: (id: string, circuit: DeclaredCircuit, raw: string) => void }) {
  if (!declarableCircuits(room.type, grade).includes(circuit)) return <span aria-hidden="true" className="text-ink-faint">—</span>
  const descriptionId = warning == null ? undefined : `estancia-puntos-aviso-${roomIndex}-${circuit}`
  return (
    <>
      <Input
        aria-label={`${POINT_CIRCUIT_LABELS[circuit]} (${circuit}) · ${label}`}
        aria-invalid={warning == null ? undefined : true}
        aria-describedby={descriptionId}
        type="number" min="0" step="1" value={room[circuit] ?? ''}
        onChange={event => onPatch(room.id, circuit, event.target.value)}
        className="w-14"
      />
      {warning != null && <span id={descriptionId} className="sr-only">{warning.message}</span>}
    </>
  )
}

export function stepLabel(powerW: number, powerUnit: 'W' | 'kW') {
  const step = HOUSING_POWER_STEPS.find(([, watts]) => Number(watts) === powerW)
  return step ? `${step[0]} · ${formatPower(Number(step[1]), powerUnit)}` : `${formatPower(powerW, powerUnit)} · fuera de tabla`
}

/**
 * Interior installation of one dwelling: DGMP and protections, ITC-BT-25.
 *
 * The IGA comes from the dwelling power step; the contracted power and the
 * number of circuits are the only two project-specific data points, and both
 * feed the checks and the differential count.
 */
export type InteriorPanelProps = {
  dwellings: InteriorDwelling[]
  selectedId: string | null
  onSelect: (id: string) => void
  onChange: (id: string, patch: Partial<InteriorInputsState>) => void
  /**
   * El IGA se declara por derivación y lo guarda la misma derivación que edita la
   * tabla de DI: la card devuelve el valor y no abre estado propio (S2, S3).
   */
  onChangeIga: (id: string, value: number) => void
  /** Abre la memoria ELEC-3 de la vivienda elegida; el panel no arma el documento. */
  onViewElec3?: (dwellingId: string) => void
  /** Abre el esquema ELEC-2 de la vivienda elegida; el panel no arma la hoja. */
  onViewElec2?: (dwellingId: string) => void
  /**
   * Abre «Tablas y referencias», donde ya vive la tabla A que fija el IGA. El
   * panel no posee ese diálogo: el botón de tabla sólo pide que se abra (S3, S5).
   */
  onOpenTables: () => void
  /** Tipo de conductor de los circuitos interiores (ITC-BT-26), declarado en Cuadros. */
  interiorConductor: InteriorConductor
  onInteriorConductorChange: (value: InteriorConductor) => void
  /** Abre el panel único en la tabla de la guía BT-26. */
  onOpenConductorTable: () => void
  /** Unidad con la que se leen y se escriben las potencias; el vatío sigue siendo la unidad guardada. */
  powerUnit: 'W' | 'kW'
  hasIrve?: boolean
  explanationMode?: 'calculation' | 'didactic'
  showSourceNotes?: boolean
}

/** Selector del tipo de conductor de los circuitos interiores (ITC-BT-26). */
function InteriorConductorField({ value, onChange, onOpenConductorTable }: { value: InteriorConductor; onChange: (value: InteriorConductor) => void; onOpenConductorTable: () => void }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 rounded-control bg-surface-muted p-3">
      <div className="min-w-0">
        <p className="text-xs font-semibold text-ink-muted">Tipo de conductor de los circuitos interiores</p>
        <p className="mt-0.5 text-[11px] leading-4 text-ink-faint">ITC-BT-26 · se imprime en el campo «Tipo de conductor» del ELEC-3.</p>
      </div>
      <div className="flex min-w-0 flex-col gap-1.5">
        <Label htmlFor="interior-conductor" className="text-xs font-semibold text-ink-muted">Conductor</Label>
        <div className="flex items-center gap-2">
          <Select value={value} onValueChange={next => { if (next != null) onChange(next as InteriorConductor) }}>
            <SelectTrigger id="interior-conductor" className="h-9 w-full min-w-0 text-sm sm:min-w-[12rem]"><SelectValue>{(selected: string | null) => selected ?? value}</SelectValue></SelectTrigger>
            <SelectContent alignItemWithTrigger={false}><SelectGroup>{INTERIOR_CONDUCTORS.map(option => <SelectItem key={option} value={option}>{option}</SelectItem>)}</SelectGroup></SelectContent>
          </Select>
          <TableButton ariaLabel="Ver tabla de conductores · Guía-BT-26" onOpen={onOpenConductorTable} />
        </div>
      </div>
    </div>
  )
}

/**
 * La card completa cuando el proyecto todavía no tiene viviendas. Vive fuera del
 * cuerpo para que sus hooks (el aviso por puntos de la ITC-BT-25 §2.3.2) no queden
 * detrás de un retorno temprano y cambien de orden al generar derivaciones.
 */
function EmptyInteriorPanel({ interiorConductor, onInteriorConductorChange, onOpenConductorTable }: Pick<InteriorPanelProps, 'interiorConductor' | 'onInteriorConductorChange' | 'onOpenConductorTable'>) {
  return (
    <section className="rounded-card border border-line bg-paper p-5 shadow-card">
      <h3 className="font-bold">Instalaciones interiores</h3>
      <p className="mt-2 flex items-start gap-2 rounded-control bg-brand-soft p-3 text-sm leading-6 text-brand-ink"><Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />Todavía no hay viviendas. Generá las derivaciones desde la previsión en la pestaña DI y volvé acá.</p>
      <div className="mt-3"><InteriorConductorField value={interiorConductor} onChange={onInteriorConductorChange} onOpenConductorTable={onOpenConductorTable} /></div>
    </section>
  )
}

/** Bloque de la card: rótulo estable y separación por línea, sin cards anidadas. */
function PanelSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-6 border-t border-line pt-5 first:mt-0 first:border-t-0 first:pt-0">
      <h4 className="text-xs font-semibold uppercase tracking-wide text-ink-muted">{title}</h4>
      <div className="mt-3">{children}</div>
    </section>
  )
}

export function InteriorPanel(props: InteriorPanelProps) {
  if (props.dwellings.length === 0) return <EmptyInteriorPanel {...props} />
  return <InteriorPanelBody {...props} />
}

function InteriorPanelBody({ dwellings, selectedId, onSelect, onChange, onChangeIga, onViewElec3, onViewElec2, onOpenTables, interiorConductor, onInteriorConductorChange, onOpenConductorTable, powerUnit, hasIrve = false, explanationMode = 'calculation', showSourceNotes = true }: InteriorPanelProps) {
  const [showCircuitTable, setShowCircuitTable] = useState(false)
  const [showDifferentialTypes, setShowDifferentialTypes] = useState(false)
  const [dragOverDevice, setDragOverDevice] = useState<string | null>(null)
  const dragCleanup = useRef<(() => void) | null>(null)
  const dragPreview = useRef<ReturnType<typeof bindDragPreview> | null>(null)
  const dragTarget = useRef<HTMLElement | null>(null)
  useEffect(() => () => {
    dragCleanup.current?.()
    dragPreview.current?.remove()
    dragTarget.current?.removeAttribute('data-over')
  }, [])

  const dwelling = dwellings.find(entry => entry.id === selectedId) ?? dwellings[0]
  const inputs = resolveInteriorInputs(dwelling)
  const { c4Mode, c4Pair } = resolveC4Split(inputs)
  // El número de circuitos lo fija el grado de electrificación, no el proyecto:
  // la básica tiene cinco y la elevada doce. El interior guardado puede traer un
  // valor viejo, así que se resuelve acá. C4 añade circuitos físicos, pero la
  // nota (8) los excluye del recuento de diferenciales.
  const evaluation = evaluateInterior({
    igaA: igaForDerivation(dwelling),
    powerW: dwelling.powerW,
    ...inputs,
    circuits: Math.max(0, defaultCircuitsFor(dwelling.powerW) + (c4Mode - 1) - inputs.disabledCircuits.length),
    c4Mode,
  })

  const setInput = (patch: Partial<typeof inputs>) => onChange(dwelling.id, patch)
  const setLength = (id: string, value: number) => onChange(dwelling.id, { lengths: { ...(inputs.lengths ?? {}), [id]: Math.max(0, value) } })
  const setCircuitEnabled = (id: string, enabled: boolean) => {
    const next = new Set(inputs.disabledCircuits)
    if (enabled) next.delete(id)
    else next.add(id)
    setInput({ disabledCircuits: [...next] })
  }
  const setSectionOverride = (id: string, section: number | null) => {
    const next = { ...(inputs.sectionOverride ?? {}) }
    if (section == null) delete next[id]
    else next[id] = section
    onChange(dwelling.id, { sectionOverride: next })
  }
  const grade = housingGradeFor(dwelling.powerW)
  const c12Base = resolveC12Base(inputs.c12Base)
  const circuits = housingCircuitsFor(dwelling.powerW, { hasIrve, c4Mode, c4Pair, c12Base, disabledCircuits: inputs.disabledCircuits })
  const circuitIds = circuits.map(circuit => circuit.id)
  const { devices: differentialDevices, warnings: differentialWarnings } = normalizeDifferentials({
    differentials: inputs.differentials,
    differentialType: inputs.differentialType,
    circuitIds,
    minimum: evaluation.differentials,
  })
  const unassignedCircuits = circuitIds.filter(id => !differentialDevices.some(device => device.circuits.includes(id)))
  const setDifferentials = (devices: DifferentialDevice[]) => setInput({ differentials: devices, differentialType: devices[0]?.type ?? undefined })
  const devicesRef = useRef(differentialDevices)
  devicesRef.current = differentialDevices

  // Drag pointer-only de los chips sin asignar. El Select de cada fila sigue
  // siendo la ruta de teclado, así que el gesto no es la única forma de asignar.
  const startCircuitDrag = (event: ReactPointerEvent<HTMLSpanElement>, circuitId: string) => {
    if (event.button !== 0) return
    const el = event.currentTarget
    const startX = event.clientX
    const startY = event.clientY
    let preview: ReturnType<typeof bindDragPreview> | null = null
    let target: HTMLElement | null = null
    dragPreview.current = null
    dragTarget.current = null
    dragCleanup.current?.()
    dragCleanup.current = bindDrag(el, event.nativeEvent, {
      threshold: dragThreshold,
      cancelOnEscape: true,
      onStart: () => {
        preview = bindDragPreview(el, { x: startX, y: startY })
        dragPreview.current = preview
        return true
      },
      onMove: ({ x, y }) => {
        preview?.move(x, y)
        const found = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-differential-target]') ?? null
        const device = found?.dataset.differentialTarget
          ? devicesRef.current.find(entry => entry.id === found.dataset.differentialTarget)
          : null
        const valid = device != null && canAssignCircuit(device, circuitId)
        const next = valid ? found : null
        if (target !== next) {
          target?.removeAttribute('data-over')
          target = next
          dragTarget.current = next
          target?.setAttribute('data-over', '')
          setDragOverDevice(valid ? device?.id ?? null : null)
        }
        preview?.el.toggleAttribute('data-over', valid)
      },
      onEnd: (_up, canceled) => {
        if (!canceled && target?.dataset.differentialTarget) {
          setDifferentials(assignCircuit(devicesRef.current, target.dataset.differentialTarget, circuitId))
        }
        target?.removeAttribute('data-over')
        preview?.remove()
        dragPreview.current = null
        dragTarget.current = null
        setDragOverDevice(null)
        dragCleanup.current = null
      },
    })
  }
  const rooms = inputs.rooms ?? []
  const roomsArea = rooms.reduce((sum, room) => sum + Math.max(0, room.area || 0), 0)
  const dwellingArea = dwelling.housingAreaM2 ?? 0
  const overArea = dwellingArea > 0 && roomsArea > dwellingArea + 0.001
  const remainingArea = dwellingArea > 0 ? dwellingArea - roomsArea : null
  // El grado que la previsión declara, no el que implica el escalón de potencia: los
  // circuitos siguen al escalón, pero el aviso de la ITC-BT-25 §2.3.2 responde a lo que
  // la vivienda declara ser. Sin declaración se cae al grado del escalón.
  const declaredGrade = declaredGradeOf(dwelling.housingDeclaredGrade) ?? grade
  // La tabla de circuitos es la fuente de la previsión: declarar puntos en C8,
  // C9 o C10 implica que la vivienda prevé esa carga. Un proyecto guardado antes
  // de editar la fila conserva su bandera hasta que se toca el número de puntos.
  const foreseen = (circuitId: string, stored: boolean) => {
    const declared = inputs.pointsOverride?.[circuitId]
    return declared == null ? stored : declared > 0
  }
  const pointFlags = {
    hasHeating: foreseen('C8', inputs.hasHeating),
    hasCooling: foreseen('C9', inputs.hasCooling),
    hasDryer: foreseen('C10', inputs.hasDryer),
    hasIrve,
  }
  const points = totalPoints(rooms, pointFlags, grade)
  // Un declarado por debajo del mínimo de la tabla 2 no resta puntos: avisa, con
  // el mismo tratamiento que el aviso de sección del conductor (S3).
  const declaredWarnings = declaredPointsWarnings(rooms, pointFlags, grade)
  // El mismo aviso, agrupado por la estancia que lo provoca: la card de estancias
  // lo lista y marca el campo culpable sin reescribir una palabra del texto (S9).
  const roomWarnings = declaredPointsWarningsByRoom(rooms, pointFlags, grade)
  // Una sola regla nombra las estancias (S10): la tabla, los campos de puntos y los
  // avisos leen esta misma lista, así que dos estancias del mismo tipo no pueden
  // aparecer con el mismo nombre.
  const labels = roomLabels(rooms)
  // Los circuitos que las estancias alimentan pierden su input y muestran la suma;
  // el override guardado no se borra, queda debajo y vuelve si la última
  // declaración desaparece (S8, L8).
  const declaredByRooms = points.declaredCircuits
  // El mínimo de la tabla 2 es el punto de partida: el proyecto declara cuántos
  // puntos instala de verdad en cada circuito, y ese número decide los circuitos.
  const effectivePoints = applyPointOverrides(points, inputs.pointsOverride)
  // Un total por encima del tope de la tabla 1 obliga a desdoblar el circuito:
  // el aviso vive en la fila que lo provoca, con el límite y su referencia.
  const limitWarnings = pointLimitWarnings(effectivePoints.totals)
  // El aviso de la ITC-BT-25 §2.3.2 se arma una sola vez por render: la superficie, las
  // previsiones y los puntos que obligan a más de un circuito C1–C5 son la misma regla.
  const gradeWarning = electrificationGradeWarning({
    declaredGrade,
    areaM2: dwellingArea,
    pointsByCircuit: effectivePoints.rawTotals,
    hasHeating: pointFlags.hasHeating,
    hasCooling: pointFlags.hasCooling,
    hasDryer: pointFlags.hasDryer,
  })
  const pointOverflow = gradeWarning?.reasons.filter(reason => reason.id.startsWith('points:')) ?? []
  // El toast del exceso de puntos sale cuando el exceso aparece (S8), no en cada tecla ni
  // al montar: la ref guarda el estado del render anterior, así tipear «31» pasa por «3»
  // sin apilar avisos y abrir una vivienda que ya lo declara no avisa.
  const pointOverflowSeen = useRef(false)
  useEffect(() => {
    const overflowing = pointOverflow.length > 0
    if (overflowing && !pointOverflowSeen.current && gradeWarning != null) {
      const conditions = pointOverflow.map(reason => `${reason.condition}.`).join(' ')
      toast.warning(gradeWarning.title, { description: `${conditions} El grado declarado es básico.`, duration: 9000 })
    }
    pointOverflowSeen.current = overflowing
  }, [pointOverflow.length])
  // Los totales se indexan por id de circuito: el id de la fila es texto.
  const pointsFor = (id: string) => effectivePoints.totals[id as keyof typeof effectivePoints.totals] ?? 0
  // Dividir C4 reparte los mismos puntos entre las ramas: no se duplica la
  // previsión ni se pierde el override declarado en la fila original.
  const c4Points = c4BranchPoints(pointsFor('C4'), c4Mode, c4Pair)
  const minimumFor = (id: string) => points.totals[id as keyof typeof points.totals] ?? 0
  const isOverridden = (id: string) => effectivePoints.overridden.includes(id)
  // El desglose que se lee al enfocar el campo sigue el mismo reparto C2 → C7
  // que los puntos de la fila, para que el texto y el número no discrepen.
  const pointBreakdownFor = (id: string) => {
    const row = points.breakdown?.[id as keyof typeof points.breakdown] ?? { minimum: 0, declared: 0, total: 0 }
    const raw = effectivePoints.rawTotals[id as keyof typeof effectivePoints.rawTotals] ?? 0
    const source = isOverridden(id)
      ? { minimum: row.minimum, declared: Math.max(0, raw - row.minimum), total: raw }
      : row
    const rawTotals = effectivePoints.rawTotals as Record<string, number>
    const caps = MAX_POINTS as Record<string, number | null>
    const pairs: Record<string, string> = { C1: 'C6', C2: 'C7' }
    const baseId = id === 'C6' ? 'C1' : id === 'C7' ? 'C2' : id
    if (pairs[id] == null && id !== 'C1' && id !== 'C2') return source
    const excess = Math.max(0, (rawTotals[baseId] ?? 0) - Number(caps[baseId] ?? 0))
    if (excess <= 0) return source
    if (id === baseId) return { ...source, declared: Math.max(0, source.declared - excess), total: Math.max(0, source.total - excess) }
    return { ...source, declared: source.declared + excess, total: source.total + excess }
  }
  // La card y el informe entran por el mismo módulo: una sola forma de
  // explicar el DGMP y los puntos, que no puede quedar desincronizada.
  const { interior: interiorExplanation, points: pointsExplanation } = explainDwelling(dwelling, {
    hasIrve,
    powerUnit,
    conductorType: interiorConductor,
  })
  const setPointOverride = (circuit: string, value: number | null) => {
    const next = { ...(inputs.pointsOverride ?? {}) }
    if (value == null) delete next[circuit]
    else next[circuit] = value
    onChange(dwelling.id, { pointsOverride: next })
  }
  // La potencia de los circuitos que la tabla 1 deja sin valor es del proyecto:
  // borrar el campo devuelve la celda al «—» y nunca toca los circuitos de la tabla.
  const setCircuitPowerOverride = (circuit: string, raw: string) => {
    const next = { ...(inputs.circuitPowerOverride ?? {}) }
    const value = manualPower(raw, powerUnit)
    if (value == null) delete next[circuit]
    else next[circuit] = value
    onChange(dwelling.id, { circuitPowerOverride: next })
  }
  const setRooms = (next: InteriorRoomRow[]) => onChange(dwelling.id, { rooms: next })
  const addRoom = () => setRooms([...rooms, { id: `room-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, type: 'dormitorio', area: 0, length: 0 }])
  const patchRoom = (id: string, values: Partial<{ type: string; area: number; length: number; nombre: string }>) => setRooms(rooms.map(room => {
    if (room.id !== id) return room
    const next: InteriorRoomRow = { ...room, ...values }
    // Un nombre en blanco no se guarda: la estancia vuelve a ser una sin nombre y su
    // grupo se numera como antes (S10). Se guarda tal cual se escribe para no romper
    // los espacios al tipear; el recorte ocurre al leerlo, en `roomName`.
    if ('nombre' in values && (next.nombre ?? '').trim() === '') delete next.nombre
    return next
  }))
  // Lo declarado se guarda por estancia y por circuito; vaciar el campo devuelve
  // la estancia a su mínimo en vez de declarar cero.
  const patchRoomPoints = (id: string, circuit: DeclaredCircuit, raw: string) => setRooms(rooms.map(room => {
    if (room.id !== id) return room
    const next: InteriorRoomRow = { ...room }
    if (raw.trim() === '') delete next[circuit]
    else next[circuit] = pointCount(raw)
    return next
  }))
  const currentIndex = dwellings.findIndex(entry => entry.id === dwelling.id)
  const navigate = (delta: number) => {
    const next = dwellings[currentIndex + delta]
    if (next) onSelect(next.id)
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="rounded-card border border-line bg-paper p-5 shadow-card">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="flex items-center gap-2 font-bold"><span aria-hidden="true" className="size-2 rounded-full bg-tab-di" />Instalaciones interiores</h3>
            <p className="mt-1 text-xs text-ink-muted">Cuadro de mando y protección de la vivienda: IGA, ICP y diferenciales según la ITC-BT-25.</p>
          </div>
          {/* Una sola fila: la navegación entre viviendas y las dos vistas comparten
              línea. El rótulo «Vivienda» queda sólo para lectores de pantalla —la
              opción del selector ya dice «Vivienda N»— porque apilado encima del
              grupo empujaba los botones de vista a una tercera fila. */}
          <div className="flex min-w-0 flex-wrap items-center gap-3 sm:flex-nowrap">
            <Label htmlFor="interior-dwelling" className="sr-only">Vivienda</Label>
            <div className="flex w-full min-w-0 items-center gap-1 sm:w-auto">
              <Button type="button" variant="outline" size="icon" className="size-9 shrink-0" aria-label="Vivienda anterior" disabled={currentIndex <= 0} onClick={() => navigate(-1)}><ChevronLeft aria-hidden="true" /></Button>
              <Select value={dwelling.id} onValueChange={next => { if (next != null) onSelect(String(next)) }}>
                <SelectTrigger id="interior-dwelling" className="h-9 w-full min-w-0 text-sm tabular-nums sm:w-[10rem]"><SelectValue>{(selected: string | null) => dwellings.find(entry => entry.id === selected)?.label ?? dwelling.label}</SelectValue></SelectTrigger>
                <SelectContent alignItemWithTrigger={false} className="w-max max-w-[22rem]"><SelectGroup>{dwellings.map(entry => <SelectItem key={entry.id} value={entry.id}>{entry.label}</SelectItem>)}</SelectGroup></SelectContent>
              </Select>
              <Button type="button" variant="outline" size="icon" className="size-9 shrink-0" aria-label="Vivienda siguiente" disabled={currentIndex >= dwellings.length - 1} onClick={() => navigate(1)}><ChevronRight aria-hidden="true" /></Button>
            </div>
            <div className="flex items-center gap-2">
              {onViewElec3 && <Button type="button" variant="outline" className="h-9 shrink-0 gap-2 px-3 text-sm font-semibold" aria-label={`Ver ELEC-3 de ${dwelling.label}`} onClick={() => onViewElec3(dwelling.id)}><FileText data-icon="inline-start" aria-hidden="true" /> Ver ELEC-3</Button>}
              <Button type="button" variant="outline" className="h-9 shrink-0 gap-2 px-3 text-sm font-semibold" aria-label="Ver el esquema ELEC-2 de la vivienda" onClick={() => onViewElec2?.(dwelling.id)} disabled={!onViewElec2}><DraftingCompass data-icon="inline-start" aria-hidden="true" /> Ver ELEC-2</Button>
            </div>
          </div>
        </div>

        <PanelSection title="Contratación y medida">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="flex min-w-0 flex-col gap-1.5">
              <Label htmlFor="interior-contracted" className="text-xs font-semibold text-ink-muted">Potencia contratada ({powerUnit})</Label>
              <Input id="interior-contracted" type="number" min="0" step={powerUnit === 'kW' ? '0.01' : '1'} value={powerFieldValue(inputs.contractedPowerW, powerUnit) || ''} onChange={event => setInput({ contractedPowerW: Math.max(0, storePower(Number(event.target.value), powerUnit)) })} className="w-32" />
              {explanationMode === 'didactic' && <span className="text-[11px] leading-4 text-ink-faint">La potencia contratada puede ser diferente a la prevista.</span>}
            </div>
            <div className="flex flex-col gap-1 rounded-control bg-surface-muted p-3 text-xs"><span className="font-semibold text-ink-muted">ICP · calibre de la potencia contratada</span>{evaluation.icpCurrentA == null
              ? <span>Sin potencia contratada</span>
              : evaluation.icpRatingA == null
                ? <span className="flex flex-wrap items-center gap-1 font-semibold tabular-nums text-danger"><TriangleAlert className="size-3.5 shrink-0" aria-hidden="true" />{fmtDec(evaluation.icpCurrentA)} A · fuera de la serie normalizada</span>
                : <span className="tabular-nums">{fmtDec(evaluation.icpRatingA)} A <span className="text-ink-faint">· calculado {fmtDec(evaluation.icpCurrentA)} A</span></span>}</div>
            <div className="flex flex-col gap-1 rounded-control bg-surface-muted p-3 text-xs"><span className="font-semibold text-ink-muted">Escalón de potencia</span><span>{stepLabel(dwelling.powerW, powerUnit)}</span></div>
          </div>
        </PanelSection>

        <PanelSection title="Protección general">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="flex flex-col gap-1 rounded-control bg-surface-muted p-3 text-xs"><span className="flex items-center justify-between gap-2 font-semibold text-ink-muted">IGA<TableButton ariaLabel="Ver tabla A · escalones de potencia" onOpen={onOpenTables} /></span><ProtectionSelect id={`interior-iga-${dwelling.id}`} ariaLabel={`IGA · ${dwelling.label}`} recommended={dwelling.recommendedProtection ?? null} value={dwelling.protectionA ?? 0} onChange={value => onChangeIga(dwelling.id, value)} /></div>
            <div className="flex flex-col gap-1 rounded-control bg-surface-muted p-3 text-xs"><span className="font-semibold text-ink-muted">Potencia máxima admisible</span><span className="tabular-nums">{evaluation.maxPowerW == null ? '—' : formatPower(evaluation.maxPowerW, powerUnit)}</span></div>
            <div className="flex flex-col gap-1 rounded-control bg-surface-muted p-3 text-xs"><span className="font-semibold text-ink-muted">Diferenciales exigidos</span><span className="tabular-nums">mínimo {evaluation.differentials} · instalados {differentialDevices.length} · {evaluation.sensitivityMa} mA</span></div>
          </div>
        </PanelSection>

        <PanelSection title="Protección contra sobretensiones">
          <div className="flex flex-wrap items-end gap-4">
            <div className="flex items-center gap-2 pb-1">
              <Checkbox id="interior-surge" checked={inputs.hasSurge} onCheckedChange={checked => setInput({ hasSurge: checked === true, surgeType: checked === true ? inputs.surgeType : undefined })} />
              <Label htmlFor="interior-surge" className="text-sm font-normal">Protección contra sobretensiones</Label>
            </div>
            {inputs.hasSurge && (
              <div className="flex min-w-0 flex-col gap-1.5">
                <Label htmlFor="interior-surge-type" className="text-xs font-semibold text-ink-muted">Tipo de protector</Label>
                <Select
                  value={inputs.surgeType ?? ''}
                  onValueChange={value => setInput({ surgeType: value == null || value === '' ? undefined : value as SurgeType })}
                >
                  <SelectTrigger id="interior-surge-type" className="h-9 w-full min-w-0 text-sm">
                    <SelectValue>{(selected: string | null) => SURGE_TYPE_ITEMS.find(item => item.value === (selected ?? ''))?.label ?? 'Sin declarar'}</SelectValue>
                  </SelectTrigger>
                  <SelectContent alignItemWithTrigger={false}>
                    {SURGE_TYPE_ITEMS.map(item => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>
        </PanelSection>

        <PanelSection title="Canalización y conductores">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="flex min-w-0 flex-col gap-1.5">
              <Label htmlFor="interior-installation-type" className="text-xs font-semibold text-ink-muted">Tipo de instalación</Label>
              <Select
                value={inputs.installationType ?? ''}
                onValueChange={value => {
                  const next = value == null || value === '' ? undefined : value as InstallationType
                  setInput({ installationType: next, buriedDepthM: next === 'enterrado' ? inputs.buriedDepthM : undefined })
                }}
              >
                <SelectTrigger id="interior-installation-type" className="h-9 w-full min-w-0 text-sm"><SelectValue>{(selected: string | null) => INSTALLATION_TYPE_ITEMS.find(item => item.value === (selected ?? ''))?.label ?? 'Sin declarar'}</SelectValue></SelectTrigger>
                <SelectContent alignItemWithTrigger={false}>
                  {INSTALLATION_TYPE_ITEMS.map(item => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            {inputs.installationType === 'enterrado' && (
              <div className="flex min-w-0 flex-col gap-1.5">
                <Label htmlFor="interior-buried-depth" className="text-xs font-semibold text-ink-muted">Profundidad de enterramiento (m)</Label>
                <Input
                  id="interior-buried-depth"
                  type="number"
                  min="0"
                  step="0.05"
                  value={inputs.buriedDepthM ?? ''}
                  onChange={event => {
                    const raw = event.target.value
                    const value = Number(raw)
                    setInput({ buriedDepthM: raw === '' || !Number.isFinite(value) ? undefined : Math.max(0, value) })
                  }}
                  className="w-32"
                />
              </div>
            )}
            <div className="flex min-w-0 flex-col gap-1.5">
              <Label htmlFor="interior-insulation" className="text-xs font-semibold text-ink-muted">Aislamiento de la instalación (kΩ)</Label>
              <Input
                id="interior-insulation"
                type="number"
                min="0"
                step="0.01"
                value={inputs.insulationKohm ?? ''}
                onChange={event => {
                  const raw = event.target.value
                  const value = Number(raw)
                  setInput({ insulationKohm: raw === '' || !Number.isFinite(value) ? undefined : Math.max(0, value) })
                }}
                className="w-32"
              />
              {explanationMode === 'didactic' && <span className="text-[11px] leading-4 text-ink-faint">Un solo valor para la vivienda; se imprime en la hoja 1 del ELEC-3.</span>}
            </div>
          </div>
          <div className="mt-4">
            <InteriorConductorField value={interiorConductor} onChange={onInteriorConductorChange} onOpenConductorTable={onOpenConductorTable} />
          </div>
        </PanelSection>

        <div className="mt-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-xs font-semibold text-ink-muted">Circuitos de la vivienda · {grade === 'elevated' ? 'electrificación elevada' : 'electrificación básica'}</h4>
            <Button type="button" variant="outline" size="sm" className="h-auto gap-2 px-3 py-1.5" aria-haspopup="dialog" aria-controls="housing-circuits-dialog" onClick={() => setShowCircuitTable(true)}><Table2 data-icon="inline-start" /> Tabla</Button>
          </div>
          <div className="mt-2 overflow-x-auto">
            <Table aria-label={`Circuitos de la vivienda · ${grade === 'elevated' ? 'electrificación elevada' : 'electrificación básica'}`} className="w-full text-left text-xs">
              <TableHeader>
                <TableRow className="border-b border-line uppercase tracking-wide text-ink-faint">
                  {grade === 'elevated' && <TableHead scope="col" className="py-2 pr-2"><span className="sr-only">Uso</span></TableHead>}
                  <TableHead scope="col" className="py-2 pr-2">Circuito</TableHead>
                  <TableHead scope="col" className="py-2 pr-2">Nombre</TableHead>
                  <TableHead scope="col" className="py-2 pr-2">
                    <span className="inline-flex items-center gap-1">
                      Longitud
                      <InfoHint label="Cómo se mide la longitud del circuito">
                        Desde el origen de la instalación interior (el cuadro) hasta el punto de utilización más alejado de ese circuito, siguiendo el recorrido del cable. No es la suma de las ramas. La caída se calcula con la intensidad nominal del interruptor automático y el límite es del 3 % (6,9 V a 230 V), según la ITC-BT-25 §3.
                      </InfoHint>
                    </span>
                  </TableHead>
                  <TableHead scope="col" className="py-2 pr-2">PIA</TableHead>
                  <TableHead scope="col" className="py-2 pr-2">Sección</TableHead>
                  <TableHead scope="col" className="py-2 pr-2">Tubo</TableHead>
                  <TableHead scope="col" className="py-2 pr-2">Puntos</TableHead>
                  <TableHead scope="col" className="py-2 pr-2">Máx. puntos</TableHead>
                  <TableHead scope="col" className="py-2 pr-2">P/toma ({powerUnit})</TableHead>
                  <TableHead scope="col" className="py-2 pr-2">Fs</TableHead>
                  <TableHead scope="col" className="py-2 pr-2">Fu</TableHead>
                  <TableHead scope="col" className="py-2 pr-2">Potencia prevista ({powerUnit})</TableHead>
                  <TableHead scope="col" className="py-2 pr-2">Ib (A)</TableHead>
                  <TableHead scope="col" className="py-2 pr-2">Carga simultánea (%)</TableHead>
                  <TableHead scope="col" className="py-2">Caída</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {circuits.map(circuit => {
                  const lengthM = housingCircuitLength(inputs.lengths, circuit)
                  const suggestion = suggestedLengthFor(rooms, circuit.id, grade, c12Base ?? undefined)
                  const sizing = housingCircuitSizing(circuit, lengthM, inputs.sectionOverride?.[circuit.id] ?? null)
                  const sectionWarning = sectionOverrideWarning(sizing)
                  // La potencia escrita por el proyecto entra en la unidad elegida y
                  // se guarda en vatios: el motor nunca ve kilovatios.
                  const manualW = circuitPowerW(circuit.id, inputs.circuitPowerOverride)
                  // C6 y C7 no son filas de la tabla 1: heredan las características de
                  // su circuito base, y `circuitPowerW` los busca por id y no los conoce.
                  // Su potencia por toma es la de su propia fila; sin eso la previsión
                  // quedaba vacía aunque los puntos llegaran de las estancias (L5c).
                  const powerPerPointW = manualW ?? circuit.powerPerPointW
                  const forecastW = housingCircuitForecastW({ powerPerPointW, points: pointsFor(circuit.id), fs: circuit.fs, fu: circuit.fu })
                  const ibA = housingCircuitIb(forecastW)
                  // El desglose de S4 sale del mismo módulo que el mínimo: la celda no
                  // vuelve a contar estancias. El aviso de S3 queda en la fila del circuito.
                  const pointBreakdown = pointBreakdownFor(circuit.id)
                  const circuitPointWarnings = declaredWarnings.filter(warning => warning.circuit === circuit.id)
                  const circuitLimitWarnings = limitWarnings.filter(warning => warning.circuit === circuit.id)
                  return (
                    <TableRow key={circuit.id} className={`border-b border-line-soft ${CIRCUIT_ROW_TINT[circuit.id] ?? ''}`}>
                      {grade === 'elevated' && (
                        <TableCell className="py-2 pr-2">
                          <Checkbox
                            aria-label={`Usar circuito ${circuit.id} · ${circuit.name}`}
                            checked={!inputs.disabledCircuits.includes(circuit.id)}
                            onCheckedChange={checked => setCircuitEnabled(circuit.id, checked === true)}
                          />
                        </TableCell>
                      )}
                      <TableCell className="py-2 pr-2 font-semibold">{circuit.id}</TableCell>
                      <TableCell className="py-2 pr-2">
                        {circuit.name}
                        {/* C12 es el único circuito que declara qué amplía: el selector
                            vive en su fila, así que sólo existe con electrificación
                            elevada y no añade una columna a la tabla (S5). */}
                        {circuit.id === 'C12' && (
                          <Select value={c12Base ?? ''} onValueChange={value => setInput({ c12Base: value == null || value === '' ? undefined : value as C12Base })}>
                            <SelectTrigger aria-label={`Circuito base · C12 · ${circuit.name}`} className="mt-1 h-7 w-full min-w-0 text-[11px] sm:w-48">
                              <SelectValue>{(selected: string | null) => C12_BASE_ITEMS.find(item => item.value === selected)?.label ?? 'Sin declarar'}</SelectValue>
                            </SelectTrigger>
                            <SelectContent alignItemWithTrigger={false}>
                              {C12_BASE_ITEMS.map(item => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
                            </SelectContent>
                          </Select>
                        )}
                        {circuit.note && <span className="block text-[11px] text-ink-faint">{circuit.note}</span>}
                      </TableCell>
                      <TableCell className="py-2 pr-2">
                        <div className="flex flex-col gap-0.5">
                          <Input aria-label={`Longitud · ${circuit.id}`} type="number" min="0" step="0.1" value={lengthM || ''} onChange={event => setLength(circuit.id, Number(event.target.value))} className="w-20" />
                          {suggestion != null && suggestion.length !== lengthM && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              aria-label={`Longitud sugerida desde estancias · ${circuit.id} · ${fmtDec(suggestion.length)} m · ${labels[suggestion.roomIndex]}`}
                              onClick={() => setLength(circuit.id, suggestion.length)}
                              className="h-auto gap-1 px-1 py-0.5 text-[10px] font-normal whitespace-nowrap text-ink-faint"
                            >
                              Usar {fmtDec(suggestion.length)} m · {labels[suggestion.roomIndex]}
                            </Button>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="py-2 pr-2 tabular-nums">{circuit.breakerA == null ? '—' : `${circuit.breakerA} A`}</TableCell>
                      <TableCell className="py-2 pr-2 tabular-nums align-top">
                        <CircuitSectionSelect
                          circuitId={circuit.id}
                          recommended={sizing.recommendedSection}
                          selected={sizing.overrideSection}
                          invalid={!sizing.compliant}
                          tint={CIRCUIT_ROW_TINT[circuit.id]}
                          onChange={section => setSectionOverride(circuit.id, section)}
                        />
                        {sectionWarning && (
                          <p role="alert" className="mt-1 flex items-start gap-1 text-[11px] leading-4 text-danger">
                            <TriangleAlert className="mt-0.5 size-3 shrink-0" aria-hidden="true" />
                            {sectionWarning}
                          </p>
                        )}
                      </TableCell>
                      <TableCell className="py-2 pr-2 tabular-nums">{circuit.tube == null ? '—' : `${circuit.tube} mm`}</TableCell>
                      <TableCell className="py-2 pr-2">
                        {circuit.baseId === 'C4' ? (
                          <span className="tabular-nums">{c4Points[circuit.id] ?? 0}</span>
                        ) : POINT_CIRCUITS.includes(circuit.id as (typeof POINT_CIRCUITS)[number]) ? (
                          <div className="group flex flex-col gap-0.5">
                            <div className="flex items-center gap-1">
                              {declaredByRooms.includes(circuit.id) ? (
                                <span className="w-16 tabular-nums">
                                  <span className="sr-only">{`Puntos declarados por las estancias · ${circuit.id} · ${circuit.name}: `}</span>
                                  {pointsFor(circuit.id)}
                                </span>
                              ) : (
                                <>
                                  <Input aria-label={`Puntos · ${circuit.id} · ${circuit.name}`} type="number" min="0" step="1" value={pointsFor(circuit.id)} onChange={event => setPointOverride(circuit.id, pointCount(event.target.value))} className="w-16" />
                                  {isOverridden(circuit.id) && (
                                    <Button type="button" variant="ghost" size="sm" className="h-auto gap-1 px-1 py-0.5 text-[10px] font-normal text-ink-faint" aria-label={`Volver al mínimo calculado · ${circuit.id}`} onClick={() => setPointOverride(circuit.id, null)}>mín. {minimumFor(circuit.id)}</Button>
                                  )}
                                </>
                              )}
                            </div>
                            {/* El desglose se lee al pasar el mouse y también con el teclado:
                                `sr-only` lo deja en el árbol de accesibilidad y las variantes
                                de grupo lo muestran al enfocar el campo de la celda. */}
                            <span className="sr-only text-[10px] leading-4 tabular-nums text-ink-faint group-hover:not-sr-only group-focus-within:not-sr-only">
                              {`${fmt(pointBreakdown.minimum)} mín. tabla 2 + ${fmt(pointBreakdown.declared)} declarados`}
                            </span>
                            {circuitPointWarnings.map(warning => (
                              <p key={warning.message} role="alert" className="mt-1 flex items-center gap-1 text-[11px] leading-4 text-danger">
                                <TriangleAlert className="mt-0.5 size-3 shrink-0" aria-hidden="true" />
                                {warning.message}
                              </p>
                            ))}
                            {circuitLimitWarnings.map(warning => (
                              <p key={warning.message} role="alert" className="mt-1 flex items-center gap-1 text-[11px] leading-4 text-danger">
                                <TriangleAlert className="mt-0.5 size-3 shrink-0" aria-hidden="true" />
                                {warning.message}
                              </p>
                            ))}
                          </div>
                        ) : '—'}
                      </TableCell>
                      <TableCell className="py-2 pr-2 tabular-nums">{circuit.maxPoints == null ? '—' : circuit.maxPoints}</TableCell>
                      <TableCell className="py-2 pr-2 tabular-nums">
                        {circuit.powerPerPointW != null
                          ? formatPowerValue(circuit.powerPerPointW, powerUnit)
                          : (
                            <Input
                              aria-label={`Potencia manual · ${circuit.id} · ${circuit.name}`}
                              type="number" min="0" step={powerUnit === 'kW' ? '0.01' : '1'}
                              value={manualW == null ? '' : powerFieldValue(manualW, powerUnit)}
                              onChange={event => setCircuitPowerOverride(circuit.id, event.target.value)}
                              className="w-24"
                            />
                          )}
                      </TableCell>
                      <TableCell className="py-2 pr-2 tabular-nums" title={circuit.fs == null ? 'No publicado en la tabla 1 · se aplica 1' : undefined}>{housingCircuitFactor(circuit.fs)}</TableCell>
                      <TableCell className="py-2 pr-2 tabular-nums" title={circuit.fu == null ? 'No publicado en la tabla 1 · se aplica 1' : undefined}>{housingCircuitFactor(circuit.fu)}</TableCell>
                      <TableCell className="py-2 pr-2 tabular-nums">{forecastW == null ? '—' : formatPowerValue(forecastW, powerUnit)}</TableCell>
                      <TableCell className="py-2 pr-2 tabular-nums">{ibA == null ? '—' : `${fmt2(ibA)} A`}</TableCell>
                      <TableCell className="py-2 pr-2 tabular-nums">{fmtDec(housingCircuitSimultaneityPercent({ fs: circuit.fs, fu: circuit.fu }))} %</TableCell>
                      <TableCell className="py-2 tabular-nums">
                        {sizing.dropPercent == null
                          ? <span className="text-ink-faint">—</span>
                          : <span className={sizing.over ? 'inline-flex items-center gap-1 font-semibold text-danger' : ''} title={sizing.over ? `Supera la caída máxima permitida de ${HOUSING_CIRCUIT_MAX_DROP} %` : `Caída máxima permitida: ${HOUSING_CIRCUIT_MAX_DROP} %`}>
                            {sizing.over && <TriangleAlert className="size-3.5 shrink-0" aria-hidden="true" />}
                            {fmt2(sizing.dropPercent)} %
                            {sizing.over && <span className="sr-only">. Supera la caída máxima permitida de {HOUSING_CIRCUIT_MAX_DROP} %</span>}
                          </span>}
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
          <div className="mt-2 rounded-control border border-line bg-paper p-3">
            <FieldSet>
              <FieldLegend className="text-xs font-semibold text-ink-muted">C4 · configuración</FieldLegend>
              <RadioGroup value={String(c4Mode)} onValueChange={value => setInput({ c4Mode: Number(value) as 1 | 2 | 3 })} aria-describedby="c4-split-help" className="flex flex-wrap gap-3">
                {([1, 2, 3] as const).map(mode => (
                  <FieldLabel key={mode} htmlFor={`c4-mode-${mode}`} className="flex cursor-pointer items-center gap-2 text-xs">
                    <RadioGroupItem id={`c4-mode-${mode}`} value={String(mode)} />
                    {mode === 1 ? 'Circuito único' : `${mode} circuitos independientes`}
                  </FieldLabel>
                ))}
              </RadioGroup>
            </FieldSet>
            <p id="c4-split-help" className="mt-2 text-[11px] leading-4 text-ink-faint">ITC-BT-25 tabla 1, nota (8): circuitos independientes de 16 A por aparato. No cambia el grado de electrificación ni añade diferencial.</p>
            {c4Mode > 1 && (
              <div className="mt-2 flex flex-wrap items-center gap-3">
                {c4Mode === 2 && (
                  <Label className="flex items-center gap-2 text-xs">
                    Agrupar en C4.1
                    <Select value={c4Pair} onValueChange={value => { if (value != null) setInput({ c4Pair: String(value) }) }}>
                      <SelectTrigger id="c4-pair" className="w-56"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {C4_PAIRS.map(pair => <SelectItem key={pair.key} value={pair.key}>{pair.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </Label>
                )}
                <Label className="flex items-center gap-2 text-xs">
                  Puntos de C4
                  <Input aria-label="Puntos totales · C4" type="number" min="0" step="1" value={pointsFor('C4')} onChange={event => setPointOverride('C4', pointCount(event.target.value))} className="w-16" />
                </Label>
              </div>
            )}
          </div>
          <div className="mt-2 rounded-control border border-line bg-paper p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h5 className="text-xs font-semibold text-ink-muted">Diferenciales · protección y agrupación</h5>
              <span className="text-[11px] text-ink-faint">mínimo {evaluation.differentials} · instalados {differentialDevices.length}</span>
            </div>
            {unassignedCircuits.length > 0 && (
              <div className="mt-2 flex flex-wrap items-center gap-1">
                <span className="mr-1 text-[11px] text-ink-faint">Circuitos sin asignar · arrastrá a un diferencial:</span>
                {unassignedCircuits.map(id => (
                  <span
                    key={id}
                    aria-hidden="true"
                    title={`Arrastrar ${id} a un diferencial; también podés usar «Añadir circuito» en cada fila`}
                    onPointerDown={event => startCircuitDrag(event, id)}
                    className={`cursor-grab touch-none rounded-control border border-line px-1.5 py-0.5 text-[11px] font-semibold select-none active:cursor-grabbing ${CIRCUIT_ROW_TINT[id] ?? 'bg-brand-soft'}`}
                  >
                    {id}
                  </span>
                ))}
              </div>
            )}
            <div className="mt-2 overflow-x-auto">
              <Table aria-label="Diferenciales de la vivienda" className="w-full text-left text-xs">
                <TableHeader>
                  <TableRow className="border-b border-line uppercase tracking-wide text-ink-faint">
                    <TableHead scope="col" className="py-2 pr-2">Diferencial</TableHead>
                    <TableHead scope="col" className="py-2 pr-2">Tipo <TableButton ariaLabel="Ver tipos de diferenciales" onOpen={() => setShowDifferentialTypes(true)} /></TableHead>
                    <TableHead scope="col" className="py-2 pr-2">Corriente asignada</TableHead>
                    <TableHead scope="col" className="py-2 pr-2">Sensibilidad</TableHead>
                    <TableHead scope="col" className="py-2 pr-2">Selectivo</TableHead>
                    <TableHead scope="col" className="py-2 pr-2">RDC-DD</TableHead>
                    <TableHead scope="col" className="py-2 pr-2">Circuitos asignados</TableHead>
                    <TableHead scope="col" className="py-2"><span className="sr-only">Acciones</span></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {differentialDevices.map(device => (
                    <TableRow key={device.id} data-differential-target={device.id} className={`border-b border-line-soft ${dragOverDevice === device.id ? 'bg-brand-soft' : ''}`}>
                      <TableCell className="py-2 pr-2 font-semibold">{device.id}</TableCell>
                      <TableCell className="py-2 pr-2">
                        <Select value={device.type ?? ''} onValueChange={value => setDifferentials(differentialDevices.map(entry => entry.id === device.id ? { ...entry, type: value == null || value === '' ? null : value as DifferentialType } : entry))}>
                          <SelectTrigger aria-label={`Tipo · ${device.id}`} className="h-8 w-36"><SelectValue>{(selected: string | null) => DIFFERENTIAL_TYPE_ITEMS.find(item => item.value === (selected ?? ''))?.label ?? 'Sin declarar'}</SelectValue></SelectTrigger>
                          <SelectContent alignItemWithTrigger={false}>
                            {DIFFERENTIAL_TYPE_ITEMS.map(item => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell className="py-2 pr-2">
                        <Select value={device.inA == null ? '' : String(device.inA)} onValueChange={value => setDifferentials(differentialDevices.map(entry => entry.id === device.id ? { ...entry, inA: value == null || value === '' ? null : Number(value) } : entry))}>
                          <SelectTrigger aria-label={`Corriente asignada · ${device.id}`} className="h-8 w-28"><SelectValue>{device.inA == null ? 'Sin declarar' : `${device.inA} A`}</SelectValue></SelectTrigger>
                          <SelectContent alignItemWithTrigger={false}>
                            {DIFFERENTIAL_RATED_CURRENTS_A.map(value => <SelectItem key={value} value={String(value)}>{value} A</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell className="py-2 pr-2">
                        <Select value={String(device.sensitivityMa)} disabled={!device.selective} onValueChange={value => setDifferentials(differentialDevices.map(entry => entry.id === device.id ? { ...entry, sensitivityMa: Number(value) } : entry))}>
                          <SelectTrigger aria-label={`Sensibilidad · ${device.id}`} className="h-8 w-24"><SelectValue /></SelectTrigger>
                          <SelectContent alignItemWithTrigger={false}>
                            <SelectItem value={String(DIFFERENTIAL_SENSITIVITY_MA)}>{DIFFERENTIAL_SENSITIVITY_MA} mA</SelectItem>
                            <SelectItem value={String(UPSTREAM_SENSITIVITY_MA)}>{UPSTREAM_SENSITIVITY_MA} mA · cabecera selectiva</SelectItem>
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell className="py-2 pr-2">
                        <Checkbox aria-label={`Selectivo · ${device.id}`} checked={device.selective} onCheckedChange={checked => setDifferentials(differentialDevices.map(entry => entry.id === device.id ? { ...entry, selective: checked === true, sensitivityMa: checked === true ? entry.sensitivityMa : 30 } : entry))} />
                      </TableCell>
                      <TableCell className="py-2 pr-2">
                        {device.type === 'A' && circuitIds.includes('C13')
                          ? <Checkbox aria-label={`RDC-DD · ${device.id}`} checked={device.rdcDd} onCheckedChange={checked => setDifferentials(differentialDevices.map(entry => entry.id === device.id ? { ...entry, rdcDd: checked === true } : entry))} />
                          : <span className="text-ink-faint">—</span>}
                      </TableCell>
                      <TableCell className="py-2 pr-2">
                        {device.sensitivityMa > DIFFERENTIAL_SENSITIVITY_MA ? (
                          <span className="text-[11px] text-ink-faint">Cabecera selectiva · sin circuitos</span>
                        ) : (
                        <div className="flex flex-wrap items-center gap-1">
                          {device.circuits.map(id => (
                            <span
                              key={id}
                              title={`Arrastrar ${id} a otro diferencial`}
                              onPointerDown={event => startCircuitDrag(event, id)}
                              className={`inline-flex cursor-grab touch-none items-center gap-1 rounded-control px-1.5 py-0.5 font-semibold select-none active:cursor-grabbing ${CIRCUIT_ROW_TINT[id] ?? 'bg-brand-soft'}`}
                            >
                              {id}
                              <button type="button" aria-label={`Quitar ${id} de ${device.id}`} className="cursor-pointer leading-none" onPointerDown={event => event.stopPropagation()} onClick={() => setDifferentials(removeCircuit(differentialDevices, id))}>×</button>
                            </span>
                          ))}
                          <Select value="" onValueChange={value => { if (value != null && value !== '') setDifferentials(assignCircuit(differentialDevices, device.id, value)) }}>
                            <SelectTrigger aria-label={`Añadir circuito a ${device.id}`} className="h-7 w-32"><SelectValue>Añadir circuito</SelectValue></SelectTrigger>
                            <SelectContent alignItemWithTrigger={false}>
                              {unassignedCircuits.map(id => <SelectItem key={id} value={id}>{id}</SelectItem>)}
                            </SelectContent>
                          </Select>
                        </div>
                        )}
                      </TableCell>
                      <TableCell className="py-2">
                        <Button type="button" variant="ghost" size="icon-sm" aria-label={`Eliminar ${device.id}`} onClick={() => setDifferentials(removeDifferential(differentialDevices, device.id))}><Trash2 /></Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setDifferentials(addDifferential(differentialDevices))}><Plus data-icon="inline-start" /> Añadir diferencial</Button>
              <div className="flex flex-col gap-1">
                {differentialWarnings.map(warning => <p key={warning} className="flex items-start gap-1 text-[11px] leading-4 text-ink-faint"><TriangleAlert className="mt-0.5 size-3 shrink-0" aria-hidden="true" />{warning}</p>)}
              </div>
            </div>
          </div>
          {POINT_CIRCUITS.some(circuit => (effectivePoints.requiredCircuits[circuit] ?? 1) > 1) && (
            <p className="mt-2 text-[11px] leading-4 text-ink-faint">Con los puntos declarados: {POINT_CIRCUITS.filter(circuit => (effectivePoints.requiredCircuits[circuit] ?? 1) > 1).map(circuit => `${circuit} necesita ${effectivePoints.requiredCircuits[circuit]} circuitos`).join(' · ')}.</p>
          )}
          <p className="mt-2 text-[11px] leading-4 text-ink-faint">La columna Puntos arranca en el mínimo que sale de las estancias (tabla 2) y se puede reemplazar por los puntos que vas a instalar; el máximo de la tabla 1 no se edita. Mientras una estancia declare puntos de un circuito, esa celda deja de ser editable y muestra la suma de las estancias: el número que habías escrito se conserva y vuelve si desaparece la última declaración.</p>
          <p className="mt-2 text-[11px] leading-4 text-ink-faint">Solo los circuitos que la tabla 1 deja sin potencia por toma admiten un valor manual; el máximo permisible de cada uno figura en la nota de cada circuito. Ese valor no cambia la protección ni la sección del circuito.</p>
          {showSourceNotes && <SourceNote label="ITC-BT-25 §3 · tabla 1">ITC-BT-25 §3, tabla 1: características mínimas de los circuitos del grado de electrificación. El número de circuitos instalados se ajusta arriba; esta tabla describe el grado, no lo cambia. La sección de cada circuito se toma de la tabla y además la caída de tensión no puede superar el 3 %, calculada con la intensidad nominal del interruptor automático del circuito y la distancia al punto de utilización más alejado. <BoeLink href={BOE_REBT} label="RD 842/2002 · BOE-A-2002-18099" /></SourceNote>}
          {showSourceNotes && c4Mode > 1 && <SourceNote label="ITC-BT-25 tabla 1 · nota (8)">Nota (8): «Los fusibles o interruptores automáticos no son necesarios si se dispone de circuitos independientes para cada aparato, con interruptor automático de 16 A en cada circuito». La Guía BT-25 recomienda dos o tres circuitos independientes sin pasar a electrificación elevada ni añadir diferencial; no fija qué dos aparatos comparten circuito, por eso se eligen arriba. <BoeLink href={BOE_REBT} label="RD 842/2002 · BOE-A-2002-18099" /></SourceNote>}
        </div>

        <div className="mt-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-xs font-semibold text-ink-muted">Estancias y puntos de utilización · ITC-BT-25 §4</h4>
            <Button type="button" variant="outline" size="sm" className="h-auto gap-2 px-3 py-1.5" onClick={addRoom}><Plus data-icon="inline-start" /> Añadir estancia</Button>
          </div>
          <p className="mt-1 text-[11px] leading-4 text-ink-faint">La tabla 2 fija los puntos mínimos por estancia según su superficie o longitud. Además, cada estancia declara sus puntos de luz (C1) y de tomas (C2), los de C3 y C4 si es cocina y los de C5 si es baño o cocina (bases auxiliares): lo declarado sustituye al mínimo sólo cuando es mayor. Con electrificación elevada la estancia declara además C6 (iluminación adicional) y C7 (tomas adicionales); en básica esos dos campos no se ofrecen. C8, C9 y C10 se cuentan solo si declarás sus puntos en la tabla de circuitos de arriba.</p>

          {dwellingArea > 0 && (
            <p className={`mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs ${overArea ? 'font-semibold text-danger' : 'text-ink-muted'}`}>
              {overArea && <TriangleAlert className="size-3.5 shrink-0" aria-hidden="true" />}
              <span>Superficie de la vivienda: <strong className="tabular-nums">{fmt(dwellingArea)} m²</strong></span>
              <span>Suma de estancias: <strong className="tabular-nums">{fmt(roomsArea)} m²</strong></span>
              <span>{remainingArea != null && remainingArea >= 0 ? `Disponible: ${fmt(remainingArea)} m²` : `Excedida en ${fmt(Math.abs(remainingArea ?? 0))} m²`}</span>
              {overArea && <span className="sr-only">. La suma de estancias supera la superficie de la vivienda</span>}
            </p>
          )}

          {/* El exceso de puntos de un circuito C1–C5 se queda a la vista cuando el toast
              ya se fue: la instrucción exige elevada mientras el número siga ahí (S8). */}
          {pointOverflow.length > 0 && (
            <ul className="mt-3 flex flex-col gap-1 text-xs">
              {pointOverflow.map(reason => (
                <li key={reason.id} className="flex flex-wrap items-center gap-x-2 gap-y-1 font-semibold text-danger">
                  <TriangleAlert className="size-3.5 shrink-0" aria-hidden="true" />
                  <span>{reason.condition}</span>
                </li>
              ))}
            </ul>
          )}

          {rooms.length === 0
            ? <p className="mt-3 text-xs text-ink-faint">Sin estancias cargadas: agregá salón, cocina, baños y dormitorios para calcular los puntos mínimos.</p>
            : (
              <div className="mt-3 overflow-x-auto">
                <Table aria-label="Estancias de la vivienda" className="w-full text-left text-xs">
                  <TableHeader>
                    <TableRow className="border-b border-line uppercase tracking-wide text-ink-faint">
                      <TableHead scope="col" className="whitespace-nowrap py-2 pr-2">Estancia</TableHead>
                      <TableHead scope="col" className="whitespace-nowrap py-2 pr-2">Superficie (m²)</TableHead>
                      <TableHead scope="col" className="whitespace-nowrap py-2 pr-2">Longitud (m)</TableHead>
                      <TableHead scope="col" className="whitespace-nowrap py-2 pr-2">Luz (C1)</TableHead>
                      <TableHead scope="col" className="whitespace-nowrap py-2 pr-2">Tomas (C2)</TableHead>
                      <TableHead scope="col" className="whitespace-nowrap py-2 pr-2">Cocina (C3)</TableHead>
                      <TableHead scope="col" className="whitespace-nowrap py-2 pr-2" title="Lavadora, lavavajillas y termo eléctrico">Electrodomésticos (C4)</TableHead>
                      <TableHead scope="col" className="whitespace-nowrap py-2 pr-2" title="Baño y bases auxiliares de cocina">Baño/Cocina (C5)</TableHead>
                      {grade === 'elevated' && <TableHead scope="col" className="whitespace-nowrap py-2 pr-2">Luz+ (C6)</TableHead>}
                      {grade === 'elevated' && <TableHead scope="col" className="whitespace-nowrap py-2 pr-2">Tomas+ (C7)</TableHead>}
                      <TableHead scope="col" className="py-2"><span className="sr-only">Acciones</span></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rooms.map((room, index) => {
                      // El aviso de esta fila sale de la vista por estancia: el campo y la
                      // lista de abajo leen el mismo objeto, así que no pueden divergir (S9).
                      const rowWarnings = roomWarnings.find(entry => entry.index === index)?.warnings ?? []
                      const fieldWarning = (circuit: DeclaredCircuit) => rowWarnings.find(warning => warning.circuit === circuit)
                      // La etiqueta de la fila: la comparten el selector, el nombre, los
                      // campos y los avisos, así que la fila se identifica igual en todos (S10).
                      const label = labels[index] ?? roomLabel(room.type)
                      return (
                      <TableRow key={room.id} className="border-b border-line-soft">
                        <TableCell className="py-2 pr-2">
                          {/* El nombre no suma una columna: se escribe dentro de la celda de
                              tipo, bajo el selector, y la etiqueta resultante queda a la vista
                              como identidad de la fila (S10). */}
                          <div className="flex w-44 flex-col gap-1">
                            <Select value={room.type} onValueChange={next => { if (next != null) patchRoom(room.id, { type: String(next) }) }}>
                              <SelectTrigger aria-label={`Tipo de estancia · ${label}`} className="h-8 w-40 text-xs"><SelectValue>{(selected: string | null) => roomLabel(selected ?? room.type)}</SelectValue></SelectTrigger>
                              <SelectContent alignItemWithTrigger={false} className="w-max"><SelectGroup>{ROOM_TYPES.map(type => <SelectItem key={type} value={type}>{ROOM_LABELS[type]}</SelectItem>)}</SelectGroup></SelectContent>
                            </Select>
                            <Input aria-label={`Nombre de la estancia · ${roomLabel(room.type)}`} type="text" maxLength={ROOM_NAME_MAX_LENGTH} placeholder="Nombre (opcional)" value={room.nombre ?? ''} onChange={event => patchRoom(room.id, { nombre: event.target.value })} className="h-7 w-40 px-2 text-xs" />
                            <span title={label} className="truncate text-[11px] leading-4 text-ink-faint">{label}</span>
                          </div>
                        </TableCell>
                        <TableCell className="py-2 pr-2"><Input aria-label={`Superficie · ${label}`} type="number" min="0" step="0.1" value={room.area || ''} onChange={event => patchRoom(room.id, { area: Math.max(0, Number(event.target.value)) })} className="w-24" /></TableCell>
                        <TableCell className="py-2 pr-2"><Input aria-label={`Longitud · ${label}`} type="number" min="0" step="0.1" value={room.length || ''} onChange={event => patchRoom(room.id, { length: Math.max(0, Number(event.target.value)) })} className="w-20" /></TableCell>
                        <TableCell className="py-2 pr-2"><RoomPointField room={room} circuit="C1" grade={grade} roomIndex={index} warning={fieldWarning('C1')} label={label} onPatch={patchRoomPoints} /></TableCell>
                        <TableCell className="py-2 pr-2"><RoomPointField room={room} circuit="C2" grade={grade} roomIndex={index} warning={fieldWarning('C2')} label={label} onPatch={patchRoomPoints} /></TableCell>
                        <TableCell className="py-2 pr-2"><RoomPointField room={room} circuit="C3" grade={grade} roomIndex={index} warning={fieldWarning('C3')} label={label} onPatch={patchRoomPoints} /></TableCell>
                        <TableCell className="py-2 pr-2"><RoomPointField room={room} circuit="C4" grade={grade} roomIndex={index} warning={fieldWarning('C4')} label={label} onPatch={patchRoomPoints} /></TableCell>
                        <TableCell className="py-2 pr-2"><RoomPointField room={room} circuit="C5" grade={grade} roomIndex={index} warning={fieldWarning('C5')} label={label} onPatch={patchRoomPoints} /></TableCell>
                        {grade === 'elevated' && <TableCell className="py-2 pr-2"><RoomPointField room={room} circuit="C6" grade={grade} roomIndex={index} warning={fieldWarning('C6')} label={label} onPatch={patchRoomPoints} /></TableCell>}
                        {grade === 'elevated' && <TableCell className="py-2 pr-2"><RoomPointField room={room} circuit="C7" grade={grade} roomIndex={index} warning={fieldWarning('C7')} label={label} onPatch={patchRoomPoints} /></TableCell>}
                        <TableCell className="py-2"><Button type="button" variant="ghost" size="icon" aria-label={`Eliminar ${label}`} onClick={() => setRooms(rooms.filter(entry => entry.id !== room.id))}><Trash2 /></Button></TableCell>
                      </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </div>
            )}

          {/* El aviso de S9 también vive aquí: mismo texto, mismo icono y mismo color que
              la fila del circuito, una entrada por estancia que declara por debajo del
              mínimo de la tabla 2. */}
          {roomWarnings.length > 0 && (
            <ul className="mt-3 flex flex-col gap-1" aria-label="Avisos de puntos declarados por debajo del mínimo de la tabla 2">
              {roomWarnings.map(group => group.warnings.map(warning => (
                <li key={`${group.index}-${warning.circuit}`} role="alert" className="flex items-start gap-1 text-[11px] leading-4 text-danger">
                  <TriangleAlert className="mt-0.5 size-3 shrink-0" aria-hidden="true" />
                  {warning.message}
                </li>
              )))}
            </ul>
          )}

        </div>

        <Dialog open={showCircuitTable} onOpenChange={setShowCircuitTable}>
          <DialogContent id="housing-circuits-dialog" showCloseButton={false} className="max-h-[85dvh] w-full gap-0 overflow-y-auto rounded-panel bg-paper p-6 shadow-panel ring-0 sm:max-w-4xl">
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <DialogTitle id="housing-circuits-title" className="text-xl font-bold text-ink">Circuitos de vivienda · ITC-BT-25</DialogTitle>
                <DialogDescription id="housing-circuits-description" className="mt-1 text-sm text-ink-faint">Tabla 1: características eléctricas de los circuitos. Los adicionales C6, C7 y C12 toman las del circuito base al que amplían.</DialogDescription>
              </div>
              <DialogClose render={<Button type="button" variant="ghost" size="icon-sm" aria-label="Cerrar tabla de circuitos" />}><X /></DialogClose>
            </div>
            <div className="overflow-x-auto">
              <Table className="w-full text-left text-sm">
                <TableHeader>
                  <TableRow className="border-b border-line text-xs uppercase tracking-wide text-ink-faint">
                    <TableHead scope="col" className="py-2 pr-3">Circuito</TableHead>
                    <TableHead scope="col" className="py-2 pr-3">Nombre</TableHead>
                    <TableHead scope="col" className="py-2 pr-3">P/toma ({powerUnit})</TableHead>
                    <TableHead scope="col" className="py-2 pr-3">Fs</TableHead>
                    <TableHead scope="col" className="py-2 pr-3">Fu</TableHead>
                    <TableHead scope="col" className="py-2 pr-3">Tipo de toma</TableHead>
                    <TableHead scope="col" className="py-2 pr-3">PIA</TableHead>
                    <TableHead scope="col" className="py-2 pr-3">Máx. puntos</TableHead>
                    <TableHead scope="col" className="py-2 pr-3">Sección</TableHead>
                    <TableHead scope="col" className="py-2">Tubo</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {HOUSING_CIRCUIT_TABLE.map(circuit => (
                    <TableRow key={circuit.id} className={`border-b border-line-soft ${CIRCUIT_ROW_TINT[circuit.id] ?? ''}`}>
                      <TableCell className="py-2 pr-3 font-semibold">{circuit.id}</TableCell>
                      <TableCell className="py-2 pr-3">{circuit.name}</TableCell>
                      <TableCell className="py-2 pr-3 tabular-nums">{circuit.powerPerPointW == null ? '—' : formatPowerValue(circuit.powerPerPointW, powerUnit)}</TableCell>
                      <TableCell className="py-2 pr-3 tabular-nums">{circuit.fs == null ? '—' : circuit.fs}</TableCell>
                      <TableCell className="py-2 pr-3 tabular-nums">{circuit.fu == null ? '—' : circuit.fu}</TableCell>
                      <TableCell className="py-2 pr-3">{circuit.socket}</TableCell>
                      <TableCell className="py-2 pr-3 tabular-nums">{circuit.breakerA == null ? '—' : `${circuit.breakerA} A`}</TableCell>
                      <TableCell className="py-2 pr-3 tabular-nums">{circuit.maxPoints == null ? '—' : circuit.maxPoints}</TableCell>
                      <TableCell className="py-2 pr-3 tabular-nums">{circuit.section == null ? '—' : `${circuit.section} mm²`}</TableCell>
                      <TableCell className="py-2 tabular-nums">{circuit.tube == null ? '—' : `${circuit.tube} mm`}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <ul className="mt-4 flex list-disc flex-col gap-1 pl-5 text-xs leading-5 text-ink-faint">
              {HOUSING_CIRCUIT_TABLE_NOTES.map(note => <li key={note}>{note}</li>)}
            </ul>
            <SourceNote label="ITC-BT-25 §3, tabla 1">Tabla 1 publicada en la ITC-BT-25 §3, con las notas que cambian una decisión de diseño. El número de circuitos instalados se ajusta en la card; la tabla describe el grado de electrificación. <BoeLink href={BOE_REBT} label="RD 842/2002 · BOE-A-2002-18099" /></SourceNote>
          </DialogContent>
        </Dialog>

        <DifferentialTypesDialog open={showDifferentialTypes} onOpenChange={setShowDifferentialTypes} />

        {evaluation.problems.length > 0 && (
          <ul className="mt-4 flex flex-col gap-2 rounded-control bg-warning-soft p-3 text-xs leading-5 text-warning-ink">
            {evaluation.problems.map(problem => <li key={problem} className="flex items-start gap-2"><TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />{problem}</li>)}
          </ul>
        )}

        <ul className="mt-4 flex list-disc flex-col gap-1 pl-5 text-xs leading-5 text-ink-faint">
          {evaluation.requirements.map(requirement => <li key={requirement}>{requirement}</li>)}
        </ul>

        {explanationMode === 'didactic' && <CalculationSteps id="interior-steps" title={interiorExplanation.title} steps={interiorExplanation.steps as ExplanationStep[]} />}
        {explanationMode === 'didactic' && <CalculationSteps id="points-steps" title={pointsExplanation.title} steps={pointsExplanation.steps as ExplanationStep[]} />}

        {showSourceNotes && <SourceNote label="ITC-BT-25 §2.1">ITC-BT-25 §2.1: el DGMP lleva un IGA omnipolar independiente del ICP y uno o varios diferenciales de 30 mA con intensidad asignada igual o superior a la del IGA, como mínimo uno por cada cinco circuitos; la protección contra sobretensiones se añade cuando la ITC-BT-23 lo exige. El ICP va en envolvente precintable y su calibre depende de la potencia contratada (ITC-BT-17): es el menor de la serie normalizada de potencias de contratación por ICP ({ICP_SERIES_TEXT}), sin la serie antigua del ICP-M de la UNE 20-317. <BoeLink href={BOE_REBT} label="RD 842/2002 · BOE-A-2002-18099" /></SourceNote>}
      </section>
    </div>
  )
}
