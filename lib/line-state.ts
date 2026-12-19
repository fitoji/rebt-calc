/**
 * Shared line input builder.
 *
 * The UI panels and the project-wide calculation must describe a line in the
 * same way. Keeping this mapping in one place prevents the LGA/DI panels from
 * drifting away from the derivations generated from the load forecast.
 */

import { GROUPING_LAYOUTS, METHODS } from './cable-tables.ts'
import { COPPER_CONDUCTIVITY } from './normative-tables.ts'

export type InstallationMethod = (typeof METHODS)[number]
export type Insulation = 'PVC' | 'XLPE'
export type GroupingLayout = keyof typeof GROUPING_LAYOUTS | 'tubes-air'

/**
 * Estado editable de una línea (LGA o derivación individual). Lo comparten los
 * paneles, el almacenamiento y el cálculo del proyecto.
 */
export type LineState = {
  powerW: number
  voltageV: number
  cosPhi: number
  lengthM: number
  maxDropPercent: number
  method: InstallationMethod
  insulation: Insulation
  circuits: number
  protectionA: number
  neutralSection: number
  peSection: number
  controlSection: number
  tubeDiameter: number
  installation: 'air' | 'buried'
  layout: GroupingLayout
  layers: number
  tubes: number
  /** Sección de fase fijada a mano (0 = la que propone el cálculo). */
  sectionOverride?: number
  /** Conductividad elegida a mano (0 = la que fija el aislamiento). Sólo DI. */
  gammaOverride?: number
  /** IGA del escalón de potencia de la vivienda; solo en derivaciones de vivienda. */
  housingIgaA?: number
}

/** Reference tables a control can open: ITC-BT-19, the LGA and DI guides and the load forecast. */
export type TableKey =
  | 'A' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H' | 'I'
  | 'BT14-A' | 'BT14-B' | 'BT14-1' | 'BT15-C' | 'BT15-D' | 'BT15-E'
  | 'T25-A' | 'T10-CS' | 'ITA' | 'BT26'

/**
 * ITC-BT-14 §3 admits only RZ1-K (AS) and DZ1-K (AS) for the LGA: unipolar
 * 0,6/1 kV cables with XLPE insulation. A stored or imported PVC selection is
 * therefore ignored instead of quietly changing the admissible current.
 */
export const LGA_INSULATION = 'XLPE'

/**
 * The insulation the engine actually uses: the LGA is fixed to XLPE by
 * ITC-BT-14 §3, the DI keeps whatever the user chose.
 */
export function insulationFor(state: LineState, role: 'lga' | 'di'): Insulation {
  return role === 'lga' ? LGA_INSULATION : state.insulation
}

/**
 * Conductividad de referencia por temperatura de servicio del cobre. El anexo
 * 2 tabula 56 a 20 °C, 48 a 70 °C y 44 a 90 °C; la derivación puede salirse de
 * la recomendada, pero nunca de esos tres valores.
 */
export const CONDUCTIVITY_CHOICES: Array<{ value: number, temperature: number }> = Object.entries(COPPER_CONDUCTIVITY)
  .map(([temperature, value]) => ({ value, temperature: Number(temperature) }))
  .sort((a, b) => b.value - a.value)

/**
 * Conductividad que fija el aislamiento, sin mirar la elección del proyecto.
 * El panel la usa para marcar la opción recomendada y avisar cuando la línea
 * se aparta de ella.
 */
export function recommendedGammaFor(state: LineState, role: 'lga' | 'di'): number {
  return insulationFor(state, role) === 'XLPE' ? COPPER_CONDUCTIVITY[90] : COPPER_CONDUCTIVITY[70]
}

/**
 * Conductivity the engine applies: the one the maximum service temperature of
 * the insulation fixes, which is what the anexo 2 of the Guía del REBT asks for
 * (48 m/(Ω·mm²) at 70 °C for PVC, 44 at 90 °C for XLPE/EPR).
 *
 * The individual derivation may work with another value of the same table when
 * the project says so — a stored `gamma` from an older snapshot is still
 * ignored — but the LGA never does: ITC-BT-14 admits only XLPE, so 44 is the
 * only defensible value there.
 */
export function gammaFor(state: LineState, role: 'lga' | 'di'): number {
  const recommended = recommendedGammaFor(state, role)
  if (role === 'lga') return recommended

  const chosen = Number(state.gammaOverride ?? 0)
  return CONDUCTIVITY_CHOICES.some(choice => choice.value === chosen) ? chosen : recommended
}

/**
 * Tensión nominal de la red de distribución: 230 V fase-neutro en monofásica y
 * 400 V entre fases en trifásica. No es un dato que se escriba: lo fija el
 * sistema de la línea, y la app lo deriva en lugar de ofrecer un número libre
 * que podría dejar la línea incoherente.
 */
export const NOMINAL_VOLTAGE: Record<'three-phase' | 'single-phase', number> = { 'three-phase': 400, 'single-phase': 230 }

export type LineSystem = 'three-phase' | 'single-phase'
export type LineRole = 'lga' | 'di'

export function nominalVoltageFor(system: LineSystem): number {
  return NOMINAL_VOLTAGE[system] ?? NOMINAL_VOLTAGE['single-phase']
}

/**
 * The line inputs a fresh project starts with. initState and «Limpiar» both
 * use this builder so a cleared line cannot drift away from the first render.
 */
export function defaultLineState(role: LineRole): LineState {
  return role === 'lga'
    ? {
        powerW: 75000, voltageV: 400, cosPhi: 1, lengthM: 25, maxDropPercent: 0.5,
        method: 'B1', insulation: LGA_INSULATION, circuits: 1, protectionA: 0,
        neutralSection: 35, peSection: 35, controlSection: 1.5, tubeDiameter: 140,
        installation: 'air', layout: 'embedded', layers: 1, tubes: 1, sectionOverride: 0,
      }
    : {
        powerW: 9200, voltageV: 230, cosPhi: 1, lengthM: 20, maxDropPercent: 1,
        method: 'B1', insulation: 'PVC', circuits: 1, protectionA: 0,
        neutralSection: 16, peSection: 16, controlSection: 1.5, tubeDiameter: 40,
        installation: 'air', layout: 'embedded', layers: 1, tubes: 1, sectionOverride: 0,
      }
}

export type LineGrouping =
  | { kind: 'tubes-buried', tubes: number, layers: number }
  | { kind: 'buried-cables', cables: number, spacing: number }
  | { kind: 'tubes-air', tubes: number, layers: number }
  | { layout: LineState['layout'], circuits: number, layers: number }

export function groupingFor(state: LineState): LineGrouping {
  if (state.installation === 'buried') {
    return state.tubes > 1
      ? { kind: 'tubes-buried', tubes: state.tubes, layers: state.layers }
      : { kind: 'buried-cables', cables: Math.max(2, state.circuits), spacing: 0 }
  }
  if (state.layout === 'tubes-air') {
    return { kind: 'tubes-air', tubes: state.tubes, layers: state.layers }
  }
  return { layout: state.layout, circuits: state.circuits, layers: state.layers }
}

export interface LineInput {
  role: LineRole
  system: LineSystem
  powerW: number
  voltageV: number
  cosPhi: number
  lengthM: number
  maxDropPercent: number
  gamma: number
  variant: {
    method: string
    loadedConductors: 2 | 3
    insulation: Insulation
  }
  installation: LineState['installation']
  grouping: LineGrouping
  circuits: number
  protectionA: number | null
  tubeDiameter: number | null
  housingIgaA: number | null
  sectionOverride: number | null
  elementId: string | undefined
}

export function lineInputFromState(
  state: LineState & { id?: string },
  system: LineSystem,
  role: LineRole,
): LineInput {
  const insulation = insulationFor(state, role)

  return {
    role,
    system,
    powerW: state.powerW,
    // La tensión sale del sistema, no del estado guardado: un proyecto viejo
    // con otro valor no puede dimensionar con una tensión que la red no tiene.
    voltageV: nominalVoltageFor(system),
    cosPhi: state.cosPhi,
    lengthM: state.lengthM,
    maxDropPercent: state.maxDropPercent,
    gamma: gammaFor(state, role),
    variant: {
      method: state.method,
      loadedConductors: system === 'three-phase' ? 3 : 2,
      insulation,
    },
    installation: state.installation,
    grouping: groupingFor(state),
    circuits: state.circuits,
    protectionA: state.protectionA > 0 ? state.protectionA : null,
    tubeDiameter: state.tubeDiameter > 0 ? state.tubeDiameter : null,
    housingIgaA: state.housingIgaA ?? null,
    sectionOverride: (state.sectionOverride ?? 0) > 0 ? state.sectionOverride! : null,
    // Quién es esta línea en el proyecto: la lámina marca el nodo con sus avisos.
    elementId: role === 'lga' ? 'origin' : state.id,
  }
}
