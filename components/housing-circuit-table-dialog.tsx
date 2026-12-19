'use client'

import { X } from 'lucide-react'

import { BoeLink, BOE_REBT, SourceNote } from '@/components/source-note'
import { Button } from '@/components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { HOUSING_CIRCUIT_TABLE, HOUSING_CIRCUIT_TABLE_NOTES } from '../lib/housing-circuits.ts'
import { formatPowerValue } from '../lib/power-units.ts'
import { CIRCUIT_ROW_TINT } from './interior-circuit-colors'

/** Tabla 1 publicada de la ITC-BT-25 §3, en el diálogo de referencia de circuitos. */
export function HousingCircuitTableDialog({ open, onOpenChange, powerUnit }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  powerUnit: 'W' | 'kW'
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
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
  )
}
