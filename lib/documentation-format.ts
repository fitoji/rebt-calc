import { formatPower } from './power-units.ts'
import type { PowerUnit } from './power-units.ts'

/**
 * Presentación de los grupos de ITC-BT-04 §3.1. La página de requisitos y el
 * resumen leen la misma fila: los umbrales y el veredicto siguen viniendo del
 * clasificador, aquí sólo se escriben con su unidad.
 */

export interface FormatGroup {
  id: string
  applies: boolean
  value: number | string
  limit: number | string
}

/** El grupo h se mide en plazas de aparcamiento, no en vatios. */
export const COUNT_LABEL: Record<string, string> = { h: 'plazas' }

/** El valor de un grupo como se lee: una potencia, un recuento o su criterio. */
const INTEGER_FORMAT = new Intl.NumberFormat('es-ES')

export function formatGroupValue(group: FormatGroup, powerUnit: PowerUnit = 'W'): string {
  if (!group?.applies) return '—'
  if (typeof group.value === 'string') return group.value
  const count = COUNT_LABEL[group.id]
  if (count != null) return `${INTEGER_FORMAT.format(group.value)} ${count}`
  return formatPower(group.value, powerUnit)
}

/** El límite tal como lo escribe la instrucción: en kW, o en palabras. */
export function formatGroupLimit(group: FormatGroup): string {
  if (typeof group?.limit === 'string') return group.limit
  return formatPower(group.limit, group.limit >= 1000 ? 'kW' : 'W')
}

/** «6.690 W ≤ 50 kW» para un umbral, o «pública concurrencia · sin límite». */
export function formatGroupComparison(group: FormatGroup, powerUnit: PowerUnit = 'W'): string {
  if (!group?.applies) return 'no aplica'
  const value = formatGroupValue(group, powerUnit)
  const limit = formatGroupLimit(group)
  const isThreshold = typeof group.limit === 'number' && typeof group.value === 'number' && COUNT_LABEL[group.id] == null
  return isThreshold ? `${value} ≤ ${limit}` : `${value} · ${limit}`
}
