import { NORMATIVE_REGISTRY } from './normative-tables.ts'

/**
 * Enlace configurations and the voltage-drop limits the REBT ties to each one.
 *
 * ITC-BT-14 §3 and ITC-BT-15 §3 do not give a single limit per line: the limit
 * depends on how the meters are arranged. Keeping that pairing in one table
 * stops a project default from becoming a regulatory mistake.
 */

export type InstallationType = 'centralized' | 'partial' | 'single-user'

export interface InstallationScenario {
  id: InstallationType
  label: string
  lga: number | null
  di: number
}

export interface ScenarioLimits {
  lga: number | null
  di: number
}

export const INSTALLATION_SCENARIOS: InstallationScenario[] = NORMATIVE_REGISTRY['voltage-drop.enlace'].values.scenarios as InstallationScenario[]

/**
 * Limits for one scenario. `lga` is null when the installation has no LGA.
 */
export function limitsForInstallation(type: InstallationType): ScenarioLimits {
  const scenario = INSTALLATION_SCENARIOS.find(entry => entry.id === type)
  if (!scenario) throw new RangeError(`Unknown installation type: ${type}`)

  return { lga: scenario.lga, di: scenario.di }
}

/**
 * Whether a configured drop differs from the scenario limit.
 */
export function mismatchesLimit(limit: number | null, configured: number): boolean {
  return limit != null && Math.abs(limit - configured) > 0.001
}
