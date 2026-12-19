import { CONDUCTOR_COLORS, type ResultElement } from './line-conductor-colors.ts'
import { lgaNeutralSection, protectiveSection } from './conductor-sections.ts'
import type { LineState } from './line-state.ts'
import type { sizeLine } from './line-sizing.ts'
import { fmt } from './number-format.ts'

const PHASES = [CONDUCTOR_COLORS.brown, CONDUCTOR_COLORS.black, CONDUCTOR_COLORS.grey]

/**
 * Elementos de la instalación de la LGA, ya descritos para el panel y la tarjeta
 * del rail. El color físico de cada conductor se declara acá una sola vez.
 */
export function lgaResultElements(state: LineState, result: ReturnType<typeof sizeLine>): ResultElement[] {
  const phase = result.effectiveSection ?? result.finalSection
  return [
    { element: 'Conductores de Fase (R, S, T)', detail: `3 x ${phase == null ? '—' : fmt(phase)} mm² Cu (${result.cableType})`, colors: PHASES },
    { element: 'Conductor Neutro (N)', detail: `1 x ${fmt(lgaNeutralSection(phase) ?? state.neutralSection)} mm² Cu (${result.cableType})`, colors: [CONDUCTOR_COLORS.blue] },
    { element: 'Conductor de Protección (PE)', detail: `1 x ${fmt(phase == null ? state.peSection : protectiveSection(phase))} mm² Cu (${result.cableType})`, colors: [CONDUCTOR_COLORS.greenYellow] },
    { element: 'Tubo protector empotrado', detail: `${fmt(state.tubeDiameter)} mm de diámetro exterior${result.minimumTube == null ? ' mínimo' : ` · tabla 1 pide ${fmt(result.minimumTube)} mm`}` },
  ]
}

/** Elementos de la derivación individual: la fase y el neutro siguen al sistema cargado. */
export function diResultElements(state: LineState, result: ReturnType<typeof sizeLine>, system: 'three-phase' | 'single-phase'): ResultElement[] {
  const phase = result.effectiveSection ?? result.finalSection
  const pe = phase == null ? state.peSection : protectiveSection(phase)
  return [
    { element: 'Conductores de alimentación (fase + neutro)', detail: `${phase == null ? '—' : fmt(phase)} mm² Cu (${result.cableType})`, colors: system === 'three-phase' ? [...PHASES, CONDUCTOR_COLORS.blue] : [CONDUCTOR_COLORS.brown, CONDUCTOR_COLORS.blue] },
    { element: 'Conductor de protección (tierra / PE)', detail: `1 x ${fmt(pe)} mm² Cu (tipo ES07Z1-K, verde-amarillo)`, colors: [CONDUCTOR_COLORS.greenYellow] },
    { element: 'Hilo de mando (tarificación)', detail: `1 x ${fmt(state.controlSection)} mm² Cu (tipo ES07Z1-K, color rojo)`, colors: [CONDUCTOR_COLORS.red] },
    { element: 'Canalización y tubo protector', detail: `Tubo protector empotrado de diámetro exterior Ø ${fmt(state.tubeDiameter)} mm` },
  ]
}
