'use client'

import { type ConductorColor, type ResultElement } from '../lib/line-conductor-colors.ts'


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
