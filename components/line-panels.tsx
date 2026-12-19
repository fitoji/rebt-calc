'use client'

import { useMemo } from 'react'
import { ChevronLeft, ChevronRight, Table2, TriangleAlert } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { BoeLink, BOE_REBT, SourceNote } from '@/components/source-note'
import { CalculationSteps, type ExplanationStep } from '@/components/calculation-steps'
import { sizeLine } from '@/lib/line-sizing.ts'
import { lineInputFromState, nominalVoltageFor, type LineState, type TableKey } from '@/lib/line-state.ts'
import { formatPower, powerFieldValue, storePower } from '../lib/power-units.ts'
import { protectiveSection } from '@/lib/conductor-sections.ts'
import { explainLineCalculation } from '@/lib/calculation-explanations.ts'
import { INSTALLATION_SCENARIOS, limitsForInstallation, mismatchesLimit, type InstallationType } from '@/lib/installation-config.ts'
import type { ExplanationMode } from '@/lib/explanation-mode.ts'
import {
  ConductivityField,
  DropField,
  FieldRow,
  InstallationFields,
  InsulationField,
  LgaInsulationField,
  LineSectionField,
  NumberField,
  PanelSection,
  PowerFromForecastField,
  ProtectionSelect,
} from './line-fields'

/**
 * Sizing result for a line module. Shared by the panels, the JSON export and
 * the PDF so all three report the same numbers.
 */
export function computeLine(state: LineState, system: 'three-phase' | 'single-phase', role: 'lga' | 'di') {
  return sizeLine(lineInputFromState(state, system, role))
}

function formatLimit(value: number) { return `${value.toString().replace('.', ',')} %` }

function InstallationField({ value, limit, configured }: { value: InstallationType; limit: number | null; configured: number }) {
  const mismatch = mismatchesLimit(limit, configured)
  const label = INSTALLATION_SCENARIOS.find(scenario => scenario.id === value)?.label ?? 'Supuesto de enlace'

  return <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-control bg-surface-muted px-3 py-2">
    <span className="text-xs font-semibold text-ink-muted">Supuesto de enlace</span>
    <span className="text-xs font-medium">{label}</span>
    <span className="text-xs text-ink-faint">Se deriva de la centralización de contadores.</span>
    {limit == null
      ? <span className="text-xs text-ink-faint">Este supuesto no tiene línea general.</span>
      : mismatch && <span className="flex items-center gap-1 text-xs font-semibold text-warning-ink"><TriangleAlert className="size-3.5" aria-hidden="true" />El supuesto fija {formatLimit(limit)}</span>}
  </div>
}

export function LgaPanel({ state, onChange, onOpenTables, showSourceNotes = true, installationType, explanationMode = 'calculation', powerMode = 'auto', onPowerModeChange, loadTotal = 0, powerUnit = 'W' }: {
  state: LineState
  onChange: (patch: Partial<LineState>) => void
  onOpenTables: (tables?: TableKey[]) => void
  showSourceNotes?: boolean
  installationType: InstallationType
  explanationMode?: ExplanationMode
  powerMode?: 'auto' | 'manual'
  onPowerModeChange?: (mode: 'auto' | 'manual') => void
  loadTotal?: number
  powerUnit?: 'W' | 'kW'
}) {
  const result = useMemo(() => computeLine(state, 'three-phase', 'lga'), [state])
  const explanation = useMemo(() => explainLineCalculation(state, result, { system: 'three-phase', line: 'lga', powerUnit }), [state, result, powerUnit])
  const limits = limitsForInstallation(installationType)
  const didactic = explanationMode === 'didactic'

  return (
    <>
    <section className="min-w-0 rounded-card border border-line bg-paper p-5 shadow-card">
      <div className="mb-4 flex items-start justify-between gap-4">
        <h3 className="flex flex-wrap items-center gap-2 font-bold">
          <span aria-hidden="true" className="size-2 rounded-full bg-tab-lga" />
          Línea General de Alimentación
          <span className="rounded-control border border-line px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-ink-faint">Trifásica · 400 V</span>
        </h3>
        <Button type="button" variant="outline" size="sm" className="h-auto shrink-0 gap-2 px-3 py-1.5" onClick={() => onOpenTables()}>
          <Table2 data-icon="inline-start" /> Tablas
        </Button>
      </div>
      <InstallationField value={installationType} limit={limits.lga} configured={state.maxDropPercent} />

      <PanelSection
        id="lga-installation-title"
        title="Instalación"
        clause="ITC-BT-14 §2"
        note={didactic ? 'Los tubos se eligen en la tabla 1 según la sección del cable; el resto de canalizaciones debe permitir ampliar la sección un 100 %.' : undefined}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <InstallationFields idPrefix="lga" state={state} onChange={onChange} onOpenTables={onOpenTables} role="lga" />
        </div>
      </PanelSection>

      <PanelSection
        id="lga-cables-title"
        title="Cables"
        clause="ITC-BT-14 §3"
        note={<>
          Caída máxima: 0,5 % con contadores totalmente centralizados y 1 % con centralizaciones parciales.
          {didactic && ' La sección mínima es de 10 mm² de cobre; el neutro y el PE se derivan de la fase en lugar de escribirse.'}
        </>}
      >
        <LineSectionField role="lga" result={result} onChange={onChange} />
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-control bg-surface-muted px-3 py-2"><span className="text-xs font-semibold text-ink-muted">{powerMode === 'auto' ? `Potencia automática desde la previsión: ${formatPower(loadTotal, powerUnit)}` : 'Potencia manual'}</span>{onPowerModeChange && <Button type="button" variant="ghost" size="sm" className="h-auto px-2 py-1 text-xs" onClick={() => onPowerModeChange(powerMode === 'auto' ? 'manual' : 'auto')}>{powerMode === 'auto' ? 'Editar manual' : 'Volver a previsión'}</Button>}</div>
        {powerMode === 'manual' && (
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <NumberField id="lga-power" label="Potencia prevista (P)" value={powerFieldValue(state.powerW, powerUnit)} suffix={powerUnit} step={powerUnit === 'kW' ? '0.01' : '1'} onChange={value => onChange({ powerW: storePower(value, powerUnit) })} />
          </div>
        )}
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <NumberField id="lga-cosphi" label={<>Factor de potencia (cos <span className="label-symbol">φ</span>)</>} value={state.cosPhi} suffix="cos φ" step="0.01" onChange={value => onChange({ cosPhi: value })} />
          <NumberField id="lga-length" label="Longitud de la línea" value={state.lengthM} suffix="m" onChange={value => onChange({ lengthM: value })} />
          {/* El aislamiento fija la temperatura de servicio y, con ella, la
              conductividad: se leen juntos, en la misma fila. */}
          <LgaInsulationField />
          <ConductivityField idPrefix="lga" state={state} role="lga" />
          <DropField id="lga-drop" role="lga" value={state.maxDropPercent} recommended={limits.lga} onChange={value => onChange({ maxDropPercent: value })} />
          <NumberField id="lga-protection" label="Protección de la línea (In) · 0 = automática" value={state.protectionA} suffix="A" onChange={value => onChange({ protectionA: Math.max(0, value) })} />
        </div>
      </PanelSection>
      {showSourceNotes && <SourceNote label="ITC-BT-14 §3">ITC-BT-14 §3: caída máxima del 0,5 % con contadores totalmente centralizados y del 1 % con centralizaciones parciales; sección mínima de 10 mm² en cobre (16 mm² en aluminio) con independencia del número de fases; intensidad admisible según la tabla A (cobre) o B (aluminio) de la propia ITC-BT-14, que en las filas enterradas ya incluye el factor 0,8 de la ITC-BT-07, y la ITC-BT-19 cuando la combinación no está publicada. La instrucción sólo admite cable unipolar RZ1-K o DZ1-K (XLPE, 0,6/1 kV). <BoeLink href={BOE_REBT} label="RD 842/2002 · BOE-A-2002-18099" /></SourceNote>}
    </section>
    {explanationMode === 'didactic' && <CalculationSteps steps={explanation.steps as ExplanationStep[]} />}
    </>
  )
}

export function DiPanel({ state, onChange, onOpenTables, showSourceNotes = true, installationType, explanationMode = 'calculation', system = 'single-phase', editingLabel, deviceLabel = 'IGA', powerUnit = 'W', powerReadOnly = false, onEditPower, derivationIndex = -1, derivationCount = 0, onNavigateDerivation, recommendedProtection = null }: {
  state: LineState
  onChange: (patch: Partial<LineState>) => void
  onOpenTables: (tables?: TableKey[]) => void
  showSourceNotes?: boolean
  installationType: InstallationType
  explanationMode?: ExplanationMode
  system?: 'single-phase' | 'three-phase'
  editingLabel?: string
  /** Rótulo del calibre: «IGA» en una vivienda y «Interruptor general» en el resto. */
  deviceLabel?: string
  powerUnit?: 'W' | 'kW'
  /** La potencia viene de la previsión: se muestra como dato y no se escribe acá. */
  powerReadOnly?: boolean
  /** Acción para saltar a la previsión de cargas, donde la potencia sí se edita. */
  onEditPower?: () => void
  /** Posición de la derivación mostrada dentro de la lista, para las flechas. */
  derivationIndex?: number
  /** Cuántas derivaciones hay; con 0 no se muestran las flechas. */
  derivationCount?: number
  /** Navegación anterior/siguiente entre derivaciones, como en Cuadros. */
  onNavigateDerivation?: (delta: -1 | 1) => void
  /** Calibre recomendado de la derivación que se edita (0 guardado = este). */
  recommendedProtection?: number | null
}) {
  const result = useMemo(() => computeLine(state, system, 'di'), [state, system])
  const explanation = useMemo(() => explainLineCalculation(state, result, { system, line: 'di', powerUnit }), [state, result, system, powerUnit])
  const limits = limitsForInstallation(installationType)
  const didactic = explanationMode === 'didactic'

  const phase = result.finalSection
  const pe = phase == null ? state.peSection : protectiveSection(phase)

  return (
    <>
    <section className="min-w-0 rounded-card border border-line bg-paper p-5 shadow-card">
      <div className="mb-4 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <h3 className="flex flex-wrap items-center gap-2 font-bold">
              <span aria-hidden="true" className="size-2 rounded-full bg-tab-di" />
              Derivación Individual
              <span className="rounded-control border border-line px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-ink-faint">{system === 'three-phase' ? 'Trifásica' : 'Monofásica'} · {nominalVoltageFor(system)} V</span>
            </h3>
            {editingLabel && <span className="max-w-full truncate rounded-control bg-tab-di-soft px-2 py-0.5 text-xs font-semibold text-tab-di-ink" title={editingLabel}>Editando: {editingLabel}</span>}
            {derivationCount > 0 && onNavigateDerivation && (
              <div className="flex items-center gap-1" role="group" aria-label="Navegar entre derivaciones">
                <Button type="button" variant="outline" size="icon" className="size-8 shrink-0" aria-label="Derivación anterior" disabled={derivationIndex <= 0} onClick={() => onNavigateDerivation(-1)}><ChevronLeft aria-hidden="true" /></Button>
                <Button type="button" variant="outline" size="icon" className="size-8 shrink-0" aria-label="Derivación siguiente" disabled={derivationIndex >= derivationCount - 1} onClick={() => onNavigateDerivation(1)}><ChevronRight aria-hidden="true" /></Button>
              </div>
            )}
          </div>
        </div>
        <Button type="button" variant="outline" size="sm" className="h-auto shrink-0 gap-2 px-3 py-1.5" onClick={() => onOpenTables()}>
          <Table2 data-icon="inline-start" /> Tablas
        </Button>
      </div>
      <InstallationField value={installationType} limit={limits.di} configured={state.maxDropPercent} />

      <PanelSection
        id="di-installation-title"
        title="Instalación"
        clause="ITC-BT-15 §2"
        note={didactic ? 'El tubo de la derivación no baja de 32 mm de diámetro exterior y la canalización debe permitir ampliar la sección un 100 %.' : undefined}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <InstallationFields idPrefix="di" state={state} onChange={onChange} onOpenTables={onOpenTables} role="di" />
        </div>
      </PanelSection>

      <PanelSection
        id="di-cables-title"
        title="Cables"
        clause="ITC-BT-15 §3"
        note={<>
          Caída máxima: 0,5 % con contadores en más de un lugar, 1 % con contadores totalmente concentrados y 1,5 % en suministros de un único usuario sin LGA.
          {didactic && ' La sección mínima es de 6 mm² y el hilo de mando de 1,5 mm².'}
        </>}
      >
        <LineSectionField role="di" result={result} onChange={onChange} />
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {powerReadOnly
            ? <PowerFromForecastField value={state.powerW} powerUnit={powerUnit} onEdit={onEditPower} />
            : <NumberField id="di-power" label="Potencia prevista (P)" value={powerFieldValue(state.powerW, powerUnit)} suffix={powerUnit} step={powerUnit === 'kW' ? '0.01' : '1'} onChange={value => onChange({ powerW: storePower(value, powerUnit) })} />}
          {/* El calibre de la DI se elige junto a la potencia prevista: el
              desplegable de la serie normalizada muestra el recomendado y guarda
              0 al elegirlo, que es el valor de siempre. */}
          <div className="block">
            <FieldRow htmlFor="di-protection" text={deviceLabel} />
            <ProtectionSelect
              id="di-protection"
              ariaLabel={editingLabel ? `${deviceLabel} · ${editingLabel}` : deviceLabel}
              recommended={recommendedProtection ?? null}
              value={state.protectionA}
              onChange={value => onChange({ protectionA: value })}
            />
          </div>
          <NumberField id="di-cosphi" label={<>Factor de potencia (cos <span className="label-symbol">φ</span>)</>} value={state.cosPhi} suffix="cos φ" step="0.01" onChange={value => onChange({ cosPhi: value })} />
          <NumberField id="di-length" label="Longitud de la línea" value={state.lengthM} suffix="m" onChange={value => onChange({ lengthM: value })} />
          <DropField id="di-drop" role="di" value={state.maxDropPercent} recommended={limits.di} onChange={value => onChange({ maxDropPercent: value })} />
          {/* El aislamiento fija la temperatura de servicio y, con ella, la
              conductividad: se leen juntos, en la misma fila. */}
          <InsulationField idPrefix="di" state={state} onChange={onChange} onOpenTables={onOpenTables} />
          <ConductivityField idPrefix="di" state={state} role="di" onChange={onChange} />
          <NumberField id="di-neutral" label="Neutro" value={phase ?? state.neutralSection} suffix="mm²" onChange={value => onChange({ neutralSection: value })} />
          <NumberField id="di-pe" label="Conductor de protección (PE)" value={pe} suffix="mm²" onChange={value => onChange({ peSection: value })} />
          <NumberField id="di-control" label="Hilo de mando" value={state.controlSection} suffix="mm²" step="0.1" onChange={value => onChange({ controlSection: value })} />
        </div>
      </PanelSection>
      {showSourceNotes && <SourceNote label="ITC-BT-15 §3">ITC-BT-15 §3: caída máxima del 0,5 % con contadores concentrados en más de un lugar, del 1 % con contadores totalmente concentrados y del 1,5 % en suministros de un único usuario sin línea general; sección mínima de 6 mm² en cobre y 1,5 mm² para el hilo de mando, igual en monofásico y en trifásico; intensidad admisible según las tablas C, D y E de la propia ITC-BT-15 (E es el cable multiconductor que la instrucción pide en enterrado) y la ITC-BT-19 cuando la combinación no está publicada. <BoeLink href={BOE_REBT} label="RD 842/2002 · BOE-A-2002-18099" /></SourceNote>}
    </section>
    {explanationMode === 'didactic' && <CalculationSteps steps={explanation.steps as ExplanationStep[]} />}
    </>
  )
}
