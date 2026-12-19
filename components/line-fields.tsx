'use client'

import type { ReactNode } from 'react'
import { Check, ChevronDown, Table2, TriangleAlert } from 'lucide-react'
import { Select, SelectContent, SelectItem, SelectItemIndicator, SelectTrigger, SelectValue } from '@ui-sdk/react/select'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { LineSectionSelect } from '@/components/line-section-select'
import { LineDropSelect } from '@/components/line-drop-select'
import { LineConductivitySelect } from '@/components/line-conductivity-select'
import { formatPower } from '../lib/power-units.ts'
import { PROTECTION_SERIES, lineSectionWarning, type sizeLine } from '@/lib/line-sizing.ts'
import {
  CONDUCTIVITY_CHOICES,
  gammaFor,
  insulationFor,
  recommendedGammaFor,
  type GroupingLayout,
  type InstallationMethod,
  type Insulation,
  type LineState,
  type TableKey,
} from '@/lib/line-state.ts'
import { INSTALLATION_SCENARIOS } from '@/lib/installation-config.ts'
import { GROUPING_LAYOUTS, METHODS } from '@/lib/cable-tables.ts'
import { fmt } from './line-format'

const METHOD_LABEL: Record<InstallationMethod, string> = {
  A1: 'A1 · tubo empotrado en pared aislante (conductores sueltos)',
  A2: 'A2 · tubo empotrado en pared aislante (cable multiconductor)',
  B1: 'B1 · tubo empotrado en obra o en superficie (conductores sueltos)',
  B2: 'B2 · tubo empotrado en obra o en superficie (cable multiconductor)',
  C: 'C · cable multiconductor sobre pared',
  E: 'E · cable multiconductor al aire',
  F: 'F · conductores sueltos al aire',
}

export function FieldRow({ htmlFor, text, tables, onOpenTables }: {
  htmlFor: string
  text: ReactNode
  tables?: TableKey[]
  onOpenTables?: (tables: TableKey[]) => void
}) {
  return (
    <span className="mb-1 flex items-center justify-between gap-2">
      <label htmlFor={htmlFor} className="label mb-0">{text}</label>
      {tables && onOpenTables && (
        <button
          type="button"
          className="flex items-center gap-1 rounded-md border border-line px-1.5 py-0.5 text-[11px] font-medium text-ink-faint transition-colors hover:border-brand-mark hover:text-brand"
          aria-label={`Ver ${tables.length > 1 ? 'tablas' : 'tabla'} ${tables.join(', ')}`}
          onClick={() => onOpenTables(tables)}
        >
          <Table2 className="size-3" /> {tables.join('·')}
        </button>
      )}
    </span>
  )
}

/**
 * Bloque de la instrucción. La LGA y la derivación se leen como las escribe el
 * REBT: primero la instalación (ITC-BT-14/15 §2) y después los cables (§3). El
 * sello del apartado vive en la misma línea del título, como los códigos P1–P5
 * de la previsión: no es un rótulo encima del encabezado.
 */
export function PanelSection({ id, title, clause, note, children }: {
  id: string
  title: string
  clause: string
  note?: ReactNode
  children: ReactNode
}) {
  return (
    <section aria-labelledby={id} className="mt-6 border-t border-line pt-5 first:mt-0 first:border-t-0 first:pt-0">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h4 id={id} className="text-xs font-semibold uppercase tracking-wide text-ink-muted">{title}</h4>
        <span className="rounded-control border border-line px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-ink-faint">{clause}</span>
      </div>
      {note != null && <p className="mt-1.5 text-xs leading-5 text-ink-faint">{note}</p>}
      <div className="mt-4">{children}</div>
    </section>
  )
}

export function NumberField({ id, label, value, suffix, step = 1, onChange, tables, onOpenTables }: {
  id: string
  label: ReactNode
  value: number
  suffix: string
  step?: number | string
  onChange: (value: number) => void
  tables?: TableKey[]
  onOpenTables?: (tables: TableKey[]) => void
}) {
  return (
    <div className="block">
      <FieldRow htmlFor={id} text={label} tables={tables} onOpenTables={onOpenTables} />
      <span className="relative block">
        <Input
          id={id}
          className="pr-20"
          type="number"
          min="0"
          step={step}
          value={Number.isFinite(value) ? value : 0}
          onChange={event => onChange(Number(event.target.value))}
        />
        <span className="pointer-events-none absolute right-3 top-1.5 text-xs text-ink-faint">{suffix}</span>
      </span>
    </div>
  )
}

/**
 * Calibre de la derivación: la serie normalizada de automáticos con el calibre
 * recomendado marcado y seleccionado mientras el campo guardado valga 0. Es el
 * mismo patrón de las secciones de conductor y de la conductividad: la
 * recomendación se conserva marcada aunque el proyecto elija otra, y elegirla
 * vuelve a guardar 0, que sigue queriendo decir «la del cálculo». Sin
 * recomendación el selector sólo ofrece la serie, sin romperse.
 */
export function ProtectionSelect({ id, ariaLabel, recommended, value, onChange }: {
  id: string
  /** Etiqueta accesible: el aparato y la derivación o vivienda que se edita. */
  ariaLabel: string
  /** Calibre que propone el cálculo; `null` cuando no hay ninguno. */
  recommended: number | null
  /** Calibre guardado: 0 significa «el recomendado». */
  value: number
  onChange: (value: number) => void
}) {
  const stored = Number.isFinite(value) && value > 0 ? value : 0
  const items = [
    ...(recommended == null
      ? [{ value: 'none', label: 'Sin recomendación' }]
      : [{ value: 'recommended', label: `${fmt(recommended)} A · recomendado` }]),
    // Un calibre guardado fuera de la serie no se puede ocultar: se lee tal cual,
    // como el valor del proyecto en los desplegables de sección y caída.
    ...(stored > 0 && !PROTECTION_SERIES.includes(stored)
      ? [{ value: String(stored), label: `${fmt(stored)} A · valor del proyecto` }]
      : []),
    ...PROTECTION_SERIES.map(rating => ({ value: String(rating), label: `${fmt(rating)} A` })),
  ]
  const selected = stored > 0 ? String(stored) : recommended == null ? 'none' : 'recommended'

  return (
    <Select
      items={items}
      value={selected}
      onValueChange={next => onChange(next == null || next === 'recommended' || next === 'none' ? 0 : Number(next))}
    >
      <SelectTrigger
        id={id}
        aria-label={ariaLabel}
        className="flex h-8 w-full min-w-0 items-center justify-between gap-1 rounded-control border border-line bg-transparent px-2 text-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring"
      >
        <SelectValue>{(state) => <span className="block truncate">{state.label}</span>}</SelectValue>
        <ChevronDown className="size-3.5 shrink-0 text-ink-faint" aria-hidden="true" />
      </SelectTrigger>
      <SelectContent className="max-h-72 w-[var(--anchor-width)] overflow-auto rounded-control border border-line bg-paper p-1 shadow-card">
        {items.map(item => (
          <SelectItem
            key={item.value}
            value={item.value}
            className="flex cursor-pointer items-center gap-2 rounded-control px-2 py-1 text-xs outline-none data-[highlighted]:bg-brand-soft data-[selected]:font-semibold"
          >
            <span>{item.label}</span>
            {item.value === 'recommended' ? (
              <span className="ml-auto flex items-center gap-1 text-[10px] uppercase tracking-wide text-ink-faint">
                <Check className="size-3" aria-hidden="true" />
                Recomendada
              </span>
            ) : (
              <SelectItemIndicator className="ml-auto">
                <Check className="size-3.5" aria-hidden="true" />
              </SelectItemIndicator>
            )}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

/**
 * Conductividad de la línea. La LGA informa el valor que fija la instrucción
 * (XLPE, 44). La derivación individual deja elegir entre los tres valores que
 * tabula el anexo 2, con el que recomienda el aislamiento marcado como tal: el
 * proyecto puede apartarse, pero el panel lo dice en vez de callarlo.
 */
export function ConductivityField({ idPrefix, state, role, onChange }: {
  idPrefix: string
  state: LineState
  role: 'lga' | 'di'
  onChange?: (patch: Partial<LineState>) => void
}) {
  const maxServiceTemperature = insulationFor(state, role) === 'XLPE' ? 90 : 70
  const applied = gammaFor(state, role)
  const recommended = recommendedGammaFor(state, role)
  const overridden = applied !== recommended

  if (role === 'lga' || onChange == null) {
    return (
      <div>
        <span className="label mb-1 block">Conductividad (<span className="label-symbol">γ</span>)</span>
        <p id={`${idPrefix}-gamma`} className="rounded-control border border-line bg-surface-muted px-3 py-2 text-sm tabular-nums">
          {fmt(applied)} m/(Ω·mm²)
        </p>
        <p className="mt-1 text-xs text-ink-faint">Cobre a {maxServiceTemperature} °C · Anexo 2 de la Guía del REBT</p>
      </div>
    )
  }

  return (
    <div>
      <label htmlFor={`${idPrefix}-gamma`} className="label mb-1 block">Conductividad (<span className="label-symbol">γ</span>)</label>
      <LineConductivitySelect
        id={`${idPrefix}-gamma`}
        role={role}
        value={state.gammaOverride ?? 0}
        recommended={recommended}
        choices={CONDUCTIVITY_CHOICES}
        onChange={value => onChange({ gammaOverride: value })}
      />
      <p className="mt-1 text-xs text-ink-faint">
        {overridden
          ? `Elegida a mano: el aislamiento recomienda ${fmt(recommended)} m/(Ω·mm²).`
          : `Cobre a ${maxServiceTemperature} °C · la que fija el aislamiento · Anexo 2 de la Guía del REBT`}
      </p>
    </div>
  )
}

/**
 * Potencia de una derivación generada. Pertenece a la previsión de cargas: se
 * muestra como dato, con el acceso directo a la pestaña que la posee, en vez de
 * un input que `syncDerivationPowers` pisaría en silencio.
 */
export function PowerFromForecastField({ value, powerUnit, onEdit }: { value: number; powerUnit: 'W' | 'kW'; onEdit?: () => void }) {
  return (
    <div className="block">
      <span className="label mb-1 block">Potencia prevista (P)</span>
      <p id="di-power" className="rounded-control border border-line bg-surface-muted px-3 py-2 text-sm tabular-nums">{formatPower(value, powerUnit)}</p>
      <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs leading-5 text-ink-faint">
        Origen: previsión de cargas.
        {onEdit && <Button type="button" variant="ghost" size="sm" className="h-auto px-2 py-0.5 text-xs" onClick={onEdit}>Editar en Previsión</Button>}
      </p>
    </div>
  )
}

function SelectField({ id, label, value, options, onChange, tables, onOpenTables }: {
  id: string
  label: ReactNode
  value: string
  options: { value: string; label: string }[]
  onChange: (value: string) => void
  tables?: TableKey[]
  onOpenTables?: (tables: TableKey[]) => void
}) {
  return (
    <div className="block">
      <FieldRow htmlFor={id} text={label} tables={tables} onOpenTables={onOpenTables} />
      <select
        id={id}
        className="h-8 w-full rounded-control border border-line bg-transparent px-2.5 text-sm text-ink-strong"
        value={value}
        onChange={event => onChange(event.target.value)}
      >
        {options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </div>
  )
}

/**
 * Caída máxima admisible de una línea, según la instrucción y el supuesto de
 * enlace. La LGA publica 0,5 % y 1 % (ITC-BT-14 §3); la derivación, 0,5 %, 1 %
 * y 1,5 % (ITC-BT-15 §3). Los valores salen del registro normativo, no de
 * literales, y un proyecto viejo conserva su valor como opción.
 */
const PERCENT_FORMAT = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 1 })

function dropOptions(role: 'lga' | 'di', current: number) {
  const pct = (number: number) => PERCENT_FORMAT.format(number)
  const options = INSTALLATION_SCENARIOS
    .map(scenario => ({ value: role === 'lga' ? scenario.lga : scenario.di, label: scenario.label }))
    .filter((entry): entry is { value: number; label: string } => entry.value != null)
    .map(entry => ({
      value: entry.value,
      label: `${pct(entry.value)} % · ${entry.label.charAt(0).toLowerCase()}${entry.label.slice(1)}`,
    }))

  if (!options.some(option => Math.abs(option.value - current) < 0.001)) {
    options.push({ value: current, label: `${pct(current)} % · valor del proyecto` })
  }

  return options.sort((a, b) => a.value - b.value)
}

/** Caída máxima admisible con su etiqueta y el Select de UI SDK. */
export function DropField({ id, role, value, recommended, onChange }: {
  id: string
  role: 'lga' | 'di'
  value: number
  recommended: number | null
  onChange: (value: number) => void
}) {
  return (
    <div className="block">
      <label htmlFor={id} className="label mb-1 block">Caída máxima admisible</label>
      <LineDropSelect id={id} role={role} value={value} options={dropOptions(role, value)} recommended={recommended} onChange={onChange} />
    </div>
  )
}

/**
 * Sección de fase de una línea (LGA o DI).
 *
 * Es el control que sobrevive a la consolidación: las cifras de la línea se leen
 * en la tarjeta del rail, pero la sección se puede fijar a mano sin salir del
 * panel. El desplegable deja siempre marcada la automática y ofrece todas las
 * secciones con intensidad admisible publicada; una que no cumple se muestra en
 * rojo con el motivo, sin ocultar el valor que el proyectista fijó.
 */
export function LineSectionField({ role, result, onChange }: {
  role: 'lga' | 'di'
  result: ReturnType<typeof sizeLine>
  onChange: (patch: Partial<LineState>) => void
}) {
  const instruction = role === 'lga' ? 'ITC-BT-14 §3' : 'ITC-BT-15 §3'
  const tint = role === 'lga' ? 'bg-tab-lga-soft' : 'bg-tab-di-soft'
  const selected = result.sectionOverride
  const warning = lineSectionWarning(result)
  // El desplegable ofrece todas las secciones con intensidad admisible
  // publicada, también las menores a la recomendada: elegirlas es una decisión
  // del proyectista y el aviso explica qué criterio deja de cumplirse.
  const sections = result.candidates.map(candidate => candidate.section)

  return (
    <div className="rounded-control border border-line bg-surface-muted/60 p-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 sm:max-w-md">
          <label htmlFor={`${role}-section`} className="label mb-1 block">Sección adoptada</label>
          <p className="text-xs leading-5 text-ink-faint">El cálculo adopta la menor que cumple mínimo, caída e intensidad admisible. Puedes fijar otra.</p>
        </div>
        <div className="w-full shrink-0 sm:w-52">
          <LineSectionSelect
            id={`${role}-section`}
            role={role}
            sections={sections}
            recommended={result.autoSection}
            selected={selected}
            invalid={result.overrideInvalidReason != null}
            tint={tint}
            onChange={section => onChange({ sectionOverride: section ?? 0 })}
          />
        </div>
      </div>
      <p id={`${role}-section-hint`} className="mt-2 text-xs leading-5 text-ink-faint">
        {selected == null
          ? `Mínimo ${fmt(result.minimumSection)} mm² · ${instruction}`
          : `Automática: ${result.autoSection == null ? 'sin sección' : `${fmt(result.autoSection)} mm²`} · mínimo ${fmt(result.minimumSection)} mm²`}
      </p>
      {warning != null && (
        <p role="alert" className="mt-1.5 flex items-start gap-1 text-xs font-semibold leading-5 text-danger">
          <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          {warning}
        </p>
      )}
    </div>
  )
}

/**
 * Instalación (ITC-BT-14 §2 e ITC-BT-15 §2): cómo discurre la línea y con qué
 * canalización. El tubo cierra el bloque porque su mínimo sale de la tabla 1,
 * que la instrucción publica al final del apartado.
 */
export function InstallationFields({ idPrefix, state, onChange, onOpenTables, role }: {
  idPrefix: string
  state: LineState
  onChange: (patch: Partial<LineState>) => void
  onOpenTables: (tables: TableKey[]) => void
  role: 'lga' | 'di'
}) {
  return (
    <>
      <SelectField
        id={`${idPrefix}-installation`}
        label="Tipo de instalación"
        value={state.installation}
        options={[
          { value: 'air', label: 'Al aire' },
          { value: 'buried', label: 'Enterrada bajo tubo' },
        ]}
        onChange={value => onChange({ installation: value as 'air' | 'buried' })}
        tables={role === 'lga' ? ['BT14-A', 'BT14-B'] : ['BT15-C', 'BT15-D', 'BT15-E']}
        onOpenTables={onOpenTables}
      />
      <SelectField
        id={`${idPrefix}-method`}
        label="Método de instalación"
        value={state.method}
        options={METHODS.map(method => ({ value: method, label: METHOD_LABEL[method] }))}
        onChange={value => onChange({ method: value as InstallationMethod })}
        tables={['A']}
        onOpenTables={onOpenTables}
      />
      <SelectField
        id={`${idPrefix}-layout`}
        label="Disposición de los circuitos"
        value={state.layout}
        options={[
          ...Object.entries(GROUPING_LAYOUTS).map(([value, entry]) => ({ value, label: entry.label })),
          { value: 'tubes-air', label: 'Tubos en contacto al aire' },
        ]}
        onChange={value => onChange({ layout: value as GroupingLayout })}
        tables={['E', 'G']}
        onOpenTables={onOpenTables}
      />
      <NumberField
        id={`${idPrefix}-circuits`}
        label="Circuitos agrupados"
        value={state.circuits}
        suffix="uds."
        onChange={value => onChange({ circuits: Math.max(1, Math.round(value)) })}
        tables={['E']}
        onOpenTables={onOpenTables}
      />
      <NumberField
        id={`${idPrefix}-layers`}
        label="Capas"
        value={state.layers}
        suffix="uds."
        onChange={value => onChange({ layers: Math.max(1, Math.round(value)) })}
        tables={['E', 'F', 'G', 'I']}
        onOpenTables={onOpenTables}
      />
      <NumberField
        id={`${idPrefix}-tubes`}
        label="Tubos en horizontal (contacto)"
        value={state.tubes}
        suffix="uds."
        onChange={value => onChange({ tubes: Math.max(1, Math.round(value)) })}
        tables={['G', 'H', 'I']}
        onOpenTables={onOpenTables}
      />
      <NumberField
        id={`${idPrefix}-tube`}
        label="Diámetro del tubo protector"
        value={state.tubeDiameter}
        suffix="mm"
        onChange={value => onChange({ tubeDiameter: value })}
        // La tabla 1 de la ITC-BT-14 (sección → neutro → tubo) sólo está
        // transcrita para la LGA; la derivación no inventa un mínimo de tabla.
        tables={role === 'lga' ? ['BT14-1'] : undefined}
        onOpenTables={onOpenTables}
      />
    </>
  )
}

/** Aislamiento de la LGA: la instrucción no deja elegirlo, así que se informa. */
export function LgaInsulationField() {
  return (
    <div>
      <span className="label mb-1 block">Aislamiento</span>
      <p className="rounded-control border border-line bg-surface-muted px-3 py-2 text-sm">XLPE / EPR · 90 °C · RZ1-K (AS)</p>
      <p className="mt-1 text-xs text-ink-faint">ITC-BT-14 §3 sólo admite RZ1-K o DZ1-K de 0,6/1 kV.</p>
    </div>
  )
}

export function InsulationField({ idPrefix, state, onChange, onOpenTables }: {
  idPrefix: string
  state: LineState
  onChange: (patch: Partial<LineState>) => void
  onOpenTables: (tables: TableKey[]) => void
}) {
  return (
    <SelectField
      id={`${idPrefix}-insulation`}
      label="Aislamiento"
      value={state.insulation}
      options={[
        { value: 'PVC', label: 'PVC · 70 °C' },
        { value: 'XLPE', label: 'XLPE / EPR · 90 °C' },
      ]}
      onChange={value => onChange({ insulation: value as Insulation })}
      tables={['A']}
      onOpenTables={onOpenTables}
    />
  )
}
