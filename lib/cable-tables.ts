/**
 * Admissible currents and correction factors for copper conductors, ITC-BT-19.
 *
 * The values live in `normative-tables.ts`; this module keeps the derivation
 * that reads them. Everything exported here is re-exported from the data file,
 * so callers keep importing from this module as before.
 *
 * Source: Guia-BT-19 (Ministerio de Industria, Turismo y Comercio, feb 09
 * rev. 2), which reproduces the UNE 20460-5-523:2004 tables.
 */

import {
  BURIED_CABLE_SPACING,
  BURIED_TUBE_CURRENT,
  COLUMN_BY_VARIANT,
  COLUMN_VALUES,
  GROUPING_COUNTS,
  GROUPING_LAYOUTS,
  LAYER_FACTORS,
  METHODS,
  INSULATIONS,
  SECTIONS,
  TUBES_CONTACT_AIR,
  TUBES_CONTACT_BURIED,
} from './normative-tables.ts'

export {
  BURIED_CABLE_SPACING,
  BURIED_TUBE_CURRENT,
  COLUMN_BY_VARIANT,
  COLUMN_VALUES,
  GROUPING_COUNTS,
  GROUPING_LAYOUTS,
  INSULATIONS,
  LAYER_FACTORS,
  METHODS,
  SECTIONS,
  SOIL_RESISTIVITY,
  TUBES_CONTACT_AIR,
  TUBES_CONTACT_BURIED,
} from './normative-tables.ts'

type GroupingLayout = keyof typeof GROUPING_LAYOUTS

export function admissibleCurrent(
  section: number,
  variant: { method: string, loadedConductors: 2 | 3, insulation: 'PVC' | 'XLPE' },
): number | null {
  const index = SECTIONS.indexOf(section)
  if (index === -1) throw new RangeError(`Unknown nominal section: ${section} mm2`)
  const column = (COLUMN_BY_VARIANT as Record<string, number | undefined>)[`${variant.method}|${variant.loadedConductors}|${variant.insulation}`]
  if (column == null) {
    throw new RangeError(`Unknown installation variant: ${variant.method} ${variant.loadedConductors}x ${variant.insulation}`)
  }
  const values = COLUMN_VALUES as Record<number, ReadonlyArray<number | null>>
  return values[column][index]
}

export function groupingFactor(circuits: number, layout: GroupingLayout = 'embedded'): number {
  const table = GROUPING_LAYOUTS[layout]
  if (!table) throw new RangeError(`Unknown grouping layout: ${layout}`)
  if (!Number.isFinite(circuits) || circuits < 1) throw new RangeError('Circuit count must be at least 1.')

  const limit = table.cappedAtNine ? 9 : Infinity
  const counts = GROUPING_COUNTS.filter(count => count <= limit)
  const index = counts.findIndex(count => count >= circuits)
  const resolved = index === -1 ? counts.length - 1 : index
  return table.factors[resolved]
}

export function layerFactor(layers: number): number {
  if (!Number.isFinite(layers) || layers < 1) throw new RangeError('Layer count must be at least 1.')
  if (layers < 2) return 1
  const match = LAYER_FACTORS.find(entry => entry.layers >= layers)
  return match ? match.factor : LAYER_FACTORS[LAYER_FACTORS.length - 1].factor
}

/**
 * Combined reduction for a grouped installation, as the guide prescribes:
 * Table E times Table F when the circuits are installed in several layers.
 */
export function groupingReduction(
  { layout = 'embedded', circuits = 1, layers = 1 }: { layout?: GroupingLayout, circuits?: number, layers?: number } = {},
): number {
  return groupingFactor(circuits, layout) * (layers > 1 ? layerFactor(layers) : 1)
}

export function tubesContactAirFactor(tubes: number, layers: number): number {
  const row = TUBES_CONTACT_AIR[Math.min(Math.max(layers, 1), 6) - 1]
  return row[Math.min(Math.max(tubes, 1), 6) - 1]
}

export function tubesContactBuriedFactor(tubes: number, layers: number): number {
  const rows = TUBES_CONTACT_BURIED as Record<number, number[]>
  const row = rows[Math.min(Math.max(tubes, 2), 6)]
  return row[Math.min(Math.max(layers, 1), 6) - 1]
}

export function buriedSpacingFactor(cables: number, spacing: number): number {
  const factorRows = BURIED_CABLE_SPACING.factors as Record<number, number[]>
  const row = factorRows[Math.min(Math.max(cables, 2), 6)]
  const { spacings } = BURIED_CABLE_SPACING
  // A distance between two tabulated points takes the factor of the smaller
  // one: less separation means less admissible current, so rounding up would
  // size the cable below what the table allows.
  let index = spacings.length - 1
  for (let position = 0; position < spacings.length; position += 1) {
    if (spacings[position] > spacing) {
      index = Math.max(position - 1, 0)
      break
    }
  }
  return row[index]
}

/**
 * Admissible current for a buried tube installation.
 */
export function buriedAdmissibleCurrent(
  section: number,
  variant: { loadedConductors: 2 | 3, material?: 'copper' | 'aluminium' },
): number | null {
  const index = SECTIONS.indexOf(section)
  if (index === -1) throw new RangeError(`Unknown nominal section: ${section} mm2`)
  const material = variant.material ?? 'copper'
  const row = BURIED_TUBE_CURRENT[material]?.[variant.loadedConductors]
  if (!row) throw new RangeError(`Unknown buried variant: ${material} ${variant.loadedConductors}x`)
  return row[index]
}

/**
 * Table value reduced by the grouping factor.
 */
export function correctedAdmissibleCurrent(
  section: number,
  variant: { method: string, loadedConductors: 2 | 3, insulation: 'PVC' | 'XLPE' },
  circuits: number,
  layout: GroupingLayout = 'embedded',
): number | null {
  const base = admissibleCurrent(section, variant)
  return base == null ? null : base * groupingFactor(circuits, layout)
}
