/**
 * Instalaciones interiores de vivienda, ITC-BT-25.
 *
 * The interior installation starts after the meter: the DGMP (IGA + differential
 * protections), the ICP that the distributor seals, and the circuits. This
 * module does not size circuits yet; it fixes the protections the instruction
 * requires for a dwelling and checks them against its power step.
 *
 * Sources (RD 842/2002):
 *   ITC-BT-25 §2.1  IGA omnipolar, independent from the ICP; one or more 30 mA
 *                   differentials with rated current ≥ IGA; one differential per
 *                   five circuits; surge protection when required (ITC-BT-23).
 *   ITC-BT-17       the ICP sits in a sealable enclosure and its rating depends
 *                   on the contracted power.
 */

import { HOUSING_POWER_STEPS, ICP_RATINGS, NORMATIVE_REGISTRY } from './normative-tables.mjs'

/** Sensitivity the general differentials must not exceed. */
export const DIFFERENTIAL_SENSITIVITY_MA = NORMATIVE_REGISTRY['differential.housing'].values.sensitivityMa

/** One differential for every five installed circuits, as a minimum. */
export const CIRCUITS_PER_DIFFERENTIAL = NORMATIVE_REGISTRY['differential.housing'].values.circuitsPerDifferential

/**
 * Circuits a dwelling is assumed to have, by electrification grade. They are a
 * starting point for the differential count, not a regulation minimum: the
 * project can change them.
 */
export const DEFAULT_CIRCUITS = NORMATIVE_REGISTRY['housing.interior-defaults'].values.circuitsByGrade

/** Voltage the housing power steps are published at. */
export const HOUSING_VOLTAGE = NORMATIVE_REGISTRY['housing.power'].values.voltageV

/**
 * Default circuit count for a dwelling, from the grade of its power step.
 *
 * @param {number} powerW
 * @returns {number}
 */
export function defaultCircuitsFor(powerW) {
  const step = HOUSING_POWER_STEPS.find(([, watts]) => Number(watts) === powerW)
  return step?.[0] === 'Elevada' ? DEFAULT_CIRCUITS.elevated : DEFAULT_CIRCUITS.basic
}

/**
 * Interior inputs of a dwelling, with the circuit default of its grade when the
 * project has not set one. The points of each circuit are an optional map: a
 * project without it keeps using the minimum of the rooms. The power per point
 * of the circuits table 1 leaves open is another optional map: a project
 * without it declares no power for those circuits.
 *
 * @param {number} powerW
 * @param {Partial<InteriorInputs> | null | undefined} interior
 * @returns {InteriorInputs}
 */
export function resolveInterior(powerW, interior) {
  const merged = {
    ...DEFAULT_INTERIOR,
    circuits: defaultCircuitsFor(powerW),
    ...(interior ?? {}),
  }
  // La potencia contratada arranca en la prevista de la vivienda: prever y
  // contratar son pasos seguidos, y un cuadro sin valor dejaba el ICP sin
  // calcular aunque la previsión ya tuviera la potencia. Sigue siendo editable
  // para declarar una contratada menor.
  if (!(merged.contractedPowerW > 0)) merged.contractedPowerW = Math.max(0, powerW || 0)
  return merged
}

/**
 * Differential protections the installation needs.
 *
 * @param {number} circuits
 * @returns {number}
 */
export function differentialsFor(circuits) {
  return Math.max(1, Math.ceil(Math.max(0, Math.round(circuits)) / CIRCUITS_PER_DIFFERENTIAL))
}

/**
 * Circuits that count towards the 30 mA differential rule.
 *
 * Guía BT-25 (sep 03, rev. 1) excepts a C4 split into two or three independent
 * circuits from both the step up to elevated electrification and the need for
 * an additional differential. C1/C2/C5 desdoblamientos keep the general rule,
 * so the exception is applied here, at the count boundary, never inside
 * `differentialsFor`.
 */
export function circuitsForDifferentials(circuits, c4Mode = 1) {
  const total = Math.max(0, Math.round(circuits ?? 0))
  const extra = c4Mode === 3 ? 2 : c4Mode === 2 ? 1 : 0
  return Math.max(0, total - extra)
}

/**
 * Current the contracted power implies. This is the calculation, not the
 * device: the ICP the distributor seals is a rating of the normalized series,
 * which `icpRatingFor` derives from this current.
 *
 * @param {number} contractedPowerW
 * @param {{ voltageV?: number, cosPhi?: number }} [options]
 * @returns {number | null}
 */
export function icpCurrentFor(contractedPowerW, { voltageV = HOUSING_VOLTAGE, cosPhi = 1 } = {}) {
  if (!Number.isFinite(contractedPowerW) || contractedPowerW <= 0) return null
  const denominator = voltageV * cosPhi
  return denominator > 0 ? contractedPowerW / denominator : null
}

/**
 * Calibre of the ICP for a current: the smallest rating of the normalized
 * contracting series that is not below it. It rounds up, never down — a lower
 * ICP would not carry the contracted power. The 1e-9 tolerance keeps the top
 * step inside the series: 14 490 W / 230 V is not exactly 63 in binary floating
 * point, and a strict comparison would leave it without a calibre.
 *
 * @param {number} currentA
 * @returns {number | null} the rating, or null without a current or above the last rating
 */
export function icpRatingFor(currentA) {
  if (!Number.isFinite(currentA) || currentA <= 0) return null
  return ICP_RATINGS.find(rating => rating + 1e-9 >= currentA) ?? null
}

/**
 * @typedef {{ type: string, area: number, length: number }} InteriorRoom
 * @typedef {Record<string, number>} PointsOverride circuit id → points the project installs
 * @typedef {Record<string, number>} CircuitPowerOverride circuit id → W per point declared by the project
 * @typedef {{ contractedPowerW: number, circuits: number, hasSurge: boolean, lengths?: Record<string, number>, rooms?: InteriorRoom[], hasHeating?: boolean, hasCooling?: boolean, hasDryer?: boolean, pointsOverride?: PointsOverride, circuitPowerOverride?: CircuitPowerOverride, sectionOverride?: Record<string, number>, insulationKohm?: number, installationType?: InstallationType, buriedDepthM?: number, surgeType?: SurgeType, hasDifferential?: boolean, differentialType?: DifferentialType, disabledCircuits?: string[] }} InteriorInputs
 * @typedef {{ igaA: number | null, powerW: number, contractedPowerW: number, circuits: number, hasSurge: boolean, lengths?: Record<string, number>, rooms?: InteriorRoom[], hasHeating?: boolean, hasCooling?: boolean, hasDryer?: boolean, pointsOverride?: PointsOverride, circuitPowerOverride?: CircuitPowerOverride, sectionOverride?: Record<string, number>, insulationKohm?: number, installationType?: InstallationType, buriedDepthM?: number, surgeType?: SurgeType, hasDifferential?: boolean, differentialType?: DifferentialType, c4Mode?: number }} InteriorState
 * @typedef {'sinTubo' | 'tuboEncastrado' | 'tuboSinEncastrar' | 'enterrado'} InstallationType
 * @typedef {'tipo1' | 'tipo2' | 'tipo3'} SurgeType
 * @typedef {'AC' | 'A' | 'F' | 'B'} DifferentialType
 */

/** @type {InteriorInputs} */
export const DEFAULT_INTERIOR = { contractedPowerW: 0, circuits: 0, hasSurge: false, lengths: {}, rooms: [], hasHeating: false, hasCooling: false, hasDryer: false, disabledCircuits: [] }

/**
 * Requirements and checks for one dwelling.
 *
 * @param {InteriorState} state
 * @param {{ voltageV?: number, cosPhi?: number }} [options]
 * @returns {{ igaA: number | null, maxPowerW: number | null, contractedPowerW: number, icpCurrentA: number | null, icpRatingA: number | null, differentials: number, sensitivityMa: number, problems: string[], requirements: string[] }}
 */
export function evaluateInterior(state, { voltageV = HOUSING_VOLTAGE, cosPhi = 1 } = {}) {
  const igaA = state.igaA ?? null
  const maxPowerW = igaA == null ? null : igaA * voltageV
  const contractedPowerW = Math.max(0, state.contractedPowerW ?? 0)
  const circuits = Math.max(0, Math.round(state.circuits ?? 0))
  const differentials = differentialsFor(circuitsForDifferentials(circuits, state.c4Mode))
  const problems = []
  const icpCurrentA = icpCurrentFor(contractedPowerW, { voltageV, cosPhi })

  if (igaA == null) {
    problems.push('La vivienda no tiene un escalón de potencia de la tabla A: no se puede fijar el IGA.')
  }
  if (maxPowerW != null && state.powerW > maxPowerW) {
    problems.push(`La potencia prevista (${state.powerW} W) supera la potencia máxima admisible del IGA de ${igaA} A (${maxPowerW} W).`)
  }
  if (maxPowerW != null && contractedPowerW > maxPowerW) {
    problems.push('La potencia contratada supera la potencia máxima admisible del IGA.')
  }

  const requirements = [
    `IGA omnipolar, independiente del ICP y no sustituible por él (ITC-BT-25 §2.1): ${igaA == null ? 'sin fijar' : `${igaA} A`}.`,
    `Al menos ${differentials} ${differentials === 1 ? 'interruptor diferencial' : 'interruptores diferenciales'} de ${DIFFERENTIAL_SENSITIVITY_MA} mA, con intensidad asignada igual o superior a la del IGA (uno por cada ${CIRCUITS_PER_DIFFERENTIAL} circuitos).`,
    ...(state.c4Mode === 2 || state.c4Mode === 3 ? ['La subdivisión de C4 en circuitos independientes no añade diferencial (ITC-BT-25 tabla 1, nota 8; Guía BT-25).'] : []),
    'ICP en envolvente precintable; su calibre es el de la serie normalizada que exige la potencia contratada, y lo fija la distribuidora (ITC-BT-17).',
    ...(state.hasSurge ? ['Protección contra sobretensiones conforme a la ITC-BT-23.'] : []),
    'La derivación individual llega al DGMP; la protección de la línea se comprueba en su módulo con Ib ≤ In ≤ Iz.',
  ]

  return {
    igaA,
    maxPowerW,
    contractedPowerW,
    icpCurrentA,
    icpRatingA: icpRatingFor(icpCurrentA),
    differentials,
    sensitivityMa: DIFFERENTIAL_SENSITIVITY_MA,
    problems,
    requirements,
  }
}
