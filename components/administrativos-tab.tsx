'use client'

import { AdministrativeCroquisCard } from '@/components/administrative-croquis-card'
import { AdministrativePanel } from '@/components/administrative-panel'
import { InteriorAdministrativeCard } from '@/components/interior-administrative-card'
import type { ProjectInfo } from '@/components/project-info-dialog'
import type { CroquisInputs } from '../lib/croquis.ts'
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
  /** Datos del proyecto mapeados a `CroquisInputs` para la card del croquis (plan 011 §7 C3). */
  croquisInputs: CroquisInputs
}

export function AdministrativosTab({
  projectInfo, updateProjectInfo, dwellings, selectedId, onSelectDwelling, onChangeAdministrative,
  powerUnit, onViewElec3, onOpenTables, croquisInputs,
}: AdministrativosTabProps) {
  return (
    <div className="flex min-w-0 flex-col gap-6">
      <AdministrativePanel info={projectInfo} onChange={updateProjectInfo} />
      {/* Los datos de cada instalación van después de la cabecera del documento
          (A4) y se navegan por su propia vivienda (A1). */}
      <InteriorAdministrativeCard dwellings={dwellings} selectedId={selectedId} onSelect={onSelectDwelling} onChange={onChangeAdministrative} powerUnit={powerUnit} projectTitular={projectInfo.titularName ?? ''} onViewElec3={onViewElec3} onOpenTables={onOpenTables} />
      {/* Croquis del proyecto (plan 011 §7 C3): elevación orientativa sólo en pantalla (D2/S3). */}
      <AdministrativeCroquisCard inputs={croquisInputs} />
    </div>
  )
}
