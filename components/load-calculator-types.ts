export type HousingRow = { id: string; level: 'Básica' | 'Elevada'; power: number; homes: number; area: number; dwellingNames?: string[] }
export type LocalRow = { id: string; name: string; customName?: string; type: 'Comercial/oficina' | 'Industria'; area: number; real: number }
export type GarageRow = { id: string; name: string; ventilation: 'Forzada' | 'Natural'; area: number; plazas: number }
export type ElevatorRow = { name: string; ita: 'ITA-1' | 'ITA-2' | 'ITA-3' | 'ITA-4' | 'ITA-5' | 'ITA-6'; power: number; unit: 'W' | 'CV' }

// La tabla ITA y su potencia viven en `lib/normative-tables.ts`, junto a la
// fuente que las fija: el panel de tablas la pinta desde ahí.
export type MotorRow = { name: string; power: number; unit: 'W' | 'CV' }
export type OtherLoadRow = { name: string; power: number }
export type LightingId = 'portal' | 'stair' | 'known'
export type LightingRow = { id: LightingId; area: number; lamp: 'Incandescencia' | 'Fluorescencia/LED'; power: number }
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
  /** Unidad con la que se escriben y se ven las potencias; el motor trabaja en vatios. */
  powerUnit: 'W' | 'kW'
}
