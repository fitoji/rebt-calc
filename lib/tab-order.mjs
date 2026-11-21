import { TAB_ORDER } from './tab-visibility.mjs'

/** Orden de la barra guardado en este navegador. */
export const TAB_ORDER_STORAGE_KEY = 'electrocalc-tab-order'

/**
 * Valida un orden guardado: descarta desconocidos y repetidos, y agrega al final
 * las pestañas que falten. Un cambio en TAB_ORDER nunca rompe el storage viejo.
 *
 * @param {unknown} saved
 * @param {readonly string[]} [validTabs]
 * @returns {string[]}
 */
export function normalizeTabOrder(saved, validTabs = TAB_ORDER) {
  const valid = new Set(validTabs)
  const seen = new Set()
  const normalized = []

  for (const tab of Array.isArray(saved) ? saved : []) {
    if (!valid.has(tab) || seen.has(tab)) continue
    normalized.push(tab)
    seen.add(tab)
  }
  for (const tab of validTabs) {
    if (seen.has(tab)) continue
    normalized.push(tab)
    seen.add(tab)
  }

  return normalized
}

/**
 * Ordena las pestañas visibles según el orden completo elegido. Las ocultas no
 * se pintan, pero conservan su lugar relativo para cuando vuelvan a aparecer.
 *
 * @param {readonly string[]} visibleTabs
 * @param {readonly string[]} order
 * @returns {string[]}
 */
export function orderVisibleTabs(visibleTabs, order) {
  const rank = new Map(order.map((tab, index) => [tab, index]))
  return [...visibleTabs].sort((a, b) => (rank.get(a) ?? Infinity) - (rank.get(b) ?? Infinity))
}

/**
 * Traslada el nuevo orden de las visibles al orden completo, sin mover las
 * pestañas que hoy están ocultas.
 *
 * @param {readonly string[]} fullOrder
 * @param {readonly string[]} nextVisible
 * @returns {string[]}
 */
export function applyVisibleOrder(fullOrder, nextVisible) {
  const slots = fullOrder
    .map((tab, index) => ({ tab, index }))
    .filter(entry => nextVisible.includes(entry.tab))
  const result = [...fullOrder]
  slots.forEach((entry, i) => { result[entry.index] = nextVisible[i] })
  return result
}
