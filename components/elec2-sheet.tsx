'use client'

import { ELEC2_BANDS, ELEC2_TRUNK_X, buildElec2Sheet } from '@/lib/elec2-sheet.mjs'
import { IdifPaths, PiaPaths, SurgePaths } from '@/components/elec2-symbols'

/**
 * El modelo ELEC-2 relleno: la plantilla del impreso con los valores del proyecto
 * encima.
 *
 * La plantilla es la imagen; esta capa dibuja solo lo que el formulario pide a
 * mano —potencias, receptores, secciones, PIA, diferenciales, IGA e ICP— en el
 * mismo `viewBox` que el SVG, así que cualquier cambio de la plantilla mantiene
 * la alineación sin tocar este archivo.
 *
 * Los símbolos vienen de `elec2-symbols.tsx`, trazados sobre la Guía BT-25: el
 * termomagnético se gira 90° porque en este impreso los circuitos bajan en
 * vertical, y el diferencial va horizontal, como en las figuras de la guía.
 */

const INK = '#111'
const FONT = 'Helvetica, Arial, Liberation Sans, sans-serif'

const number = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 2 })

type SheetData = NonNullable<ReturnType<typeof buildElec2Sheet>>

/** La barra de PIAs de la plantilla: donde terminan las columnas de circuito. */
const PIA_BUS_Y = 1010

/** Un número con el formato del impreso, o un guion si la celda queda pendiente. */
function value(input: number | null | undefined) {
  return typeof input === 'number' && Number.isFinite(input) ? number.format(input) : '—'
}

/** Parte un rótulo en líneas de `maxChars`, sin cortar palabras. */
function wrap(text: string, maxChars: number, maxLines = 5) {
  const words = text.split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let line = ''
  for (const word of words) {
    const next = line === '' ? word : `${line} ${word}`
    if (next.length <= maxChars || line === '') {
      line = next
    } else {
      lines.push(line)
      line = word
    }
    if (lines.length === maxLines) break
  }
  if (line !== '' && lines.length < maxLines) lines.push(line)
  return lines
}

/** La sección de la derivación individual, con el mismo criterio que los circuitos. */
function diSection(sheet: SheetData) {
  if (sheet.di.seccion == null) return null
  return `2X${number.format(sheet.di.seccion)}+${number.format(sheet.di.seccion)}`
}

export function Elec2Sheet({ sheet }: { sheet: SheetData | null }) {
  if (sheet == null) return null

  const diDetail = [
    sheet.di.potenciaKw == null ? null : `${value(sheet.di.potenciaKw)} kW`,
    diSection(sheet),
    sheet.di.intensidadA == null ? null : `In ${value(sheet.di.intensidadA)} A`,
    sheet.di.cable,
  ].filter(Boolean).join(' · ')

  return (
    <svg viewBox="0 0 1628 2323" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true" fill={INK} fontFamily={FONT}>
      {sheet.circuits.map((circuit, index) => circuit.receptor == null ? null : (
        <g key={index}>
          <text x={circuit.x + 8} y={ELEC2_BANDS.potencia.line} fontSize={16}>{value(circuit.potenciaKw)}</text>
          {wrap(circuit.receptor, 12).map((line, lineIndex) => (
            <text key={lineIndex} x={circuit.x + 8} y={ELEC2_BANDS.receptores.line + lineIndex * 17} fontSize={13}>{line}</text>
          ))}
          <text x={circuit.x + 8} y={ELEC2_BANDS.seccions.line} fontSize={14}>{circuit.seccion ?? '—'}</text>
          <text x={circuit.x + 26} y={ELEC2_BANDS.pia.line - 24} fontSize={14}>{circuit.piaA == null ? '—' : `${value(circuit.piaA)} A`}</text>
          <g transform={`translate(${circuit.x} 932) rotate(-90) scale(3) translate(-319.87 -155.144)`}>
            <PiaPaths />
          </g>
        </g>
      ))}

      {/* La derivación individual: alimenta el cuadro y no es una de las doce columnas. */}
      <text x={200} y={1236} fontSize={13} fontWeight="bold">DERIVACIÓN INDIVIDUAL</text>
      <text x={200} y={1258} fontSize={13}>{diDetail === '' ? '—' : diDetail}</text>

      {sheet.differentials.map((differential, index) => (
        <g key={`dif-${index}`}>
          <line x1={differential.x} y1={PIA_BUS_Y} x2={differential.x} y2={ELEC2_BANDS.diferencials.line} stroke={INK} strokeWidth={1.4} />
          <g transform={`translate(${differential.x + 95} 1156) scale(2) translate(-251.3 -240.296)`}>
            <IdifPaths />
          </g>
          <text x={differential.x + 6} y={1118} fontSize={13}>{differential.label ?? '—'}</text>
          {differential.circuits != null && (
            <text x={differential.x + 6} y={1198} fontSize={12}>{differential.circuits}</text>
          )}
        </g>
      ))}

      {sheet.surge.present && (
        <g>
          {/* El protector es un dispositivo en derivación: cuelga del tronco y su
              electrodo de tierra queda al final. Como el tronco es vertical, el
              símbolo del PDF —dibujado vertical— se gira 90°. */}
          <g transform={`translate(${ELEC2_TRUNK_X} 1080) rotate(90) scale(1.6) translate(-171.359 -276.252)`}>
            <SurgePaths />
          </g>
          <text x={ELEC2_TRUNK_X + 14} y={1086} fontSize={12}>{sheet.surge.label ?? 'tipo sin declarar'}</text>
        </g>
      )}

      <text x={902} y={1348} fontSize={15}>{sheet.igaA == null ? 'IGA —' : `${value(sheet.igaA)} A`}</text>
      <text x={882} y={1512} fontSize={15}>{sheet.icpA == null ? 'ICP —' : `${value(sheet.icpA)} A`}</text>

      {/* El tronco que une la alimentación con el cuadro, para que la lectura sea continua. */}
      <line x1={ELEC2_TRUNK_X} y1={PIA_BUS_Y} x2={ELEC2_TRUNK_X} y2={ELEC2_BANDS.diferencials.line} stroke={INK} strokeWidth={1.4} strokeDasharray="3 6" opacity={0.5} />
    </svg>
  )
}
