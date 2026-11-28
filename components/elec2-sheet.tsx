'use client'

import { ELEC2_BANDS, ELEC2_TRUNK_X, buildElec2Sheet } from '@/lib/elec2-sheet.mjs'
import { IdifPaths, PiaPaths, SurgePaths } from '@/components/elec2-symbols'

/**
 * El modelo ELEC-2 relleno: la plantilla del impreso con los valores del proyecto
 * encima.
 *
 * La plantilla es la imagen; esta capa escribe solo lo que el formulario pide a
 * mano, en el mismo `viewBox` que el SVG. El formato sigue a los ELEC-2 rellenos
 * de referencia (`design/referencias/elec2-basica.pdf` y `elec2-elevada.pdf`):
 * cada columna de circuito lleva su potencia, su receptor y su sección **en
 * vertical**, y el cajetín se completa con lo que declara la app.
 *
 * Los símbolos vienen de `elec2-symbols.tsx`, trazados sobre la Guía BT-25
 * (`design/referencias/guia-bt-25.pdf`). El termomagnético se gira 90° porque en
 * este impreso los circuitos bajan en vertical; el diferencial y el protector van
 * en serie sobre el tronco, en el orden de la Figura A (ICP → IGA →
 * sobretensiones → IDif → PIAs).
 */

const FONT = 'Helvetica, Arial, Liberation Sans, sans-serif'

// La referencia rellena a mano con tres tintas: azul para las potencias y los
// calibres de cabecera, rojo para las secciones y los PIA, y ocre para los
// receptores. Se conserva ese código para que la hoja se lea igual.
const BLUE = '#1a7fb5'
const RED = '#b3382c'
const OCHRE = '#b8962f'

const number = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 2 })

type SheetData = NonNullable<ReturnType<typeof buildElec2Sheet>>

/** La barra de PIAs de la plantilla: donde terminan las columnas de circuito. */
const PIA_BUS_Y = 1010

/** Un número con el formato del impreso, o un guion si la celda queda pendiente. */
function value(input: number | null | undefined) {
  return typeof input === 'number' && Number.isFinite(input) ? number.format(input) : '—'
}

/**
 * Un rótulo vertical: se escribe de abajo hacia arriba, como en el impreso, con
 * el arranque en `y` y la columna en `x`.
 */
function VerticalText({ x, y, size, color, children }: { x: number, y: number, size: number, color: string, children: string }) {
  return (
    <text x={x} y={y} fontSize={size} fill={color} transform={`rotate(-90 ${x} ${y})`}>{children}</text>
  )
}

export function Elec2Sheet({ sheet, fontScale = 1 }: { sheet: SheetData | null, fontScale?: number }) {
  if (sheet == null) return null

  const size = (base: number) => Math.round(base * fontScale * 10) / 10

  return (
    <svg id="elec2-sheet-layer" viewBox="0 0 1628 2323" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true" fontFamily={FONT}>
      {/* La plantilla declara `stroke="#000" stroke-width="2,4"` en su raíz. Al
          fusionar esta capa dentro de ese SVG —para el PDF— los textos heredarían
          ese trazo y se comerían el relleno de color. El grupo lo corta. */}
      <g stroke="none">
      {sheet.circuits.map((circuit, index) => circuit.code == null ? null : (
        <g key={index}>
          <VerticalText x={circuit.x + 12} y={ELEC2_BANDS.potencia.bottom - 24} size={size(15)} color={BLUE}>{value(circuit.potenciaKw)}</VerticalText>
          <VerticalText x={circuit.x + 12} y={ELEC2_BANDS.receptores.bottom - 16} size={size(13)} color={OCHRE}>{circuit.name ?? circuit.code}</VerticalText>
          <VerticalText x={circuit.x + 12} y={ELEC2_BANDS.seccions.bottom - 8} size={size(14)} color={RED}>{circuit.seccion ?? '—'}</VerticalText>
          <g transform={`translate(${circuit.x} ${PIA_BUS_Y - 72}) rotate(-90) scale(3) translate(-319.87 -155.144)`}>
            <PiaPaths />
          </g>
          <VerticalText x={circuit.x + 26} y={PIA_BUS_Y - 8} size={size(13)} color={RED}>{circuit.piaA == null ? '—' : `${value(circuit.piaA)} A`}</VerticalText>
        </g>
      ))}

      {sheet.differentials.map((differential, index) => (
        <g key={`dif-${index}`}>
          {/* En serie sobre el conductor, como la guía: el diferencial se gira 90°
              para que su eje coincida con la línea y quede entre el protector y la
              barra de PIAs. */}
          <g transform={`translate(${differential.x} 1100) rotate(90) scale(1.2) translate(-251.3 -240.296)`}>
            <IdifPaths />
          </g>
          <VerticalText x={differential.x + 30} y={1140} size={size(13)} color={BLUE}>{differential.label ?? '—'}</VerticalText>
          {differential.circuits != null && (
            <VerticalText x={differential.x + 52} y={1140} size={size(11)} color={BLUE}>{differential.circuits}</VerticalText>
          )}
        </g>
      ))}

      {sheet.surge.present && (
        <g>
          {/* En serie sobre la misma línea, entre el IGA y el diferencial. El eje del
              símbolo es vertical y su borne de fase está arriba, así que se apoya en
              el conductor sin girarlo. */}
          <g transform={`translate(${ELEC2_TRUNK_X} 1178) scale(1.4) translate(-171.359 -276.252)`}>
            <SurgePaths />
          </g>
          <VerticalText x={ELEC2_TRUNK_X + 34} y={1262} size={size(12)} color={BLUE}>{sheet.surge.label ?? 'tipo sin declarar'}</VerticalText>
        </g>
      )}

      {/* El calibre del IGA va dentro de su caja, y la sección de la derivación
          individual junto a la caja del ICP, como en los impresos rellenos. */}
      <VerticalText x={870} y={1372} size={size(15)} color={BLUE}>{sheet.igaA == null ? '—' : value(sheet.igaA)}</VerticalText>
      {sheet.di.seccionTexto != null && (
        <VerticalText x={782} y={1478} size={size(12)} color={RED}>{sheet.di.seccionTexto}</VerticalText>
      )}

      {/* Cajetín: lo que la app declara y el impreso pide. */}
      {sheet.header.seccionDi != null && (
        <text x={455} y={1806} fontSize={size(13)} fill={RED} fontFamily={FONT}>{sheet.header.seccionDi}</text>
      )}
      {sheet.header.tensionV != null && (
        <text x={826} y={1806} fontSize={size(13)} fill={RED} fontFamily={FONT}>{`${value(sheet.header.tensionV)}v`}</text>
      )}
      {sheet.header.emplazamiento != null && (
        <text x={160} y={1902} fontSize={size(14)} fill={RED} fontFamily={FONT}>{sheet.header.emplazamiento}</text>
      )}
      </g>
    </svg>
  )
}
