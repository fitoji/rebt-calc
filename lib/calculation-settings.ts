import { NORMATIVE_REGISTRY } from './normative-tables.ts'
import { isPowerUnit, type PowerUnit } from './power-units.ts'

/**
 * Valores de fábrica de «Parámetros de cálculo». El motor trabaja siempre en
 * vatios: `powerUnit` solo cambia cómo se escriben y se ven las potencias.
 */
export type CalculationSettings = {
  basicHousingPower: number
  elevatedHousingPower: number
  localPowerPerM2: number
  industrialPowerPerM2: number
  minimumSupplyPower: number
  industrialMinimumSupplyPower: number
  forcedGaragePowerPerM2: number
  naturalGaragePowerPerM2: number
  elevatorCoefficient: number
  motorCoefficient: number
  evChargerPower: number
  cvToWatts: number
  portalLightPowerPerM2: number
  portalLightLedPowerPerM2: number
  stairLightPowerPerM2: number
  stairLightLedPowerPerM2: number
  dischargeLampCoefficient: number
  showSourceNotes: boolean
  powerUnit: PowerUnit
}

export const DEFAULT_CALCULATION_SETTINGS: CalculationSettings = {
  basicHousingPower: 5750,
  elevatedHousingPower: 9200,
  localPowerPerM2: NORMATIVE_REGISTRY['loads.commercial'].values.powerPerM2W,
  industrialPowerPerM2: NORMATIVE_REGISTRY['loads.industry-specific-default'].values.powerPerM2W,
  minimumSupplyPower: NORMATIVE_REGISTRY['loads.commercial'].values.minimumSupplyPowerW,
  industrialMinimumSupplyPower: NORMATIVE_REGISTRY['loads.industry-specific-default'].values.minimumSupplyPowerW,
  forcedGaragePowerPerM2: NORMATIVE_REGISTRY['loads.garage'].values.forcedPowerPerM2W,
  naturalGaragePowerPerM2: NORMATIVE_REGISTRY['loads.garage'].values.naturalPowerPerM2W,
  elevatorCoefficient: 1.3,
  motorCoefficient: NORMATIVE_REGISTRY['service-load.project-defaults'].values.motorCoefficient,
  evChargerPower: 3680,
  cvToWatts: 735.5,
  portalLightPowerPerM2: 15,
  portalLightLedPowerPerM2: 8,
  stairLightPowerPerM2: 7,
  stairLightLedPowerPerM2: 4,
  dischargeLampCoefficient: 1.8,
  showSourceNotes: true,
  powerUnit: 'W',
}

export type ReadCalculationSettingsResult =
  | { ok: true, settings: Record<string, number | boolean | string> }
  | { ok: false, field: string, reason: string }

/**
 * Lee el bloque `settings` de un JSON exportado. Las claves ausentes toman el
 * valor de fábrica (así un archivo anterior a un parámetro nuevo sigue abriendo);
 * una clave presente con el tipo equivocado rechaza el bloque entero.
 */
export function readCalculationSettings(value: unknown): ReadCalculationSettingsResult {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return { ok: false, field: 'settings', reason: 'must be an object with the calculation parameters' }
  }
  const settings: Record<string, number | boolean | string> = { ...DEFAULT_CALCULATION_SETTINGS }
  for (const [key, fallback] of Object.entries(DEFAULT_CALCULATION_SETTINGS as Record<string, number | boolean | string>)) {
    const item = (value as Record<string, unknown>)[key]
    if (item === undefined) continue
    if (key === 'powerUnit') {
      if (!isPowerUnit(item)) return { ok: false, field: 'settings.powerUnit', reason: 'must be W or kW' }
    } else if (typeof fallback === 'boolean') {
      if (typeof item !== 'boolean') return { ok: false, field: `settings.${key}`, reason: 'must be true or false' }
    } else if (typeof item !== 'number' || !Number.isFinite(item)) {
      return { ok: false, field: `settings.${key}`, reason: 'must be a finite number' }
    }
    settings[key] = item
  }
  return { ok: true, settings }
}
