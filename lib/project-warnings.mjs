/**
 * Avisos del proyecto para la vista de conjunto.
 *
 * No vuelve a decidir ninguna regla: une los avisos que ya produjeron los
 * módulos —previsión, contadores, LGA y derivaciones— y quita los repetidos.
 * Cada módulo sigue mostrando los suyos en su propia pestaña; esta lista sólo
 * da la cifra y el detalle que el resumen necesita.
 */

/** Sólo texto no vacío: un módulo sin avisos no añade nada. */
function texts(value) {
  return Array.isArray(value)
    ? value.filter(item => typeof item === 'string' && item.trim().length > 0)
    : []
}

/**
 * @param {{
 *   projectWarnings?: string[],
 *   housingWarnings?: string[],
 *   meterProblems?: string[],
 *   lineProblems?: string[],
 * }} [sources]
 * @returns {string[]} avisos únicos, en orden de módulo
 */
export function collectProjectWarnings({
  projectWarnings = [],
  housingWarnings = [],
  meterProblems = [],
  lineProblems = [],
} = {}) {
  const seen = new Set()
  const collected = []

  for (const text of [
    ...texts(projectWarnings),
    ...texts(housingWarnings),
    ...texts(meterProblems),
    ...texts(lineProblems),
  ]) {
    const key = text.trim()
    if (seen.has(key)) continue
    seen.add(key)
    collected.push(key)
  }

  return collected
}
