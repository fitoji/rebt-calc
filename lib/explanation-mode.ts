export const EXPLANATION_MODE_STORAGE_KEY = 'electrocalc-explanation-mode'

export const EXPLANATION_MODES = ['calculation', 'didactic'] as const

export type ExplanationMode = (typeof EXPLANATION_MODES)[number]

export function resolveExplanationMode(value: unknown): ExplanationMode {
  return value === 'didactic' ? 'didactic' : 'calculation'
}

export function nextExplanationMode(mode: ExplanationMode): ExplanationMode {
  return mode === 'didactic' ? 'calculation' : 'didactic'
}

export function explanationModeLabel(mode: ExplanationMode): string {
  return mode === 'didactic' ? 'Didáctico' : 'Cálculo'
}
