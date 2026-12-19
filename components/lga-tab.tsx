'use client'

import { MeterCenterCard, type MeterCenterState } from '@/components/meter-center-card'
import { LgaPanel } from '@/components/line-modules'
import type { MeterCenterEvaluation } from '../lib/meter-center.ts'
import type { ExplanationDocument } from '../lib/calculation-explanations.ts'
import type { ExplanationMode } from '../lib/explanation-mode.ts'
import type { InstallationType } from '../lib/installation-config.ts'
import type { LineState, TableKey } from '../lib/line-state.ts'

export type LgaTabProps = {
  meterCenter: MeterCenterState
  updateMeterCenter: (patch: Partial<MeterCenterState>) => void
  suggestedMeters: number
  meterEvaluation: MeterCenterEvaluation
  meterExplanation: ExplanationDocument
  explanationMode: ExplanationMode
  showSourceNotes: boolean
  allowIndividual: boolean
  installationType: InstallationType
  lga: LineState
  updateLga: (patch: Partial<LineState>) => void
  openLineTables: (tables?: TableKey[]) => void
  lgaPowerMode: 'auto' | 'manual'
  changeLgaPowerMode: (mode: 'auto' | 'manual') => void
  loadTotal: number
  powerUnit: 'W' | 'kW'
}

export function LgaTab({
  meterCenter, updateMeterCenter, suggestedMeters, meterEvaluation, meterExplanation, explanationMode,
  showSourceNotes, allowIndividual, installationType, lga, updateLga, openLineTables, lgaPowerMode,
  changeLgaPowerMode, loadTotal, powerUnit,
}: LgaTabProps) {
  return (
    <>
      <MeterCenterCard center={meterCenter} onChange={updateMeterCenter} suggestedMeters={suggestedMeters} evaluation={meterEvaluation} explanation={meterExplanation} explanationMode={explanationMode} showSourceNotes={showSourceNotes} allowIndividual={allowIndividual} />
      {installationType === 'single-user'
        ? <p className="mt-6 rounded-card border border-line bg-brand-soft p-4 text-sm leading-6 text-brand-ink"><b>Único usuario sin línea general.</b> La medida es individual: no hay LGA. El supuesto y la centralización se gestionan en la card de arriba.</p>
        : <LgaPanel state={lga} onChange={updateLga} onOpenTables={openLineTables} showSourceNotes={showSourceNotes} installationType={installationType} explanationMode={explanationMode} powerMode={lgaPowerMode} onPowerModeChange={changeLgaPowerMode} loadTotal={loadTotal} powerUnit={powerUnit} />}
    </>
  )
}
