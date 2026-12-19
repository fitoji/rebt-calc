/**
 * Filas de ejemplo del proyecto (edificio de muestra, locales, garajes y
 * alumbrado). Viven acá para que la pantalla y las pruebas usen las mismas.
 */
import { createRowId } from './project-model.ts'

export interface ExampleLightingRow {
  id: 'portal' | 'stair' | 'known'
  area: number
  lamp: 'Incandescencia' | 'Fluorescencia/LED'
  power: number
}

export interface ExampleHousingRow {
  id: string
  level: 'Básica' | 'Elevada'
  power: number
  homes: number
  area: number
  dwellingNames?: string[]
}

export interface ExampleLocalRow {
  id: string
  name: string
  customName?: string
  type: 'Comercial/oficina' | 'Industria'
  area: number
  real: number
}

export interface ExampleGarageRow {
  id: string
  name: string
  ventilation: 'Forzada' | 'Natural'
  area: number
  plazas: number
}

export const emptyLighting: ExampleLightingRow[] = (['portal', 'stair', 'known'] as const).map(id => ({
  id,
  area: 0,
  lamp: 'Fluorescencia/LED' as const,
  power: 0,
}))

export const exampleLighting: ExampleLightingRow[] = emptyLighting.map(row => (
  row.id === 'known' ? { ...row, power: 1500 } : row
))

export const initialHousing = (): ExampleHousingRow[] => [
  ...Array.from({ length: 8 }, (): ExampleHousingRow => ({ id: createRowId(), level: 'Básica', power: 5750, homes: 1, area: 90 })),
  ...Array.from({ length: 3 }, (): ExampleHousingRow => ({ id: createRowId(), level: 'Elevada', power: 9200, homes: 1, area: 130 })),
]

export const exampleLocals = (): ExampleLocalRow[] => [
  { id: createRowId(), name: 'Local 1', type: 'Comercial/oficina', area: 50, real: 0 },
  { id: createRowId(), name: 'Local 2', type: 'Comercial/oficina', area: 30, real: 0 },
]

export const exampleGarages = (): ExampleGarageRow[] => [
  { id: createRowId(), name: 'Garaje 1', ventilation: 'Forzada', area: 240, plazas: 12 },
  { id: createRowId(), name: 'Garaje 2', ventilation: 'Natural', area: 0, plazas: 0 },
]
