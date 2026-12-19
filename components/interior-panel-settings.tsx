'use client'

import type { ReactNode } from 'react'
import { TriangleAlert } from 'lucide-react'

import { TableButton } from '@/components/table-button'
import { ProtectionSelect } from '@/components/line-modules'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { type DifferentialDevice, type InstallationType, type InteriorDwelling, type InteriorInputsState, type SurgeType, stepLabel } from '../lib/interior-panel-inputs.ts'
import { INTERIOR_CONDUCTORS, type InteriorConductor } from '../lib/interior-conductors.ts'
import type { evaluateInterior } from '../lib/interior-installation.ts'
import { formatPower, powerFieldValue, storePower } from '../lib/power-units.ts'
import { fmtDec } from './interior-panel-format'

const INSTALLATION_TYPE_ITEMS: Array<{ value: InstallationType; label: string }> = [
  { value: 'sinTubo', label: 'Sin tubo protector (sistema)' },
  { value: 'tuboEncastrado', label: 'Bajo tubo · encastrado' },
  { value: 'tuboSinEncastrar', label: 'Bajo tubo · sin encastrar' },
  { value: 'enterrado', label: 'Conductor enterrado' },
]

const SURGE_TYPE_ITEMS: Array<{ value: SurgeType; label: string }> = [
  { value: 'tipo1', label: 'Tipo 1 · descargas atmosféricas' },
  { value: 'tipo2', label: 'Tipo 2 · sobretensiones por maniobras' },
  { value: 'tipo3', label: 'Tipo 3 · protección en el punto de utilización' },
]

/** Bloque de la card: rótulo estable y separación por línea, sin cards anidadas. */
export function PanelSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-6 border-t border-line pt-5 first:mt-0 first:border-t-0 first:pt-0">
      <h4 className="text-xs font-semibold uppercase tracking-wide text-ink-muted">{title}</h4>
      <div className="mt-3">{children}</div>
    </section>
  )
}

/** Selector del tipo de conductor de los circuitos interiores (ITC-BT-26). */
export function InteriorConductorField({ value, onChange, onOpenConductorTable }: { value: InteriorConductor; onChange: (value: InteriorConductor) => void; onOpenConductorTable: () => void }) {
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

export type InteriorSettingsSectionsProps = {
  inputs: InteriorInputsState
  setInput: (patch: Partial<InteriorInputsState>) => void
  evaluation: ReturnType<typeof evaluateInterior>
  dwelling: InteriorDwelling
  powerUnit: 'W' | 'kW'
  explanationMode: 'calculation' | 'didactic'
  onOpenTables: () => void
  onChangeIga: (id: string, value: number) => void
  differentialDevices: DifferentialDevice[]
  interiorConductor: InteriorConductor
  onInteriorConductorChange: (value: InteriorConductor) => void
  onOpenConductorTable: () => void
}

function ContractingSection({ inputs, setInput, evaluation, dwelling, powerUnit, explanationMode }: {
  inputs: InteriorInputsState
  setInput: (patch: Partial<InteriorInputsState>) => void
  evaluation: ReturnType<typeof evaluateInterior>
  dwelling: InteriorDwelling
  powerUnit: 'W' | 'kW'
  explanationMode: 'calculation' | 'didactic'
}) {
  return (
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
  )
}

function GeneralProtectionSection({ evaluation, dwelling, powerUnit, onOpenTables, onChangeIga, differentialDevices }: {
  evaluation: ReturnType<typeof evaluateInterior>
  dwelling: InteriorDwelling
  powerUnit: 'W' | 'kW'
  onOpenTables: () => void
  onChangeIga: (id: string, value: number) => void
  differentialDevices: DifferentialDevice[]
}) {
  return (
    <PanelSection title="Protección general">
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="flex flex-col gap-1 rounded-control bg-surface-muted p-3 text-xs"><span className="flex items-center justify-between gap-2 font-semibold text-ink-muted">IGA<TableButton ariaLabel="Ver tabla A · escalones de potencia" onOpen={onOpenTables} /></span><ProtectionSelect id={`interior-iga-${dwelling.id}`} ariaLabel={`IGA · ${dwelling.label}`} recommended={dwelling.recommendedProtection ?? null} value={dwelling.protectionA ?? 0} onChange={value => onChangeIga(dwelling.id, value)} /></div>
        <div className="flex flex-col gap-1 rounded-control bg-surface-muted p-3 text-xs"><span className="font-semibold text-ink-muted">Potencia máxima admisible</span><span className="tabular-nums">{evaluation.maxPowerW == null ? '—' : formatPower(evaluation.maxPowerW, powerUnit)}</span></div>
        <div className="flex flex-col gap-1 rounded-control bg-surface-muted p-3 text-xs"><span className="font-semibold text-ink-muted">Diferenciales exigidos</span><span className="tabular-nums">mínimo {evaluation.differentials} · instalados {differentialDevices.length} · {evaluation.sensitivityMa} mA</span></div>
      </div>
    </PanelSection>
  )
}

function SurgeProtectionSection({ inputs, setInput }: {
  inputs: InteriorInputsState
  setInput: (patch: Partial<InteriorInputsState>) => void
}) {
  return (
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
  )
}

function ConduitSection({ inputs, setInput, explanationMode, interiorConductor, onInteriorConductorChange, onOpenConductorTable }: {
  inputs: InteriorInputsState
  setInput: (patch: Partial<InteriorInputsState>) => void
  explanationMode: 'calculation' | 'didactic'
  interiorConductor: InteriorConductor
  onInteriorConductorChange: (value: InteriorConductor) => void
  onOpenConductorTable: () => void
}) {
  return (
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
  )
}

/** Secciones de contratación, protecciones y canalización del cuadro de vivienda. */
export function InteriorSettingsSections({ inputs, setInput, evaluation, dwelling, powerUnit, explanationMode, onOpenTables, onChangeIga, differentialDevices, interiorConductor, onInteriorConductorChange, onOpenConductorTable }: InteriorSettingsSectionsProps) {
  return (
    <>
      <ContractingSection inputs={inputs} setInput={setInput} evaluation={evaluation} dwelling={dwelling} powerUnit={powerUnit} explanationMode={explanationMode} />
      <GeneralProtectionSection evaluation={evaluation} dwelling={dwelling} powerUnit={powerUnit} onOpenTables={onOpenTables} onChangeIga={onChangeIga} differentialDevices={differentialDevices} />
      <SurgeProtectionSection inputs={inputs} setInput={setInput} />
      <ConduitSection inputs={inputs} setInput={setInput} explanationMode={explanationMode} interiorConductor={interiorConductor} onInteriorConductorChange={onInteriorConductorChange} onOpenConductorTable={onOpenConductorTable} />
    </>
  )
}
