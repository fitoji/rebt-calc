'use client'

import { Plus } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { DiPanel } from '@/components/line-modules'
import { DERIVATION_LABELS } from '../lib/load-report-pdf.ts'
import { deviceLabelFor } from '../lib/project-model.ts'
import { fmt } from '../lib/number-format.ts'
import type { InstallationType } from '../lib/installation-config.ts'
import type { ExplanationMode } from '../lib/explanation-mode.ts'
import type { LineState, TableKey } from '../lib/line-state.ts'
import type { CalculatedDerivation, ProjectSummary } from '../lib/project-model.ts'
import type { PersistedDerivation as Derivation } from '@/components/use-project-persistence'

export type DiTabProps = {
  generateDerivations: () => void
  derivations: Derivation[]
  calculatedDerivations: CalculatedDerivation[]
  selectedDerivationId: string | null
  setSelectedDerivationId: (id: string) => void
  power: (watts: number) => string
  updateDerivation: (id: string, patch: Partial<Derivation>) => void
  projectSummary: ProjectSummary
  selectedDerivation: Derivation | null
  selectedState: LineState
  updateSelectedDerivation: (patch: Partial<LineState>) => void
  openLineTables: (tables?: TableKey[]) => void
  showSourceNotes: boolean
  installationType: InstallationType
  explanationMode: ExplanationMode
  selectedSystem: 'single-phase' | 'three-phase'
  powerUnit: 'W' | 'kW'
  onEditPower: () => void
  selectedDerivationIndex: number
  navigateDerivation: (delta: -1 | 1) => void
  diRecommendedProtection: number | null
}

export function DiTab({
  generateDerivations, derivations, calculatedDerivations, selectedDerivationId, setSelectedDerivationId,
  power, updateDerivation, projectSummary, selectedDerivation, selectedState, updateSelectedDerivation,
  openLineTables, showSourceNotes, installationType, explanationMode, selectedSystem, powerUnit,
  onEditPower, selectedDerivationIndex, navigateDerivation, diRecommendedProtection,
}: DiTabProps) {
  return (
    <>
      <section className="mb-6 rounded-card border border-line bg-paper p-5 shadow-card">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h3 className="flex items-center gap-2 font-bold"><span aria-hidden="true" className="size-2 rounded-full bg-tab-di" />Derivaciones del proyecto</h3>
            <p className="mt-1 text-sm text-ink-faint">Una DI por consumidor. Se generan desde la previsión y se dimensionan con su propia potencia.</p>
          </div>
          <Button type="button" variant="outline" className="h-auto gap-2 rounded-control px-4 py-3 font-semibold" onClick={generateDerivations}><Plus data-icon="inline-start" /> Generar desde previsión</Button>
        </div>
        {calculatedDerivations.length === 0 ? (
          <p className="py-4 text-sm text-ink-faint">Todavía no hay derivaciones. Generarlas desde la previsión para ver la lista.</p>
        ) : (
          <>
            <div className="overflow-x-auto">
              <Table className="text-xs">
                <TableHeader>
                  <TableRow className="border-b border-line text-left text-ink-faint">
                    <TableHead className="pb-2">Tipo</TableHead>
                    <TableHead className="pb-2">Elemento</TableHead>
                    <TableHead className="pb-2">Sistema</TableHead>
                    <TableHead className="pb-2 text-right">Potencia</TableHead>
                    <TableHead className="pb-2">Longitud</TableHead>
                    <TableHead className="pb-2 text-right">Sección</TableHead>
                    <TableHead className="pb-2 text-right">Caída</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {calculatedDerivations.map(derivation => (
                    <TableRow key={derivation.id} className={`cursor-pointer border-b border-line-soft ${selectedDerivationId === derivation.id ? 'bg-brand-soft' : ''}`} onClick={() => setSelectedDerivationId(derivation.id)}>
                      <TableCell className="py-2">{DERIVATION_LABELS[derivation.kind]}</TableCell>
                      <TableCell className="py-2 font-medium"><Button type="button" variant="link" aria-pressed={selectedDerivationId === derivation.id} className="h-auto whitespace-normal p-0 text-left font-medium text-ink underline-offset-4 hover:underline" onClick={() => setSelectedDerivationId(derivation.id)}>{derivation.label}</Button></TableCell>
                      <TableCell className="py-2">{derivation.system === 'three-phase' ? 'Trifásica' : 'Monofásica'}</TableCell>
                      <TableCell className="py-2 text-right tabular-nums">{power(derivation.powerW)}</TableCell>
                      <TableCell className="py-2"><Input aria-label={`Longitud · ${derivation.label}`} className="w-20" type="number" min="0" value={derivation.lengthM} onChange={event => updateDerivation(derivation.id, { lengthM: Math.max(0, Number(event.target.value)) })} /></TableCell>
                      <TableCell className="py-2 text-right tabular-nums">{(derivation.result.effectiveSection ?? derivation.result.finalSection) == null ? '—' : `${fmt(derivation.result.effectiveSection ?? derivation.result.finalSection)} mm²`}</TableCell>
                      <TableCell className="py-2 text-right tabular-nums">{derivation.result.dropPercent == null ? '—' : `${fmt(derivation.result.dropPercent, 2)} %`}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <p className="mt-3 text-xs text-ink-faint">{projectSummary.derivationCount} derivaciones · {power(projectSummary.derivationPower)} instalados. La LGA se calcula aparte con la simultaneidad del edificio.</p>
            {projectSummary.warnings.length > 0 && (
              <div role="status" aria-live="polite" className="mt-3 rounded-lg bg-warning-soft p-3 text-xs leading-5 text-warning-ink">
                <p className="mb-1 font-semibold">Revisá estos puntos</p>
                <ul className="list-disc space-y-1 pl-4">
                  {projectSummary.warnings.map(warning => <li key={warning}>{warning}</li>)}
                </ul>
              </div>
            )}
          </>
        )}
      </section>
      <DiPanel state={selectedState} onChange={updateSelectedDerivation} onOpenTables={openLineTables} showSourceNotes={showSourceNotes} installationType={installationType} explanationMode={explanationMode} system={selectedSystem} editingLabel={selectedDerivation?.label} deviceLabel={selectedDerivation == null ? 'IGA' : deviceLabelFor(selectedDerivation.kind)} powerUnit={powerUnit} powerReadOnly={selectedDerivation != null && selectedDerivation.sourceKey != null} onEditPower={onEditPower} derivationIndex={selectedDerivationIndex} derivationCount={derivations.length} onNavigateDerivation={navigateDerivation} recommendedProtection={diRecommendedProtection} />
    </>
  )
}
