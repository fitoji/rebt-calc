'use client'

import { CONDUCTOR_COLORS, type ConductorColor, type ResultElement } from '../lib/line-conductor-colors.ts'
import { lgaNeutralSection, protectiveSection } from '@/lib/conductor-sections.ts'
import type { LineState } from '@/lib/line-state.ts'
import type { sizeLine } from '@/lib/line-sizing.ts'
import { fmt } from './line-format'

const PHASES = [CONDUCTOR_COLORS.brown, CONDUCTOR_COLORS.black, CONDUCTOR_COLORS.grey]

/** Subrayado del conductor: sólido si tiene un color, por tramos si son varios. */
function colorRule(colors: readonly ConductorColor[]) {
  if (colors.length === 1) return { background: colors[0].panel }
  const segment = 100 / colors.length
  const stops = colors.map((color, index) => `${color.panel} ${index * segment}% ${(index + 1) * segment}%`)
  return { background: `linear-gradient(90deg, ${stops.join(', ')})` }
}

/**
 * Conductores de la línea con el color físico que los identifica. La pinta la
 * tarjeta del rail: los colores se declaran una sola vez, junto a la línea.
 */
export function ConductorList({ elements }: { elements: readonly ResultElement[] }) {
  return (
    <>
      <ul className="divide-y divide-panel-line">
        {elements.map(item => (
          <li key={item.element} className="py-3 first:pt-0 last:pb-0">
            <span className="inline-block max-w-full align-top">
              <span className="block text-xs font-medium text-panel-foreground">{item.element}</span>
              {item.colors && item.colors.length > 0 && (
                <span aria-hidden="true" className="mt-1.5 block h-[3px] w-full rounded-full" style={colorRule(item.colors)} />
              )}
            </span>
            {item.colors && item.colors.length > 0 && (
              <p className="mt-1 text-[11px] leading-4 text-panel-muted">{item.colors.map(color => color.name).join(' · ')}</p>
            )}
            <p className="mt-1.5 text-xs leading-5 tabular-nums text-panel-foreground">{item.detail}</p>
          </li>
        ))}
      </ul>
      {elements.some(item => item.colors) && (
        <p className="mt-3 text-[11px] leading-4 text-panel-muted">Colores de identificación según la ITC-BT-19 §2.2. El RZ1-K unipolar de 0,6/1 kV se fabrica sin coloración: los colores se identifican en los extremos.</p>
      )}
    </>
  )
}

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
