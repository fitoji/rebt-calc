/**
 * Insumos de la instalación interior de una vivienda: tipos y helpers puros que
 * comparten la card de Cuadros (`components/interior-panel.tsx`), la card
 * administrativa y el resto de consumidores del modelo.
 *
 * Vivían en `components/interior-panel.tsx`; acá no dependen de React ni de la
 * interfaz, así que el tipo fuerte y los helpers se pueden probar solos.
 */

import { resolveInteriorInputs as resolveNormalizedInteriorInputs } from './dwelling-explanation.ts'
import type { DifferentialDevice, DifferentialType } from './differentials.ts'
import { ROOM_LABELS } from './housing-points.ts'
import type { InstallationType, SurgeType } from './interior-installation.ts'
import { HOUSING_POWER_STEPS } from './normative-tables.ts'
import { formatPower, storePower } from './power-units.ts'

export type { DifferentialDevice, DifferentialType, InstallationType, SurgeType }

/**
 * Los datos administrativos de una instalación (S5): número, piso, puerta,
 * superficie del local, resistencia de tierra y el titular cuando difiere del
 * proyecto. Viajan como texto declarado en `derivation.administrative`, dentro del
 * snapshot. El vacío significa «no declarado» y `lib/administrative.ts` resuelve
 * la herencia al imprimir la hoja 2: la card nunca copia ni convierte.
 */
export type InteriorAdministrative = {
  numero: string
  piso: string
  puerta: string
  superficieLocalM2: string
  resistenciaTierraOhm: string
  titularName: string
}

/** El bloque de una instalación que todavía no declaró nada: las seis claves, vacías. */
export const EMPTY_INTERIOR_ADMINISTRATIVE: InteriorAdministrative = { numero: '', piso: '', puerta: '', superficieLocalM2: '', resistenciaTierraOhm: '', titularName: '' }

/** Puntos que una estancia declara además de su mínimo de la tabla 2 (S1). */
export type DeclaredCircuit = 'C1' | 'C2' | 'C3' | 'C4' | 'C5' | 'C6' | 'C7'

/** Circuito base que C12 puede ampliar (ITC-BT-25 tabla 1). */
export type C12Base = 'C3' | 'C4' | 'C5'

export type InteriorDwelling = {
  id: string
  label: string
  powerW: number
  housingIgaA?: number
  /** IGA declarado para esta derivación; el mismo valor que edita la tabla de DI (0 = el recomendado). */
  protectionA?: number
  /** Calibre recomendado por su escalón de potencia; el selector lo marca y lo muestra con el campo en 0. */
  recommendedProtection?: number | null
  housingAreaM2?: number
  /** Grado que la previsión de cargas declara para esta vivienda (ITC-BT-25 §2.3.2). */
  housingDeclaredGrade?: 'Básica' | 'Elevada'
  /** Lo que esta instalación declara para la hoja 2; lo que falte se hereda del proyecto. */
  administrative?: Partial<InteriorAdministrative>
  interior?: {
    contractedPowerW: number
    circuits: number
    hasSurge: boolean
    lengths?: Record<string, number>
    rooms?: Array<{ id?: string; type: string; area: number; length: number; nombre?: string; C1?: number; C2?: number; C3?: number; C5?: number; C6?: number; C7?: number }>
    hasHeating?: boolean
    hasCooling?: boolean
    hasDryer?: boolean
    pointsOverride?: Record<string, number>
    circuitPowerOverride?: Record<string, number>
    /** Sección elegida por circuito; ausente = la calculada. */
    sectionOverride?: Record<string, number>
    /** Aislamiento de la instalación en kΩ: un valor para toda la vivienda. */
    insulationKohm?: number
    /** Qué columna de canalización del ELEC-3 se imprime para esta vivienda. */
    installationType?: InstallationType
    buriedDepthM?: number
    surgeType?: SurgeType
    hasDifferential?: boolean
    differentialType?: DifferentialType
    /** ITC-BT-25 tabla 1 nota (8): 1 circuito C4, 2 o 3 circuitos independientes. */
    c4Mode?: 1 | 2 | 3
    /** Par de aparatos que comparte circuito cuando `c4Mode` es 2. */
    c4Pair?: string
    /** Circuitos que el proyecto desactiva: no se listan ni se tienen en cuenta. */
    disabledCircuits?: string[]
    /** Qué circuito amplía C12 (C3, C4 o C5); sin declarar, C12 no hereda nada. */
    c12Base?: C12Base
    /** Diferenciales declarados con su tipo y agrupación de circuitos. */
    differentials?: DifferentialDevice[]
  }
}

/**
 * Una estancia de la vivienda. Los seis campos de puntos son opcionales: una
 * estancia guardada sin ellos sigue siendo válida y cuenta sólo su mínimo (S6).
 * C6 y C7 sólo se ofrecen con electrificación elevada (S1). El nombre es
 * opcional y tampoco suma una columna: se edita dentro de la celda de tipo (S10).
 */
export type InteriorRoomRow = { id: string; type: string; area: number; length: number; nombre?: string; C1?: number; C2?: number; C3?: number; C4?: number; C5?: number; C6?: number; C7?: number }

export type InteriorInputsState = {
  contractedPowerW: number
  circuits: number
  hasSurge: boolean
  lengths: Record<string, number>
  rooms: InteriorRoomRow[]
  hasHeating: boolean
  hasCooling: boolean
  hasDryer: boolean
  pointsOverride: Record<string, number>
  circuitPowerOverride: Record<string, number>
  sectionOverride: Record<string, number>
  insulationKohm?: number
  installationType?: InstallationType
  buriedDepthM?: number
  surgeType?: SurgeType
  hasDifferential?: boolean
  differentialType?: DifferentialType
  c4Mode: 1 | 2 | 3
  c4Pair: string
  disabledCircuits: string[]
  c12Base?: C12Base
  differentials?: DifferentialDevice[]
}

export function resolveInteriorInputs(dwelling: InteriorDwelling): InteriorInputsState {
  // `c12Base` no lo resuelve el módulo compartido: la declaración viaja tal cual
  // en el interior de la derivación y la card la lee con `resolveC12Base`, la
  // misma regla que usa el resto de la app (S1, S5).
  return { ...(resolveNormalizedInteriorInputs(dwelling) as InteriorInputsState), c12Base: dwelling.interior?.c12Base }
}

/** Points typed by the user: a whole, non-negative number, `0` when the field is empty. */
export function pointCount(raw: string): number {
  const parsed = Math.floor(Number(raw))
  return Number.isFinite(parsed) ? Math.max(0, parsed) : 0
}

/** Power typed by the user: a positive number of watts, `null` when the field is empty or not a power. */
export function manualPower(raw: string, unit: 'W' | 'kW'): number | null {
  if (raw.trim() === '') return null
  const watts = storePower(Number(raw), unit)
  return Number.isFinite(watts) && watts > 0 ? watts : null
}

export function roomLabel(type: string): string {
  return ROOM_LABELS[type as keyof typeof ROOM_LABELS] ?? type
}

export function stepLabel(powerW: number, powerUnit: 'W' | 'kW'): string {
  const step = HOUSING_POWER_STEPS.find(([, watts]) => Number(watts) === powerW)
  return step ? `${step[0]} · ${formatPower(Number(step[1]), powerUnit)}` : `${formatPower(powerW, powerUnit)} · fuera de tabla`
}
