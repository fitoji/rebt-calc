'use client'

import { ELEC2_CIRCUIT_CONDUCTORS, ELEC2_CIRCUIT_X, ELEC2_LABEL_Y, ELEC2_TRUNK_X, buildElec2Sheet } from '@/lib/elec2-sheet.ts'
import { CONTACT_OFFSET, Elec2Surge, Elec2Switch } from '@/components/elec2-symbols'

const FONT = 'Helvetica, Arial, Liberation Sans, sans-serif'
const BLUE = '#1475a2'
const RED = '#b3382c'
const OCHRE = '#806516'
const INK = '#202020'
const PE = '#287848'
const SPARE = '10 5.7'

/**
 * Caja libre del cajetín donde entra el logo de la empresa instaladora.
 * Coordenadas de `public/elec2_esquema_unifilar_v3.svg` (viewBox 1628 × 2323):
 * la columna derecha del cajetín va de x = 1180 a 1615,5, entre la banda de
 * sellos (y = 1828,6) y la de fecha y firma (y = 2127). Esa zona no tiene
 * rótulos ni líneas de la plantilla; el logo se ajusta con
 * preserveAspectRatio="xMidYMid meet" sin deformarse y queda dentro del
 * cajetín, así que «Ocultar cajetín» lo recorta junto con él.
 */
const ELEC2_LOGO_BOX = { x: 1204, y: 1852, width: 388, height: 252 }

const PIA_Y = 931
const PIA_BUS_Y = 1010
const RCD_Y = 1081
const RCD_BUS_Y = 1142
const UPSTREAM_RCD_Y = 1195
const SURGE_Y = 1256
const PE_Y = 866.5

const number = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 2 })
type SheetData = NonNullable<ReturnType<typeof buildElec2Sheet>>

function value(input: number | null | undefined) {
  return typeof input === 'number' && Number.isFinite(input) ? number.format(input) : '—'
}

function VerticalText({ x, y, size, color, children, maxWidth }: {
  x: number; y: number; size: number; color: string; children: string; maxWidth?: number
}) {
  // Wrap long receiver names into parallel vertical lines, as in the reference.
  const measure = (line: string) => line.length * size * 0.65
  const lines: string[] = []
  if (maxWidth == null || measure(children) <= maxWidth) {
    lines.push(children)
  } else {
    let line = ''
    for (const word of children.split(/\s+/)) {
      const next = line ? `${line} ${word}` : word
      if (line && measure(next) > maxWidth) {
        lines.push(line)
        line = word
      } else {
        line = next
      }
    }
    lines.push(line)
  }
  return lines.map((line, index) => {
    const lineX = x + (index - (lines.length - 1) / 2) * (size + 2)
    const textLength = maxWidth != null && measure(line) > maxWidth ? maxWidth : undefined
    return (
      <text key={index} x={lineX} y={y} fontSize={size} fill={color} textAnchor="middle" dominantBaseline="central"
        transform={`rotate(-90 ${lineX} ${y})`} textLength={textLength} lengthAdjust={textLength == null ? undefined : 'spacingAndGlyphs'}>
        {line}
      </text>
    )
  })
}

function Wire({ d, spare = false, earth = false }: { d: string; spare?: boolean; earth?: boolean }) {
  return <path d={d} fill="none" stroke={earth && !spare ? PE : INK} strokeWidth={earth ? 1.6 : 2.2}
    strokeDasharray={spare ? (earth ? '1.3 2.7' : SPARE) : undefined} />
}

function ConductorMarks({ x, y, count }: { x: number; y: number; count: number }) {
  const marks = Array.from({ length: count }, (_, index) => {
    const midY = y + (index - (count - 1) / 2) * 10
    // Keep the strokes clear of the parallel PE line, 6.5 units to the right.
    return `M${x - 13} ${midY + 10}l17 -14`
  }).join('')
  return <path d={marks} fill="none" stroke={RED} strokeWidth="1.9" />
}

/** Draws the same conductors and labels for the preview and the exported PDF. */
export function Elec2Sheet({ sheet, fontScale = 1, logo }: { sheet: SheetData | null; fontScale?: number; logo?: string | null }) {
  const size = (base: number) => Math.round(base * fontScale * 10) / 10
  const trunk = ELEC2_TRUNK_X
  const differentials = sheet?.differentials ?? []
  const upstream = sheet?.upstreamDifferentials ?? []
  const upstreamScale = 1 / Math.max(1, upstream.length * 0.8)
  const upstreamGap = 74 * upstreamScale
  const upstreamPositions = upstream.map((_, index) => UPSTREAM_RCD_Y + (index - (upstream.length - 1) / 2) * upstreamGap)
  const upstreamOffset = CONTACT_OFFSET * upstreamScale
  const upstreamWire = upstreamPositions.reduce(
    (path, y) => `${path}V${y - upstreamOffset}M${trunk} ${y + upstreamOffset}`,
    `M${trunk} ${RCD_BUS_Y}`,
  ) + 'V1297'

  return (
    <svg id="elec2-sheet-layer" viewBox="0 0 1628 2323" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true" fontFamily={FONT}>
      {/* The PDF inserts this group into the template, which sets root stroke. */}
      <g stroke="none">
        <Wire d={`M230.5 ${PE_Y}H1520V1636`} earth spare={sheet == null} />
        <Wire d={`M${trunk} 1389V1483M${trunk} 1526V1606`} spare={sheet == null} />

        {sheet == null ? (
          <>
            <Wire d={`M224 ${PIA_BUS_Y}H1442M517 1096V1156H1150V1096M${trunk} ${PIA_BUS_Y}V1297`} spare />
            {ELEC2_CIRCUIT_X.map(x => (
              <g key={x}>
                <Wire d={`M${x} 571V895M${x} 967V${PIA_BUS_Y}`} spare />
                <Wire d={`M${x + 6.5} 572V${PE_Y}`} earth spare />
              </g>
            ))}
          </>
        ) : (
          <>
            {sheet.circuits.map(circuit => {
              const { x } = circuit
              const section = circuit.seccion ?? '—'
              // Keep the complete section and tube diameter above the conductor marks.
              const sectionSize = Math.min(size(16), 190 / (section.length * 0.65))
              return circuit.code == null ? (
                <g key={x}>
                  <Wire d={`M${x} 571V895M${x} 967V${PIA_BUS_Y}`} spare />
                  <Wire d={`M${x + 6.5} 572V${PE_Y}`} earth spare />
                </g>
              ) : (
                <g key={x}>
                  <Wire d={`M${x + 6.5} 571V${PE_Y}`} earth />
                  <Wire d={`M${x} 571V${PIA_Y - CONTACT_OFFSET}M${x} ${PIA_Y + CONTACT_OFFSET}V${PIA_BUS_Y}`} />
                  <ConductorMarks x={x} y={808} count={ELEC2_CIRCUIT_CONDUCTORS} />
                  <Elec2Switch x={x} y={PIA_Y} />
                  <VerticalText x={x} y={ELEC2_LABEL_Y.power} size={size(17)} color={BLUE}>{value(circuit.potenciaKw)}</VerticalText>
                  <VerticalText x={x} y={ELEC2_LABEL_Y.receiver} size={size(16)} color={OCHRE} maxWidth={302}>{circuit.name ?? circuit.code}</VerticalText>
                  <VerticalText x={x - 15} y={ELEC2_LABEL_Y.section} size={sectionSize} color={RED}>{section}</VerticalText>
                  <VerticalText x={x + 16} y={PIA_Y} size={size(16)} color={RED}>{circuit.piaA == null ? '—' : `${value(circuit.piaA)} A`}</VerticalText>
                </g>
              )
            })}

            <Wire d={upstreamWire} />
            {differentials.length > 0 && (
              <Wire d={`M${Math.min(trunk, ...differentials.map(device => device.x))} ${RCD_BUS_Y}H${Math.max(trunk, ...differentials.map(device => device.x))}`} />
            )}
            {differentials.map(({ x, columns, label }, index) => (
              <g key={index}>
                {columns.length > 0
                  ? <Wire d={`M${columns[0]} ${PIA_BUS_Y}H${columns[columns.length - 1]}M${x} ${PIA_BUS_Y}V${RCD_Y - CONTACT_OFFSET}`} />
                  : <Wire d={`M${x} ${RCD_Y - 47}V${RCD_Y - CONTACT_OFFSET}`} />}
                {columns.length > 1 && !columns.includes(x) && <circle cx={x} cy={PIA_BUS_Y} r="3" fill={INK} />}
                {columns.length > 2 && columns.slice(1, -1).map(column => <circle key={column} cx={column} cy={PIA_BUS_Y} r="3" fill={INK} />)}
                <Wire d={`M${x} ${RCD_Y + CONTACT_OFFSET}V${RCD_BUS_Y}`} />
                <Elec2Switch x={x} y={RCD_Y} differential />
                <VerticalText x={x + 44} y={RCD_Y} size={size(16)} color={RED}>{label ?? '—'}</VerticalText>
              </g>
            ))}
            {upstream.map(({ label }, index) => (
              <g key={index}>
                <Elec2Switch x={trunk} y={upstreamPositions[index]} differential scale={upstreamScale} />
                <VerticalText x={trunk + 44} y={upstreamPositions[index]} size={size(Math.max(10, 16 * upstreamScale))} color={RED}>{label ?? '—'}</VerticalText>
              </g>
            ))}

            {sheet.surge.present && (
              <g>
                <Elec2Surge x={trunk} y={SURGE_Y} />
                <text x={trunk - 84} y={SURGE_Y + 28} textAnchor="middle" fontSize={size(14)} fill={BLUE}>
                  {sheet.surge.label ?? 'tipo sin declarar'}
                </text>
              </g>
            )}

            <VerticalText x={791} y={1343} size={size(17)} color={RED}>{value(sheet.igaA)}</VerticalText>
            {sheet.icpA != null && (
              <VerticalText x={832} y={1504} size={size(15)} color={RED}>{value(sheet.icpA)}</VerticalText>
            )}
            {sheet.di.seccionTexto != null && (
              <VerticalText x={886} y={1499} size={size(17)} color={RED}>{sheet.di.seccionTexto}</VerticalText>
            )}

            {sheet.header.seccionDi != null && (
              <text x={620} y={1828} textAnchor="middle" fontSize={size(17)} fill={RED}>{sheet.header.seccionDi}</text>
            )}
            {sheet.header.tensionV != null && (
              <text x={988} y={1828} textAnchor="middle" fontSize={size(17)} fill={RED}>{`${value(sheet.header.tensionV)} V`}</text>
            )}
            {sheet.header.emplazamiento != null && (
              <text x={806} y={1902} textAnchor="middle" fontSize={size(17)} fill={RED}>{sheet.header.emplazamiento}</text>
            )}
          </>
        )}
        {logo && (
          <image
            href={logo}
            x={ELEC2_LOGO_BOX.x}
            y={ELEC2_LOGO_BOX.y}
            width={ELEC2_LOGO_BOX.width}
            height={ELEC2_LOGO_BOX.height}
            preserveAspectRatio="xMidYMid meet"
          />
        )}
      </g>
    </svg>
  )
}
