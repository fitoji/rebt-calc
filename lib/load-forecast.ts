/**
 * Composición de la previsión de cargas (P1–P5) a partir de las filas de la
 * pantalla y los parámetros de cálculo.
 *
 * Módulo puro: no conoce React ni el DOM. Cada suma llama a su módulo de
 * regla (`service-loads`, `load-previews`, `simultaneity`, `irve-forecast`);
 * acá sólo se ordenan y se suman en el mismo orden que la interfaz.
 */
import type { CalculationSettings } from './calculation-settings.ts'
import { irveForecastSpots } from './irve-forecast.ts'
import {
  previewGaragePower,
  previewLocalPower,
  sumGaragePowers,
  sumLightingPowers,
  sumLocalPowers,
} from './load-previews.ts'
import type { GaragePreviewRow, LightingPreviewRow, LocalPreviewRow } from './load-previews.ts'
import { HOUSING_POWER_STEPS } from './normative-tables.ts'
import { formatPower } from './power-units.ts'
import type { PowerUnit } from './power-units.ts'
import { largestMotorIncrement, sumServiceGeneralPowers } from './service-loads.ts'
import { getSimultaneityCoefficient } from './simultaneity.ts'

export interface ForecastHousingRow {
  power: number
  homes: number
}

export interface ForecastPowerRow {
  power: number
  unit: 'W' | 'CV'
}

export interface ForecastLoadRow {
  power: number
}

export interface LoadForecastInput {
  housing: ForecastHousingRow[]
  locals: LocalPreviewRow[]
  garages: GaragePreviewRow[]
  elevators: ForecastPowerRow[]
  motors: ForecastPowerRow[]
  otherLoads: ForecastLoadRow[]
  lighting: LightingPreviewRow[]
  parking: number
  irveOption: number
  settings: CalculationSettings
}

export interface LoadForecastResult {
  homes: number
  housingPower: number
  average: number
  cs: number
  p1: number
  p2: number
  p3: number
  p4: number
  p5: number
  total: number
  plazas: number
  lightingPower: number
  motorIncrement: number
  elevatorPower: number
  motorPower: number
  largestMotorPower: number
  otherPower: number
  localPowers: number[]
  garagePowers: number[]
  irveCs: number
}

export function computeLoadForecast({
  housing,
  locals,
  garages,
  elevators,
  motors,
  otherLoads,
  lighting,
  parking,
  irveOption,
  settings,
}: LoadForecastInput): LoadForecastResult {
  const homes = housing.reduce((sum, row) => sum + Math.max(0, row.homes), 0)
  const housingPower = housing.reduce((sum, row) => sum + row.power * Math.max(0, row.homes), 0)
  const average = homes ? housingPower / homes : 0
  const cs = getSimultaneityCoefficient(homes)
  const p1 = average * cs
  const toWatts = (power: number, unit: 'W' | 'CV') => unit === 'CV' ? power * settings.cvToWatts : power
  const elevatorPower = elevators.reduce((sum, row) => sum + toWatts(row.power, row.unit), 0)
  const motorPowers = motors.map(row => toWatts(row.power, row.unit))
  const motorPower = motorPowers.reduce((sum, power) => sum + Math.max(0, power || 0), 0)
  const largestMotorPower = motorPowers.reduce((max, power) => Math.max(max, power || 0), 0)
  const otherPower = otherLoads.reduce((sum, row) => sum + Math.max(0, row.power), 0)
  const lightingPower = sumLightingPowers(lighting, settings)
  const p2 = sumServiceGeneralPowers({ elevatorPower, motorPowers, otherPower, lightingPower }, settings)
  const motorIncrement = largestMotorIncrement(motorPowers, settings.motorCoefficient)
  const localPowers = locals.map(row => previewLocalPower(row, settings))
  const garagePowers = garages.map(row => previewGaragePower(row, settings))
  const p3 = sumLocalPowers(locals, settings)
  const p4 = sumGaragePowers(garages, settings)
  const irveCs = irveOption === 2 ? 0.3 : 1
  const plazas = irveForecastSpots({ parking, option: irveOption })
  const p5 = plazas * settings.evChargerPower * irveCs
  return {
    homes, housingPower, average, cs, p1, p2, p3, p4, p5, total: p1 + p2 + p3 + p4 + p5,
    plazas, lightingPower, motorIncrement, elevatorPower, motorPower, largestMotorPower, otherPower, localPowers, garagePowers, irveCs,
  }
}

export interface PowerChoice {
  value: string
  label: string
}

/**
 * Potencias de vivienda: los escalones fijos de la tabla A de la ITC-BT-25
 * según el grado elegido. Un proyecto guardado con una cifra antigua conserva
 * su valor como una opción más, para no cambiarlo a sus espaldas.
 */
export function housingPowerItems(level: 'Básica' | 'Elevada', current: number, unit: PowerUnit): PowerChoice[] {
  const steps = HOUSING_POWER_STEPS.filter(([grade]) => grade === level).map(([, watts]) => Number(watts))
  const items: PowerChoice[] = steps.map(watts => ({ value: String(watts), label: formatPower(watts, unit) }))
  return steps.includes(current) ? items : [...items, { value: String(current), label: formatPower(current, unit) }]
}
