'use client'

import type { PointerEvent as ReactPointerEvent } from 'react'
import { Plus, Table2, Trash2, TriangleAlert } from 'lucide-react'

import { CircuitSectionSelect } from '@/components/circuit-section-select'
import { TableButton } from '@/components/table-button'
import { BoeLink, BOE_REBT, InfoHint, SourceNote } from '@/components/source-note'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { DIFFERENTIAL_RATED_CURRENTS_A, UPSTREAM_SENSITIVITY_MA, addDifferential, assignCircuit, removeCircuit, removeDifferential, type DifferentialDevice, type DifferentialType } from '../lib/differentials.ts'
import { C4_PAIRS, C12_BASE_IDS, HOUSING_CIRCUIT_MAX_DROP, HOUSING_CIRCUIT_TABLE, circuitPowerW, housingCircuitFactor, housingCircuitForecastW, housingCircuitIb, housingCircuitLength, housingCircuitSimultaneityPercent, housingCircuitSizing, sectionOverrideWarning, type HousingCircuit } from '../lib/housing-circuits.ts'
import { POINT_CIRCUITS, suggestedLengthFor, type DeclaredPointWarning, type Grade, type PointLimitWarning, type PointOverrideResult } from '../lib/housing-points.ts'

const POINT_CIRCUIT_SET = new Set<string>(POINT_CIRCUITS)
import { DIFFERENTIAL_SENSITIVITY_MA, type InteriorEvaluation } from '../lib/interior-installation.ts'
import { pointCount, type C12Base, type InteriorInputsState, type InteriorRoomRow } from '../lib/interior-panel-inputs.ts'
import { formatPowerValue, powerFieldValue } from '../lib/power-units.ts'
import { CIRCUIT_ROW_TINT } from './interior-circuit-colors'
import { fmt, fmtDec, fmt2 } from './interior-panel-format'

const DIFFERENTIAL_TYPE_ITEMS: Array<{ value: DifferentialType; label: string }> = [
  { value: 'AC', label: 'AC · corriente alterna sinusoidal' },
  { value: 'A', label: 'A · alterna y pulsante' },
  { value: 'F', label: 'F · frecuencia variable' },
  { value: 'B', label: 'B · continua y alterna' },
]

/** Opciones del selector de C12: el id del base y el nombre que publica la tabla 1. */
const C12_BASE_ITEMS: Array<{ value: C12Base; label: string }> = C12_BASE_IDS.map(id => {
  const circuit = HOUSING_CIRCUIT_TABLE.find(row => row.id === id)
  return { value: id, label: circuit == null ? id : `${id} · ${circuit.name}` }
})

export type InteriorCircuitsSectionProps = {
  circuits: HousingCircuit[]
  inputs: InteriorInputsState
  grade: Grade
  c12Base: C12Base | null
  rooms: InteriorRoomRow[]
  labels: string[]
  pointsFor: (id: string) => number
  minimumFor: (id: string) => number
  isOverridden: (id: string) => boolean
  pointBreakdownFor: (id: string) => { minimum: number; declared: number; total: number }
  c4Points: Record<string, number>
  declaredWarnings: DeclaredPointWarning[]
  limitWarnings: PointLimitWarning[]
  declaredByRooms: string[]
  effectivePoints: PointOverrideResult
  c4Mode: number
  c4Pair: string
  powerUnit: 'W' | 'kW'
  showSourceNotes: boolean
  evaluation: InteriorEvaluation
  differentialDevices: DifferentialDevice[]
  differentialWarnings: string[]
  unassignedCircuits: string[]
  circuitIds: string[]
  dragOverDevice: string | null
  startCircuitDrag: (event: ReactPointerEvent<HTMLSpanElement>, circuitId: string) => void
  setInput: (patch: Partial<InteriorInputsState>) => void
  setLength: (id: string, value: number) => void
  setCircuitEnabled: (id: string, enabled: boolean) => void
  setSectionOverride: (id: string, section: number | null) => void
  setPointOverride: (circuit: string, value: number | null) => void
  setCircuitPowerOverride: (circuit: string, raw: string) => void
  setDifferentials: (devices: DifferentialDevice[]) => void
  onOpenCircuitTable: () => void
  onOpenDifferentialTypes: () => void
}

function DifferentialsSection({ evaluation, differentialDevices, differentialWarnings, unassignedCircuits, circuitIds, dragOverDevice, startCircuitDrag, setDifferentials, onOpenDifferentialTypes }: {
  evaluation: InteriorEvaluation
  differentialDevices: DifferentialDevice[]
  differentialWarnings: string[]
  unassignedCircuits: string[]
  circuitIds: string[]
  dragOverDevice: string | null
  startCircuitDrag: (event: ReactPointerEvent<HTMLSpanElement>, circuitId: string) => void
  setDifferentials: (devices: DifferentialDevice[]) => void
  onOpenDifferentialTypes: () => void
}) {
  const circuitIdSet = new Set(circuitIds)
  return (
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
              <TableHead scope="col" className="py-2 pr-2">Tipo <TableButton ariaLabel="Ver tipos de diferenciales" onOpen={onOpenDifferentialTypes} /></TableHead>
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
                  {device.type === 'A' && circuitIdSet.has('C13')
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
  )
}

/** Tabla de circuitos de la vivienda y diferenciales declarados (ITC-BT-25). */
export function InteriorCircuitsSection({ circuits, inputs, grade, c12Base, rooms, labels, pointsFor, minimumFor, isOverridden, pointBreakdownFor, c4Points, declaredWarnings, limitWarnings, declaredByRooms, effectivePoints, c4Mode, c4Pair, powerUnit, showSourceNotes, evaluation, differentialDevices, differentialWarnings, unassignedCircuits, circuitIds, dragOverDevice, startCircuitDrag, setInput, setLength, setCircuitEnabled, setSectionOverride, setPointOverride, setCircuitPowerOverride, setDifferentials, onOpenCircuitTable, onOpenDifferentialTypes }: InteriorCircuitsSectionProps) {
  const disabledCircuitSet = new Set(inputs.disabledCircuits)
  const declaredByRoomsSet = new Set(declaredByRooms)
  return (
    <div className="mt-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-xs font-semibold text-ink-muted">Circuitos de la vivienda · {grade === 'elevated' ? 'electrificación elevada' : 'electrificación básica'}</h4>
        <Button type="button" variant="outline" size="sm" className="h-auto gap-2 px-3 py-1.5" aria-haspopup="dialog" aria-controls="housing-circuits-dialog" onClick={onOpenCircuitTable}><Table2 data-icon="inline-start" /> Tabla</Button>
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
                        checked={!disabledCircuitSet.has(circuit.id)}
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
                    ) : POINT_CIRCUIT_SET.has(circuit.id) ? (
                      <div className="group flex flex-col gap-0.5">
                        <div className="flex items-center gap-1">
                          {declaredByRoomsSet.has(circuit.id) ? (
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
      <DifferentialsSection
        evaluation={evaluation}
        differentialDevices={differentialDevices}
        differentialWarnings={differentialWarnings}
        unassignedCircuits={unassignedCircuits}
        circuitIds={circuitIds}
        dragOverDevice={dragOverDevice}
        startCircuitDrag={startCircuitDrag}
        setDifferentials={setDifferentials}
        onOpenDifferentialTypes={onOpenDifferentialTypes}
      />
      {POINT_CIRCUITS.some(circuit => (effectivePoints.requiredCircuits[circuit] ?? 1) > 1) && (
        <p className="mt-2 text-[11px] leading-4 text-ink-faint">Con los puntos declarados: {POINT_CIRCUITS.filter(circuit => (effectivePoints.requiredCircuits[circuit] ?? 1) > 1).map(circuit => `${circuit} necesita ${effectivePoints.requiredCircuits[circuit]} circuitos`).join(' · ')}.</p>
      )}
      <p className="mt-2 text-[11px] leading-4 text-ink-faint">La columna Puntos arranca en el mínimo que sale de las estancias (tabla 2) y se puede reemplazar por los puntos que vas a instalar; el máximo de la tabla 1 no se edita. Mientras una estancia declare puntos de un circuito, esa celda deja de ser editable y muestra la suma de las estancias: el número que habías escrito se conserva y vuelve si desaparece la última declaración.</p>
      <p className="mt-2 text-[11px] leading-4 text-ink-faint">Solo los circuitos que la tabla 1 deja sin potencia por toma admiten un valor manual; el máximo permisible de cada uno figura en la nota de cada circuito. Ese valor no cambia la protección ni la sección del circuito.</p>
      {showSourceNotes && <SourceNote label="ITC-BT-25 §3 · tabla 1">ITC-BT-25 §3, tabla 1: características mínimas de los circuitos del grado de electrificación. El número de circuitos instalados se ajusta arriba; esta tabla describe el grado, no lo cambia. La sección de cada circuito se toma de la tabla y además la caída de tensión no puede superar el 3 %, calculada con la intensidad nominal del interruptor automático del circuito y la distancia al punto de utilización más alejado. <BoeLink href={BOE_REBT} label="RD 842/2002 · BOE-A-2002-18099" /></SourceNote>}
      {showSourceNotes && c4Mode > 1 && <SourceNote label="ITC-BT-25 tabla 1 · nota (8)">Nota (8): «Los fusibles o interruptores automáticos no son necesarios si se dispone de circuitos independientes para cada aparato, con interruptor automático de 16 A en cada circuito». La Guía BT-25 recomienda dos o tres circuitos independientes sin pasar a electrificación elevada ni añadir diferencial; no fija qué dos aparatos comparten circuito, por eso se eligen arriba. <BoeLink href={BOE_REBT} label="RD 842/2002 · BOE-A-2002-18099" /></SourceNote>}
    </div>
  )
}
