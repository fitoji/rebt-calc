import { formatGroupComparison } from './documentation-format.ts'
import type { PowerUnit } from './power-units.ts'
import { classifyDocumentation, documentKindLabel } from './project-documentation.ts'
import type {
  Documentation,
  DocumentationClassification,
  DocumentationVerdict,
  GarageInput,
  LocalType,
} from './project-documentation.ts'

/** Los datos de la previsión y del bloque documental que decide el documento. */
export interface DocumentationSummaryInput {
  totalW: number
  homes: number
  localPowers: number[]
  localTypes: LocalType[]
  garages: GarageInput[]
  parking: number
  irvePowerW: number
  cgpCount: number
  hasLiftingMachines: boolean
  documentation: Documentation
  powerUnit: PowerUnit
}

/** Una fila aplicable del cuadro de ITC-BT-04 §3.1, lista para el resumen. */
export interface DocumentationSummaryRow {
  id: string
  title: string
  comparison: string
  requiresProject: boolean
  deciding: boolean
}

export interface DocumentationSummary {
  classification: DocumentationClassification
  documentKind: DocumentationVerdict
  documentKindText: 'PROYECTO' | 'MEMORIA TÉCNICA'
  rows: DocumentationSummaryRow[]
  reason: string | null
}

/**
 * Clasifica la documentación y arma la vista que lee el resumen: el veredicto,
 * las filas aplicables con su comparación en la unidad activa y el título del
 * primer grupo que decide. Es una función pura, llamada sin hook después del
 * return temprano del componente: el número de hooks no puede cambiar entre el
 * render de carga y el final.
 */
export function summarizeDocumentation(input: DocumentationSummaryInput): DocumentationSummary {
  const documentationClassification = classifyDocumentation({
    totalW: input.totalW,
    homes: input.homes,
    localPowers: input.localPowers,
    localTypes: input.localTypes,
    garages: input.garages,
    parking: input.parking,
    irvePowerW: input.irvePowerW,
    cgpCount: input.cgpCount,
    hasLiftingMachines: input.hasLiftingMachines,
    documentation: input.documentation,
  })
  const documentKind = documentationClassification.verdict
  const DOCUMENT_KIND = documentKindLabel(documentKind)

  // El resumen lee la clasificación ya calculada; no vuelve a decidir umbrales.
  const decidingGroupIds = new Set(documentationClassification.decidingGroups)
  const rows = documentationClassification.groups
    .filter(group => group.applies)
    .map(group => ({
      id: group.id,
      title: group.title,
      comparison: formatGroupComparison(group, input.powerUnit),
      requiresProject: group.requiresProject,
      deciding: decidingGroupIds.has(group.id),
    }))
  const reason = documentationClassification.decidingGroups.length > 0
    ? documentationClassification.groups.find(group => group.id === documentationClassification.decidingGroups[0])?.title ?? null
    : null

  return {
    classification: documentationClassification,
    documentKind,
    documentKindText: DOCUMENT_KIND,
    rows,
    reason,
  }
}
