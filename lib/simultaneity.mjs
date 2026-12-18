/**
 * Simultaneity coefficient for the number of dwellings, ITC-BT-10.
 *
 * The table lives in `normative-tables.ts`; this module keeps the extension
 * beyond the last tabulated row.
 */

import { ITC_BT_10_COEFFICIENTS, NORMATIVE_REGISTRY } from './normative-tables.ts'

export { ITC_BT_10_COEFFICIENTS } from './normative-tables.ts'

/**
 * @param {number} dwellingCount
 * @returns {number}
 */
export function getSimultaneityCoefficient(dwellingCount) {
  if (!Number.isInteger(dwellingCount) || dwellingCount < 0) {
    throw new RangeError('The number of dwellings must be a non-negative integer.')
  }

  if (dwellingCount === 0) return 0
  if (dwellingCount <= 21) return ITC_BT_10_COEFFICIENTS[dwellingCount]

  return ITC_BT_10_COEFFICIENTS.at(-1) + (dwellingCount - 21) * NORMATIVE_REGISTRY['simultaneity.dwellings'].values.continuationStep
}
