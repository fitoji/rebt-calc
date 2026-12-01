/**
 * Housing supply data: the power steps of ITC-BT-25 tabla A and the two numbers
 * the memoria derives from them.
 *
 * The guide repeats it in one line: the power of the dwelling is what the IGA
 * admits, `P = U · I`, at 230 V single-phase. The IGA is not the ICP, so the
 * number is a design limit, not the contracted power.
 */

import { HOUSING_POWER_STEPS, HOUSING_POWER_VOLTAGE } from './normative-tables.mjs'

/** Voltage the housing steps are published at. */
export const HOUSING_VOLTAGE = HOUSING_POWER_VOLTAGE

/**
 * IGA of a housing power step, or `null` when the power is not one of the five
 * tabulated ones (a hand-edited or imported value).
 *
 * @param {number} powerW
 * @returns {number | null}
 */
export function igaForHousingPower(powerW) {
  if (!Number.isFinite(powerW)) return null
  const step = HOUSING_POWER_STEPS.find(([, watts]) => Number(watts) === powerW)
  return step ? Number(step[2]) : null
}

/**
 * Active power a general automatic switch admits, `U · IGA`.
 *
 * @param {number | null | undefined} igaA
 * @param {number} [voltageV]
 * @returns {number | null}
 */
export function maxAdmissiblePowerW(igaA, voltageV = HOUSING_VOLTAGE) {
  if (igaA == null || !Number.isFinite(igaA) || igaA <= 0) return null
  return igaA * voltageV
}

/**
 * Effective IGA of a derivation: the calibre the installer declared, or the one
 * of the housing power step while the field is `0` (automatic). `null` when
 * neither holds a positive finite number.
 *
 * One value, one rule. The DI tab, Cuadros and every printed document resolve
 * the calibre through this function, so `0 = automatic` cannot drift between
 * the screen and the memoria.
 *
 * @param {{ protectionA?: number | null, housingIgaA?: number | null } | null | undefined} derivation
 * @returns {number | null}
 */
export function igaForDerivation(derivation) {
  const declared = derivation?.protectionA
  if (typeof declared === 'number' && Number.isFinite(declared) && declared > 0) return declared
  const step = derivation?.housingIgaA
  return typeof step === 'number' && Number.isFinite(step) ? step : null
}
