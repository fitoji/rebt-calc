/**
 * Per-row power previews for premises and garages.
 *
 * The totals memo and the per-row "P prevista (W)" cells must both call these
 * helpers. Keeping a second copy of the formula let the row values drift away
 * from the editable calculation settings.
 */

export interface LocalPreviewRow {
  area: number
  real?: number
  type?: string
}

export interface LocalPreviewSettings {
  localPowerPerM2: number
  minimumSupplyPower: number
  industrialPowerPerM2: number
  industrialMinimumSupplyPower: number
}

export function previewLocalPower(row: LocalPreviewRow, settings: LocalPreviewSettings): number {
  const industrial = row.type === 'Industria'
  const powerPerM2 = industrial ? settings.industrialPowerPerM2 : settings.localPowerPerM2
  const minimumPower = industrial ? settings.industrialMinimumSupplyPower : settings.minimumSupplyPower

  return Math.max(
    row.real || 0,
    row.area * powerPerM2,
    row.area ? minimumPower : 0,
  )
}

export interface GaragePreviewRow {
  area: number
  ventilation?: string
}

export interface GaragePreviewSettings {
  forcedGaragePowerPerM2: number
  naturalGaragePowerPerM2: number
  minimumSupplyPower: number
}

/**
 * Power forecast for a garage row.
 *
 * The parking-space count (`plazas`) is recorded for the report and for the EV
 * minimum of the ITC-BT-10 §5.2, but P4 itself comes from the surface only.
 */
export function previewGaragePower(row: GaragePreviewRow, settings: GaragePreviewSettings): number {
  const powerPerSquareMeter = row.ventilation === 'Forzada'
    ? settings.forcedGaragePowerPerM2
    : settings.naturalGaragePowerPerM2

  return Math.max(row.area * powerPerSquareMeter, row.area ? settings.minimumSupplyPower : 0)
}

export type LightingRowId = 'portal' | 'stair' | 'known'
export type LightingLamp = 'Incandescencia' | 'Fluorescencia/LED'

/** Density keys per lighting row and lamp type (guía técnica ITC-BT-10). */
const LIGHTING_DENSITY_KEYS: Record<'portal' | 'stair', Record<LightingLamp, keyof LightingPreviewSettings>> = {
  portal: { Incandescencia: 'portalLightPowerPerM2', 'Fluorescencia/LED': 'portalLightLedPowerPerM2' },
  stair: { Incandescencia: 'stairLightPowerPerM2', 'Fluorescencia/LED': 'stairLightLedPowerPerM2' },
}

export interface LightingPreviewRow {
  id: LightingRowId
  area?: number
  lamp: LightingLamp
  power?: number
}

export interface LightingPreviewSettings {
  portalLightPowerPerM2: number
  portalLightLedPowerPerM2: number
  stairLightPowerPerM2: number
  stairLightLedPowerPerM2: number
  dischargeLampCoefficient: number
}

/**
 * Power forecast for a common-area lighting row.
 *
 * A known installed power (W) always wins over the surface estimate. Only
 * discharge lamps (fluorescent/LED) carry the 1,8 factor; incandescent lamps
 * are taken at face value.
 */
export function previewLightingPower(row: LightingPreviewRow, settings: LightingPreviewSettings): number {
  const base = row.id === 'known'
    ? (row.power || 0)
    : (row.power !== undefined && row.power > 0
        ? row.power
        : (row.area || 0) * settings[LIGHTING_DENSITY_KEYS[row.id][row.lamp]])
  const coefficient = row.lamp === 'Incandescencia' ? 1 : settings.dischargeLampCoefficient

  return base * coefficient
}

export function sumLightingPowers(rows: LightingPreviewRow[], settings: LightingPreviewSettings): number {
  return rows.reduce((total, row) => total + previewLightingPower(row, settings), 0)
}

export function sumLocalPowers(rows: LocalPreviewRow[], settings: LocalPreviewSettings): number {
  return rows.reduce((total, row) => total + previewLocalPower(row, settings), 0)
}

export function sumGaragePowers(rows: GaragePreviewRow[], settings: GaragePreviewSettings): number {
  return rows.reduce((total, row) => total + previewGaragePower(row, settings), 0)
}
