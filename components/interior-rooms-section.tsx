'use client'

import { Plus, TriangleAlert, Trash2 } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { POINT_CIRCUIT_LABELS, ROOM_LABELS, ROOM_NAME_MAX_LENGTH, ROOM_TYPES, declarableCircuits, type Grade, type RoomPointWarningsGroup } from '../lib/housing-points.ts'
import { roomLabel, type DeclaredCircuit, type InteriorRoomRow } from '../lib/interior-panel-inputs.ts'
import { fmt } from './interior-panel-format'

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

export type InteriorRoomsSectionProps = {
  rooms: InteriorRoomRow[]
  labels: string[]
  roomWarnings: RoomPointWarningsGroup[]
  grade: Grade
  pointOverflow: ReadonlyArray<{ id: string; condition: string }>
  dwellingArea: number
  roomsArea: number
  overArea: boolean
  remainingArea: number | null
  onAddRoom: () => void
  onPatchRoom: (id: string, values: Partial<{ type: string; area: number; length: number; nombre: string }>) => void
  onPatchRoomPoints: (id: string, circuit: DeclaredCircuit, raw: string) => void
  onRemoveRoom: (id: string) => void
}

/** Estancias y puntos de utilización de la vivienda (ITC-BT-25 §4). */
export function InteriorRoomsSection({ rooms, labels, roomWarnings, grade, pointOverflow, dwellingArea, roomsArea, overArea, remainingArea, onAddRoom, onPatchRoom, onPatchRoomPoints, onRemoveRoom }: InteriorRoomsSectionProps) {
  return (
    <div className="mt-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-xs font-semibold text-ink-muted">Estancias y puntos de utilización · ITC-BT-25 §4</h4>
        <Button type="button" variant="outline" size="sm" className="h-auto gap-2 px-3 py-1.5" onClick={onAddRoom}><Plus data-icon="inline-start" /> Añadir estancia</Button>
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
                          <Select value={room.type} onValueChange={next => { if (next != null) onPatchRoom(room.id, { type: String(next) }) }}>
                            <SelectTrigger aria-label={`Tipo de estancia · ${label}`} className="h-8 w-40 text-xs"><SelectValue>{(selected: string | null) => roomLabel(selected ?? room.type)}</SelectValue></SelectTrigger>
                            <SelectContent alignItemWithTrigger={false} className="w-max"><SelectGroup>{ROOM_TYPES.map(type => <SelectItem key={type} value={type}>{ROOM_LABELS[type]}</SelectItem>)}</SelectGroup></SelectContent>
                          </Select>
                          <Input aria-label={`Nombre de la estancia · ${roomLabel(room.type)}`} type="text" maxLength={ROOM_NAME_MAX_LENGTH} placeholder="Nombre (opcional)" value={room.nombre ?? ''} onChange={event => onPatchRoom(room.id, { nombre: event.target.value })} className="h-7 w-40 px-2 text-xs" />
                          <span title={label} className="truncate text-[11px] leading-4 text-ink-faint">{label}</span>
                        </div>
                      </TableCell>
                      <TableCell className="py-2 pr-2"><Input aria-label={`Superficie · ${label}`} type="number" min="0" step="0.1" value={room.area || ''} onChange={event => onPatchRoom(room.id, { area: Math.max(0, Number(event.target.value)) })} className="w-24" /></TableCell>
                      <TableCell className="py-2 pr-2"><Input aria-label={`Longitud · ${label}`} type="number" min="0" step="0.1" value={room.length || ''} onChange={event => onPatchRoom(room.id, { length: Math.max(0, Number(event.target.value)) })} className="w-20" /></TableCell>
                      <TableCell className="py-2 pr-2"><RoomPointField room={room} circuit="C1" grade={grade} roomIndex={index} warning={fieldWarning('C1')} label={label} onPatch={onPatchRoomPoints} /></TableCell>
                      <TableCell className="py-2 pr-2"><RoomPointField room={room} circuit="C2" grade={grade} roomIndex={index} warning={fieldWarning('C2')} label={label} onPatch={onPatchRoomPoints} /></TableCell>
                      <TableCell className="py-2 pr-2"><RoomPointField room={room} circuit="C3" grade={grade} roomIndex={index} warning={fieldWarning('C3')} label={label} onPatch={onPatchRoomPoints} /></TableCell>
                      <TableCell className="py-2 pr-2"><RoomPointField room={room} circuit="C4" grade={grade} roomIndex={index} warning={fieldWarning('C4')} label={label} onPatch={onPatchRoomPoints} /></TableCell>
                      <TableCell className="py-2 pr-2"><RoomPointField room={room} circuit="C5" grade={grade} roomIndex={index} warning={fieldWarning('C5')} label={label} onPatch={onPatchRoomPoints} /></TableCell>
                      {grade === 'elevated' && <TableCell className="py-2 pr-2"><RoomPointField room={room} circuit="C6" grade={grade} roomIndex={index} warning={fieldWarning('C6')} label={label} onPatch={onPatchRoomPoints} /></TableCell>}
                      {grade === 'elevated' && <TableCell className="py-2 pr-2"><RoomPointField room={room} circuit="C7" grade={grade} roomIndex={index} warning={fieldWarning('C7')} label={label} onPatch={onPatchRoomPoints} /></TableCell>}
                      <TableCell className="py-2"><Button type="button" variant="ghost" size="icon" aria-label={`Eliminar ${label}`} onClick={() => onRemoveRoom(room.id)}><Trash2 /></Button></TableCell>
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
  )
}
