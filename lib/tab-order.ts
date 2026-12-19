import { TAB_ORDER } from './tab-visibility.ts'

/** Orden de la barra guardado en este navegador. */
export const TAB_ORDER_STORAGE_KEY = 'electrocalc-tab-order'

/**
 * Valida un orden guardado: descarta desconocidos y repetidos, y agrega al final
 * las pestañas que falten. Un cambio en TAB_ORDER nunca rompe el storage viejo.
 */
export function normalizeTabOrder(saved: unknown, validTabs: readonly string[] = TAB_ORDER): string[] {
  const valid = new Set(validTabs)
  const seen = new Set<string>()
  const normalized: string[] = []

  for (const tab of Array.isArray(saved) ? saved : []) {
    if (typeof tab !== 'string' || !valid.has(tab) || seen.has(tab)) continue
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
 */
export function orderVisibleTabs(visibleTabs: readonly string[], order: readonly string[]): string[] {
  const rank = new Map<string, number>(order.map((tab, index): [string, number] => [tab, index]))
  return [...visibleTabs].sort((a, b) => (rank.get(a) ?? Infinity) - (rank.get(b) ?? Infinity))
}

/**
 * Traslada el nuevo orden de las visibles al orden completo, sin mover las
 * pestañas que hoy están ocultas.
 */
export function applyVisibleOrder(fullOrder: readonly string[], nextVisible: readonly string[]): string[] {
  const nextVisibleSet = new Set(nextVisible)
  const slots = fullOrder
    .map((tab, index) => ({ tab, index }))
    .filter(entry => nextVisibleSet.has(entry.tab))
  const result = [...fullOrder]
  slots.forEach((entry, i) => { result[entry.index] = nextVisible[i] })
  return result
}
