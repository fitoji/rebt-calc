'use client'

import type { ProjectInfo } from '@/components/project-info-dialog'
import type { LoadForecastResult } from '../lib/load-forecast.ts'
import type { InstallationType } from '../lib/installation-config.ts'
import type { LineState } from '../lib/line-state.ts'
import type { ProjectIssue } from '../lib/project-warnings.ts'
import type { DocumentationSummaryRow } from '../lib/documentation-summary.ts'
import type { CalculatedDerivation, ProjectSummary } from '../lib/project-model.ts'
import { diDeviceColumnLabel } from '../lib/project-model.ts'
import { fmt } from '../lib/number-format.ts'
import { ProjectSummary as ProjectSummaryView } from '@/components/project-summary'
import type { computeLine } from './line-modules'

export type ResumenTabProps = {
  projectInfo: ProjectInfo
  power: (watts: number) => string
  result: LoadForecastResult
  installationType: InstallationType
  lga: LineState
  lgaPrintedSection: number | null
  lgaResult: ReturnType<typeof computeLine>
  project: { summary: ProjectSummary }
  calculatedDerivations: CalculatedDerivation[]
  allIssues: ProjectIssue[]
  onNavigateTab: (tab: string) => void
  documentKind: string
  documentReason: string | null
  documentationRows: DocumentationSummaryRow[]
  declaredCriteria: { label: string; value: string }[]
  onGenerateDerivations: () => void
}

export function ResumenTab({
  projectInfo, power, result, installationType, lga, lgaPrintedSection, lgaResult, project,
  calculatedDerivations, allIssues, onNavigateTab, documentKind, documentReason, documentationRows,
  declaredCriteria, onGenerateDerivations,
}: ResumenTabProps) {
  return (
    <ProjectSummaryView
      projectTitle={projectInfo.titularName?.trim() || projectInfo.workAddress?.trim() || 'Proyecto de ejemplo'}
      power={power}
      totalW={result.total}
      loads={[
        { code: 'P1', label: 'Viviendas', watts: result.p1, color: 'var(--kind-dwelling)' },
        { code: 'P2', label: 'Servicios', watts: result.p2, color: 'var(--kind-common)' },
        { code: 'P3', label: 'Locales', watts: result.p3, color: 'var(--kind-local)' },
        { code: 'P4 + P5', label: 'Otros', watts: result.p4 + result.p5, color: 'var(--kind-garage)' },
      ]}
      cs={result.cs}
      hasLga={installationType !== 'single-user'}
      lgaSectionText={lgaPrintedSection == null ? '—' : `${fmt(lgaPrintedSection)} mm²`}
      lgaLengthM={lga.lengthM}
      lgaDropText={lgaResult.dropPercent == null ? '—' : `${fmt(lgaResult.dropPercent, 2)} %`}
      derivationCount={project.summary.derivationCount}
      deviceLabel={diDeviceColumnLabel(calculatedDerivations)}
      derivations={calculatedDerivations.slice(0, 4).map(derivation => ({
        label: derivation.label,
        section: (derivation.result.effectiveSection ?? derivation.result.finalSection) == null
          ? '—'
          : `${fmt(derivation.result.effectiveSection ?? derivation.result.finalSection)} mm²`,
        drop: derivation.result.dropPercent == null ? '—' : `${fmt(derivation.result.dropPercent, 2)} %`,
        protection: !derivation.protectionA ? '—' : `${fmt(derivation.protectionA)} A`,
      }))}
      issues={allIssues}
      onNavigateTab={onNavigateTab}
      documentKind={documentKind}
      documentReason={documentReason}
      documentationRows={documentationRows}
      declaredCriteria={declaredCriteria}
      onGenerateDerivations={onGenerateDerivations}
    />
  )
}
