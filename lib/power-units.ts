/**
 * Power units for the interface.
 *
 * The engine, the persisted project and the JSON export always work in watts:
 * this module only converts at the edges, when a value is shown or typed. That
 * keeps one unit of record and prevents a unit switch from rewriting a project.
 */

export const POWER_UNITS = ['W', 'kW'] as const

export type PowerUnit = (typeof POWER_UNITS)[number]

export function isPowerUnit(value: unknown): value is PowerUnit {
  return value === 'W' || value === 'kW'
}

/** Watts as the interface shows them. */
export function displayPower(watts: number, unit: PowerUnit): number {
  const value = Number.isFinite(watts) ? watts : 0
  return unit === 'kW' ? value / 1000 : value
}

/** A value typed in the chosen unit, back to the watts the engine stores. */
export function storePower(value: number, unit: PowerUnit): number {
  const number = Number.isFinite(value) ? value : 0
  return unit === 'kW' ? number * 1000 : number
}

/** Decimals that make sense at each scale: whole watts, cents of a kilowatt. */
export function powerDigits(unit: PowerUnit): number {
  return unit === 'kW' ? 2 : 0
}

/**
 * The value a form field shows: the conversion rounded to the decimals of the
 * unit, so a field in kW never reads 95,316 next to a card that says 95,32 kW.
 * The stored watt only changes if the user edits the field.
 */
export function powerFieldValue(watts: number, unit: PowerUnit): number {
  const decimals = powerDigits(unit)
  return Number(displayPower(watts, unit).toFixed(decimals))
}

const FORMATTERS = new Map<number, Intl.NumberFormat>()

function formatterFor(digits: number): Intl.NumberFormat {
  const cached = FORMATTERS.get(digits)
  if (cached) return cached
  const formatter = new Intl.NumberFormat('es-ES', {
    maximumFractionDigits: digits,
    minimumFractionDigits: digits,
  })
  FORMATTERS.set(digits, formatter)
  return formatter
}

/** The number alone, for a cell whose column header already carries the unit. */
export function formatPowerValue(watts: number, unit: PowerUnit): string {
  const digits = powerDigits(unit)
  return formatterFor(digits).format(displayPower(watts, unit))
}

/** `5.750 W` or `5,75 kW`, with the Spanish grouping the rest of the app uses. */
export function formatPower(watts: number, unit: PowerUnit): string {
  return `${formatPowerValue(watts, unit)} ${unit}`
}
