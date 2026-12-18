/**
 * Avisos del proyecto para la vista de conjunto.
 *
 * No vuelve a decidir ninguna regla: une los avisos que ya produjeron los
 * módulos —previsión, contadores, LGA y derivaciones— y quita los repetidos.
 * Cada módulo sigue mostrando los suyos en su propia pestaña; esta lista sólo
 * da la cifra y el detalle que el resumen necesita.
 *
 * Cada aviso lleva código estable, gravedad, origen y pestaña de destino, así
 * que el código de regla —no el texto— decide cuáles avisos se repiten.
 */

export type ProjectIssueSeverity = 'error' | 'warning' | 'info'

export interface ProjectIssue {
  /** Código estable de la regla, no del texto. */
  code: string
  severity: ProjectIssueSeverity
  message: string
  /** Referencia normativa o módulo. */
  source: string
  /** Pestaña donde se resuelve. */
  targetTab: string
  /** Elemento afectado, cuando aplica. */
  subject?: string
  /** Elemento del proyecto que lo causó; el unifilar lo usa para marcar el nodo. */
  elementId?: string
}

export interface ProjectIssueInput {
  code: string
  message: string
  source: string
  targetTab?: string
  severity?: ProjectIssueSeverity
  subject?: string
  elementId?: string
}

/** Construye un aviso con los valores por defecto del sistema. */
export function issue({ code, message, source, targetTab = 'cargas', severity = 'warning', subject, elementId }: ProjectIssueInput): ProjectIssue {
  return {
    code,
    severity,
    message,
    source,
    targetTab,
    ...(subject == null ? {} : { subject }),
    // Elemento del proyecto que causó el aviso: el esquema unifilar lo usa para
    // marcar el nodo culpable en vez de adivinar por el texto.
    ...(elementId == null ? {} : { elementId }),
  }
}

/** Avisos estructurados válidos: con código y mensaje, que no esté vacío. */
function isIssue(item: unknown): item is ProjectIssue {
  if (item == null || typeof item !== 'object') return false
  const candidate = item as Partial<ProjectIssue>
  return typeof candidate.code === 'string' && candidate.code.length > 0
    && typeof candidate.message === 'string' && candidate.message.trim().length > 0
}

function items(value: unknown): ProjectIssue[] {
  return Array.isArray(value) ? value.filter(isIssue) : []
}

export interface ProjectIssueSources {
  projectIssues?: ProjectIssue[]
  housingIssues?: ProjectIssue[]
  meterIssues?: ProjectIssue[]
  lineIssues?: ProjectIssue[]
}

/**
 * Une los avisos estructurados de los módulos. El código de regla —no el texto—
 * decide qué avisos son el mismo: así dos cifras distintas del mismo problema
 * no cuentan dos veces.
 */
export function collectProjectIssues({
  projectIssues = [],
  housingIssues = [],
  meterIssues = [],
  lineIssues = [],
}: ProjectIssueSources = {}): ProjectIssue[] {
  const seen = new Set<string>()
  const collected: ProjectIssue[] = []

  for (const candidate of [...items(projectIssues), ...items(housingIssues), ...items(meterIssues), ...items(lineIssues)]) {
    const key = `${candidate.code}|${candidate.subject ?? ''}`
    if (seen.has(key)) continue
    seen.add(key)
    collected.push(candidate)
  }

  return collected
}
