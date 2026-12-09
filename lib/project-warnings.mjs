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

/**
 * @typedef {object} ProjectIssue
 * @property {string} code código estable de la regla, no del texto
 * @property {'error' | 'warning' | 'info'} severity
 * @property {string} message
 * @property {string} source referencia normativa o módulo
 * @property {string} targetTab pestaña donde se resuelve
 * @property {string} [subject] elemento afectado, cuando aplica
 */

/** Construye un aviso con los valores por defecto del sistema. */
export function issue({ code, message, source, targetTab = 'cargas', severity = 'warning', subject, elementId }) {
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
function items(value) {
  return Array.isArray(value)
    ? value.filter(item => item != null && typeof item === 'object'
      && typeof item.code === 'string' && item.code.length > 0
      && typeof item.message === 'string' && item.message.trim().length > 0)
    : []
}

/**
 * Une los avisos estructurados de los módulos. El código de regla —no el texto—
 * decide qué avisos son el mismo: así dos cifras distintas del mismo problema
 * no cuentan dos veces.
 *
 * @param {{
 *   projectIssues?: ProjectIssue[],
 *   housingIssues?: ProjectIssue[],
 *   meterIssues?: ProjectIssue[],
 *   lineIssues?: ProjectIssue[],
 * }} [sources]
 * @returns {ProjectIssue[]}
 */
export function collectProjectIssues({
  projectIssues = [],
  housingIssues = [],
  meterIssues = [],
  lineIssues = [],
} = {}) {
  const seen = new Set()
  const collected = []

  for (const candidate of [...items(projectIssues), ...items(housingIssues), ...items(meterIssues), ...items(lineIssues)]) {
    const key = `${candidate.code}|${candidate.subject ?? ''}`
    if (seen.has(key)) continue
    seen.add(key)
    collected.push(candidate)
  }

  return collected
}
