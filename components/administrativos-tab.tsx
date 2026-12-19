'use client'

import { AdministrativePanel } from '@/components/administrative-panel'
import { InteriorAdministrativeCard } from '@/components/interior-administrative-card'
import type { ProjectInfo } from '@/components/project-info-dialog'
import type { InteriorAdministrative, InteriorDwelling } from '../lib/interior-panel-inputs.ts'

export type AdministrativosTabProps = {
  projectInfo: ProjectInfo
  updateProjectInfo: (key: keyof ProjectInfo, value: string) => void
  dwellings: InteriorDwelling[]
  selectedId: string | null
  onSelectDwelling: (id: string) => void
  onChangeAdministrative: (id: string, patch: Partial<InteriorAdministrative>) => void
  powerUnit: 'W' | 'kW'
  onViewElec3: (dwellingId: string) => void
  onOpenTables: () => void
}

export function AdministrativosTab({
  projectInfo, updateProjectInfo, dwellings, selectedId, onSelectDwelling, onChangeAdministrative,
  powerUnit, onViewElec3, onOpenTables,
}: AdministrativosTabProps) {
  return (
    <>
      <AdministrativePanel info={projectInfo} onChange={updateProjectInfo} />
      {/* Los datos de cada instalación van después de la cabecera del documento
          (A4) y se navegan por su propia vivienda (A1). */}
      <InteriorAdministrativeCard dwellings={dwellings} selectedId={selectedId} onSelect={onSelectDwelling} onChange={onChangeAdministrative} powerUnit={powerUnit} projectTitular={projectInfo.titularName ?? ''} onViewElec3={onViewElec3} onOpenTables={onOpenTables} />
    </>
  )
}
