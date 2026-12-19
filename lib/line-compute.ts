import { sizeLine } from './line-sizing.ts'
import { lineInputFromState, type LineState } from './line-state.ts'

/**
 * Sizing result for a line module. Shared by the panels, the JSON export and
 * the PDF so all three report the same numbers.
 */
export function computeLine(state: LineState, system: 'three-phase' | 'single-phase', role: 'lga' | 'di') {
  return sizeLine(lineInputFromState(state, system, role))
}
