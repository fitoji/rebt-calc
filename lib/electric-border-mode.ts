export const ELECTRIC_BORDER_MODE_STORAGE_KEY = 'electrocalc-electric-border-mode'

export const ELECTRIC_BORDER_MODES = ['on', 'off', 'intro'] as const

export type ElectricBorderMode = (typeof ELECTRIC_BORDER_MODES)[number]

export function resolveElectricBorderMode(value: unknown): ElectricBorderMode {
  return value === 'on' || value === 'off' ? value : 'intro'
}

export function electricBorderModeLabel(mode: ElectricBorderMode): string {
  if (mode === 'off') return 'Off'
  if (mode === 'intro') return 'Solo intro'
  return 'On'
}
