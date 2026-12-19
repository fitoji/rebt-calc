'use client'

import { useEffect, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import { ChevronLeft, ChevronRight, DraftingCompass, FileText, Info, TriangleAlert } from 'lucide-react'
import { toast } from 'sonner'

import { BoeLink, BOE_REBT, SourceNote } from '@/components/source-note'
import { CalculationSteps, type ExplanationStep } from '@/components/calculation-steps'

const DifferentialTypesDialog = dynamic(() => import('@/components/differential-types-dialog').then(m => m.DifferentialTypesDialog))
import { useDifferentialDrag } from '@/components/use-differential-drag'
import { HousingCircuitTableDialog } from '@/components/housing-circuit-table-dialog'
import { InteriorCircuitsSection } from '@/components/interior-circuits-section'
import { InteriorConductorField, InteriorSettingsSections } from '@/components/interior-panel-settings'
import { InteriorRoomsSection } from '@/components/interior-rooms-section'
import { explainDwelling } from '../lib/dwelling-explanation.ts'
import { manualPower, pointCount, resolveInteriorInputs, type DeclaredCircuit, type DifferentialDevice, type InteriorDwelling, type InteriorInputsState, type InteriorRoomRow } from '../lib/interior-panel-inputs.ts'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { defaultCircuitsFor, evaluateInterior } from '../lib/interior-installation.ts'
import { normalizeDifferentials } from '../lib/differentials.ts'
import { c4BranchPoints, housingCircuitsFor, housingGradeFor, resolveC12Base, resolveC4Split } from '../lib/housing-circuits.ts'
import { MAX_POINTS, applyPointOverrides, declaredPointsWarnings, declaredPointsWarningsByRoom, pointLimitWarnings, roomLabels, totalPoints } from '../lib/housing-points.ts'
import { ICP_RATINGS } from '../lib/normative-tables.ts'
import { declaredGradeOf, electrificationGradeWarning } from '../lib/electrification-grade.ts'
import { type InteriorConductor } from '../lib/interior-conductors.ts'
import { igaForDerivation } from '../lib/housing-supply.ts'
import { fmtDec } from './interior-panel-format'

/** La serie sale del registro normativo: aquí solo se formatea para el texto. */
const ICP_SERIES_TEXT = `${ICP_RATINGS.map(rating => fmtDec(rating)).join(' · ')} A`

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

export function InteriorPanel(props: InteriorPanelProps) {
  if (props.dwellings.length === 0) return <EmptyInteriorPanel {...props} />
  return <InteriorPanelBody {...props} />
}

function InteriorPanelHeader({ dwellings, dwelling, currentIndex, onSelect, onNavigate, onViewElec3, onViewElec2 }: {
  dwellings: InteriorPanelProps['dwellings']
  dwelling: InteriorPanelProps['dwellings'][number]
  currentIndex: number
  onSelect: (id: string) => void
  onNavigate: (delta: number) => void
  onViewElec3?: InteriorPanelProps['onViewElec3']
  onViewElec2?: InteriorPanelProps['onViewElec2']
}) {
  return (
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
          <Button type="button" variant="outline" size="icon" className="size-9 shrink-0" aria-label="Vivienda anterior" disabled={currentIndex <= 0} onClick={() => onNavigate(-1)}><ChevronLeft aria-hidden="true" /></Button>
          <Select value={dwelling.id} onValueChange={next => { if (next != null) onSelect(String(next)) }}>
            <SelectTrigger id="interior-dwelling" className="h-9 w-full min-w-0 text-sm tabular-nums sm:w-[10rem]"><SelectValue>{(selected: string | null) => dwellings.find(entry => entry.id === selected)?.label ?? dwelling.label}</SelectValue></SelectTrigger>
            <SelectContent alignItemWithTrigger={false} className="w-max max-w-[22rem]"><SelectGroup>{dwellings.map(entry => <SelectItem key={entry.id} value={entry.id}>{entry.label}</SelectItem>)}</SelectGroup></SelectContent>
          </Select>
          <Button type="button" variant="outline" size="icon" className="size-9 shrink-0" aria-label="Vivienda siguiente" disabled={currentIndex >= dwellings.length - 1} onClick={() => onNavigate(1)}><ChevronRight aria-hidden="true" /></Button>
        </div>
        <div className="flex items-center gap-2">
          {onViewElec3 && <Button type="button" variant="outline" className="h-9 shrink-0 gap-2 px-3 text-sm font-semibold" aria-label={`Ver ELEC-3 de ${dwelling.label}`} onClick={() => onViewElec3(dwelling.id)}><FileText data-icon="inline-start" aria-hidden="true" /> Ver ELEC-3</Button>}
          <Button type="button" variant="outline" className="h-9 shrink-0 gap-2 px-3 text-sm font-semibold" aria-label="Ver el esquema ELEC-2 de la vivienda" onClick={() => onViewElec2?.(dwelling.id)} disabled={!onViewElec2}><DraftingCompass data-icon="inline-start" aria-hidden="true" /> Ver ELEC-2</Button>
        </div>
      </div>
    </div>
  )
}

function InteriorPanelBody({ dwellings, selectedId, onSelect, onChange, onChangeIga, onViewElec3, onViewElec2, onOpenTables, interiorConductor, onInteriorConductorChange, onOpenConductorTable, powerUnit, hasIrve = false, explanationMode = 'calculation', showSourceNotes = true }: InteriorPanelProps) {
  const [showCircuitTable, setShowCircuitTable] = useState(false)
  const [showDifferentialTypes, setShowDifferentialTypes] = useState(false)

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
  const { dragOverDevice, startCircuitDrag } = useDifferentialDrag(differentialDevices, setDifferentials)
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
  // sin apilar avisos y abrir una vivienda que ya lo declara no avisa. Las dependencias
  // son valores primitivos: el aviso sólo se repite cuando cambia el texto o el exceso.
  const overflowing = pointOverflow.length > 0
  const overflowConditions = pointOverflow.map(reason => `${reason.condition}.`).join(' ')
  const gradeWarningTitle = gradeWarning?.title
  const pointOverflowSeen = useRef(false)
  useEffect(() => {
    if (overflowing && !pointOverflowSeen.current && gradeWarningTitle != null) {
      toast.warning(gradeWarningTitle, { description: `${overflowConditions} El grado declarado es básico.`, duration: 9000 })
    }
    pointOverflowSeen.current = overflowing
  }, [overflowing, overflowConditions, gradeWarningTitle])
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
  const removeRoom = (id: string) => setRooms(rooms.filter(entry => entry.id !== id))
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
        <InteriorPanelHeader
          dwellings={dwellings}
          dwelling={dwelling}
          currentIndex={currentIndex}
          onSelect={onSelect}
          onNavigate={navigate}
          onViewElec3={onViewElec3}
          onViewElec2={onViewElec2}
        />

        <InteriorSettingsSections
          inputs={inputs}
          setInput={setInput}
          evaluation={evaluation}
          dwelling={dwelling}
          powerUnit={powerUnit}
          explanationMode={explanationMode}
          onOpenTables={onOpenTables}
          onChangeIga={onChangeIga}
          differentialDevices={differentialDevices}
          interiorConductor={interiorConductor}
          onInteriorConductorChange={onInteriorConductorChange}
          onOpenConductorTable={onOpenConductorTable}
        />

        <InteriorCircuitsSection
          circuits={circuits}
          inputs={inputs}
          grade={grade}
          c12Base={c12Base}
          rooms={rooms}
          labels={labels}
          pointsFor={pointsFor}
          minimumFor={minimumFor}
          isOverridden={isOverridden}
          pointBreakdownFor={pointBreakdownFor}
          c4Points={c4Points}
          declaredWarnings={declaredWarnings}
          limitWarnings={limitWarnings}
          declaredByRooms={declaredByRooms}
          effectivePoints={effectivePoints}
          c4Mode={c4Mode}
          c4Pair={c4Pair}
          powerUnit={powerUnit}
          showSourceNotes={showSourceNotes}
          evaluation={evaluation}
          differentialDevices={differentialDevices}
          differentialWarnings={differentialWarnings}
          unassignedCircuits={unassignedCircuits}
          circuitIds={circuitIds}
          dragOverDevice={dragOverDevice}
          startCircuitDrag={startCircuitDrag}
          setInput={setInput}
          setLength={setLength}
          setCircuitEnabled={setCircuitEnabled}
          setSectionOverride={setSectionOverride}
          setPointOverride={setPointOverride}
          setCircuitPowerOverride={setCircuitPowerOverride}
          setDifferentials={setDifferentials}
          onOpenCircuitTable={() => setShowCircuitTable(true)}
          onOpenDifferentialTypes={() => setShowDifferentialTypes(true)}
        />

        <InteriorRoomsSection
          rooms={rooms}
          labels={labels}
          roomWarnings={roomWarnings}
          grade={grade}
          pointOverflow={pointOverflow}
          dwellingArea={dwellingArea}
          roomsArea={roomsArea}
          overArea={overArea}
          remainingArea={remainingArea}
          onAddRoom={addRoom}
          onPatchRoom={patchRoom}
          onPatchRoomPoints={patchRoomPoints}
          onRemoveRoom={removeRoom}
        />

        <HousingCircuitTableDialog open={showCircuitTable} onOpenChange={setShowCircuitTable} powerUnit={powerUnit} />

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
