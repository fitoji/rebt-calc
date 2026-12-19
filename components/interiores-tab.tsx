'use client'

import { InteriorPanel } from '@/components/interior-panel'
import { InteriorCircuitsPanel, type CircuitRow, type CircuitSupply } from '@/components/interior-circuits-panel'
import type { InteriorConductor } from '../lib/interior-conductors.ts'
import type { InteriorDwelling, InteriorInputsState } from '../lib/interior-panel-inputs.ts'
import type { ExplanationMode } from '../lib/explanation-mode.ts'
import type { TableKey } from '../lib/line-state.ts'

export type InterioresTabProps = {
  dwellings: InteriorDwelling[]
  selectedId: string | null
  onSelectDwelling: (id: string) => void
  onChangeInterior: (id: string, patch: Partial<InteriorInputsState>) => void
  onChangeIga: (id: string, value: number) => void
  onViewElec3: (dwellingId: string) => void
  onViewElec2: (dwellingId: string) => void
  interiorConductor: InteriorConductor
  onInteriorConductorChange: (value: InteriorConductor) => void
  openReferenceTable: (key: TableKey) => void
  powerUnit: 'W' | 'kW'
  hasIrve: boolean
  explanationMode: ExplanationMode
  showSourceNotes: boolean
  supplies: CircuitSupply[]
  selectedSupplyId: string | null
  onSelectSupply: (id: string) => void
  onChangeCircuits: (id: string, circuits: CircuitRow[]) => void
}

export function InterioresTab({
  dwellings, selectedId, onSelectDwelling, onChangeInterior, onChangeIga, onViewElec3, onViewElec2,
  interiorConductor, onInteriorConductorChange, openReferenceTable, powerUnit, hasIrve, explanationMode,
  showSourceNotes, supplies, selectedSupplyId, onSelectSupply, onChangeCircuits,
}: InterioresTabProps) {
  return (
    <div className="flex flex-col gap-6">
      <InteriorPanel dwellings={dwellings} selectedId={selectedId} onSelect={onSelectDwelling} onChange={onChangeInterior} onChangeIga={onChangeIga} onViewElec3={onViewElec3} onViewElec2={onViewElec2} interiorConductor={interiorConductor} onInteriorConductorChange={onInteriorConductorChange} onOpenConductorTable={() => openReferenceTable('BT26')} powerUnit={powerUnit} hasIrve={hasIrve} explanationMode={explanationMode} showSourceNotes={showSourceNotes} onOpenTables={() => openReferenceTable('T25-A')} />
      <InteriorCircuitsPanel supplies={supplies} selectedId={selectedSupplyId} onSelect={onSelectSupply} onChange={onChangeCircuits} powerUnit={powerUnit} explanationMode={explanationMode} showSourceNotes={showSourceNotes} />
    </div>
  )
}
