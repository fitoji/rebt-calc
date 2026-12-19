'use client'

import type { Dispatch, ReactElement, SetStateAction } from 'react'
import { RotateCcw, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { DEFAULT_CALCULATION_SETTINGS, type CalculationSettings } from '../lib/calculation-settings.ts'
import { isPowerUnit, powerFieldValue, storePower } from '../lib/power-units.ts'

/** A select option: a plain string, or a value with its own printed label. */
export type ChoiceItem = string | { value: string; label: string }

export function ChoiceSelect({ id, className, value, onChange, items, label }: { id?: string; className?: string; value: string; onChange: (value: string) => void; items: ChoiceItem[]; label?: string }): ReactElement {
  const options = items.map(item => typeof item === 'string' ? { value: item, label: item } : item)
  return <Select value={value} onValueChange={next => onChange(next == null ? value : String(next))}><SelectTrigger id={id} aria-label={label} className={className}><SelectValue>{(selected: string | null) => options.find(option => option.value === selected)?.label ?? ''}</SelectValue></SelectTrigger><SelectContent><SelectGroup>{options.map(option => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}</SelectGroup></SelectContent></Select>
}

function SettingInput({ label, value, suffix, step = '1', onChange }: { label: string; value: number; suffix: string; step?: string; onChange: (value: number) => void }) { return <label><span className="label flex min-h-8 items-end leading-4">{label}</span><span className="relative block"><Input className="w-full pr-16" type="number" min="0" step={step} value={value} onChange={event => onChange(Number(event.target.value))} /><span className="pointer-events-none absolute right-3 top-2.5 text-xs text-ink-faint">{suffix}</span></span></label> }

type NumericSettingKey = {
  [K in keyof CalculationSettings]: CalculationSettings[K] extends number ? K : never
}[keyof CalculationSettings]

export type CalculationSettingsDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  settings: CalculationSettings
  setSettings: Dispatch<SetStateAction<CalculationSettings>>
}

export function CalculationSettingsDialog({ open, onOpenChange, settings, setSettings }: CalculationSettingsDialogProps): ReactElement {
  const powerUnit = settings.powerUnit
  const updateSetting = (key: NumericSettingKey, value: number) => setSettings(current => ({ ...current, [key]: Number.isFinite(value) ? value : 0 }))

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent showCloseButton={false} className="max-h-[90vh] w-full overflow-y-auto rounded-panel bg-paper p-6 shadow-panel ring-0 gap-0 sm:max-w-3xl">
        <div className="mb-6 flex items-start justify-between gap-4"><div><DialogTitle id="settings-title" className="text-xl font-bold text-ink">Parámetros de cálculo</DialogTitle><DialogDescription id="settings-description" className="mt-1 text-sm text-ink-faint">Ajusta los valores utilizados en las previsiones. Los cambios se guardan en este navegador.</DialogDescription></div><DialogClose render={<Button type="button" variant="ghost" size="icon-sm" aria-label="Cerrar parámetros de cálculo" />}><X /></DialogClose></div>
        <div className="grid items-start gap-4 md:grid-cols-2">
          <section className="rounded-control border border-line p-4 md:col-span-2">
            <h3 className="mb-2 text-sm font-bold text-ink-soft">Unidades de potencia</h3>
            <p className="mb-3 text-xs leading-5 text-ink-faint">Elegí cómo querés escribir y ver las potencias. El cálculo y el JSON guardado no cambian: el motor trabaja siempre en vatios.</p>
            <div className="max-w-xs">
              <ChoiceSelect
                label="Unidades de potencia"
                value={powerUnit}
                items={[{ value: 'W', label: 'Vatios (W)' }, { value: 'kW', label: 'Kilovatios (kW)' }]}
                onChange={value => { if (isPowerUnit(value)) setSettings(current => ({ ...current, powerUnit: value })) }}
              />
            </div>
          </section>
          <section className="rounded-control border border-line p-4"><h3 className="mb-4 text-sm font-bold text-ink-soft">Viviendas y suministros</h3><div className="grid gap-4 sm:grid-cols-2">
            <SettingInput label="Vivienda básica" value={powerFieldValue(settings.basicHousingPower, powerUnit)} suffix={powerUnit} step={powerUnit === 'kW' ? '0.01' : '1'} onChange={value => updateSetting('basicHousingPower', storePower(value, powerUnit))} />
            <SettingInput label="Vivienda elevada" value={powerFieldValue(settings.elevatedHousingPower, powerUnit)} suffix={powerUnit} step={powerUnit === 'kW' ? '0.01' : '1'} onChange={value => updateSetting('elevatedHousingPower', storePower(value, powerUnit))} />
          </div></section>
          <section className="rounded-control border border-line p-4"><h3 className="mb-4 text-sm font-bold text-ink-soft">Locales, oficinas e industrias</h3><div className="grid gap-4 sm:grid-cols-2">
            <SettingInput label="Comercial/oficina por superficie" value={settings.localPowerPerM2} suffix="W/m²" onChange={value => updateSetting('localPowerPerM2', value)} />
            <SettingInput label="Comercial/oficina mínimo" value={powerFieldValue(settings.minimumSupplyPower, powerUnit)} suffix={powerUnit} step={powerUnit === 'kW' ? '0.01' : '1'} onChange={value => updateSetting('minimumSupplyPower', storePower(value, powerUnit))} />
            <SettingInput label="Industria por superficie" value={settings.industrialPowerPerM2} suffix="W/m²" onChange={value => updateSetting('industrialPowerPerM2', value)} />
            <SettingInput label="Industria mínimo" value={powerFieldValue(settings.industrialMinimumSupplyPower, powerUnit)} suffix={powerUnit} step={powerUnit === 'kW' ? '0.01' : '1'} onChange={value => updateSetting('industrialMinimumSupplyPower', storePower(value, powerUnit))} />
          </div></section>
          <section className="rounded-control border border-line p-4"><h3 className="mb-4 text-sm font-bold text-ink-soft">Garajes</h3><div className="grid gap-4 sm:grid-cols-2">
            <SettingInput label="Ventilación forzada" value={settings.forcedGaragePowerPerM2} suffix="W/m²" onChange={value => updateSetting('forcedGaragePowerPerM2', value)} />
            <SettingInput label="Ventilación natural" value={settings.naturalGaragePowerPerM2} suffix="W/m²" onChange={value => updateSetting('naturalGaragePowerPerM2', value)} />
          </div></section>
          <section className="rounded-control border border-line p-4"><h3 className="mb-3 text-sm font-bold text-ink-soft">Leyendas de normativa</h3>
            <label htmlFor="source-notes-toggle" className="flex cursor-pointer items-start gap-3">
              <Checkbox checked={settings.showSourceNotes} id="source-notes-toggle" onCheckedChange={checked => setSettings(current => ({ ...current, showSourceNotes: checked }))} className="mt-0.5" aria-describedby="source-notes-help" />
              <span>
                <span className="block text-sm font-semibold text-ink-soft">Leyendas en el pie de cada card</span>
                <span id="source-notes-help" className="mt-1 block text-xs leading-5 text-ink-faint">Muestra el apartado del BOE del que sale cada cálculo. Desactivalo si preferís una vista más limpia.</span>
              </span>
            </label>
          </section>
          <section className="rounded-control border border-line p-4 md:col-span-2"><h3 className="mb-4 text-sm font-bold text-ink-soft">Alumbrado de zonas comunes</h3><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <SettingInput label="Portal · incandescencia" value={settings.portalLightPowerPerM2} suffix="W/m²" onChange={value => updateSetting('portalLightPowerPerM2', value)} />
            <SettingInput label="Portal · fluorescencia/LED" value={settings.portalLightLedPowerPerM2} suffix="W/m²" onChange={value => updateSetting('portalLightLedPowerPerM2', value)} />
            <SettingInput label="Escalera · incandescencia" value={settings.stairLightPowerPerM2} suffix="W/m²" onChange={value => updateSetting('stairLightPowerPerM2', value)} />
            <SettingInput label="Escalera · fluorescencia/LED" value={settings.stairLightLedPowerPerM2} suffix="W/m²" onChange={value => updateSetting('stairLightLedPowerPerM2', value)} />
            <SettingInput label="Coeficiente lámparas de descarga" value={settings.dischargeLampCoefficient} suffix="Cs" step="0.01" onChange={value => updateSetting('dischargeLampCoefficient', value)} />
          </div></section>
          <section className="rounded-control border border-line p-4 md:col-span-2"><h3 className="mb-4 text-sm font-bold text-ink-soft">Coeficientes y equipos</h3><div className="grid gap-4 sm:grid-cols-2">
            <SettingInput label="Coeficiente de ascensores" value={settings.elevatorCoefficient} suffix="Cs" step="0.01" onChange={value => updateSetting('elevatorCoefficient', value)} />
            <SettingInput label="Coeficiente del motor mayor" value={settings.motorCoefficient} suffix="Cs" step="0.01" onChange={value => updateSetting('motorCoefficient', value)} />
            <SettingInput label="Potencia del cargador IRVE" value={powerFieldValue(settings.evChargerPower, powerUnit)} suffix={powerUnit} step={powerUnit === 'kW' ? '0.01' : '1'} onChange={value => updateSetting('evChargerPower', storePower(value, powerUnit))} />
            <SettingInput label="Conversión de CV" value={settings.cvToWatts} suffix="W/CV" step="0.1" onChange={value => updateSetting('cvToWatts', value)} />
          </div></section>
        </div>
        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between"><Button type="button" variant="link" className="gap-2 px-0 text-sm font-semibold text-brand underline-offset-4 hover:underline" onClick={() => setSettings(DEFAULT_CALCULATION_SETTINGS)}><RotateCcw data-icon="inline-start" /> Restaurar valores predeterminados</Button><Button type="button" variant="default" className="w-full h-auto gap-2 rounded-control px-4 py-3 font-semibold sm:min-w-28" onClick={() => onOpenChange(false)}>Listo</Button></div>
      </DialogContent>
    </Dialog>
  )
}
