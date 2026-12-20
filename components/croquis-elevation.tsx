'use client'

import { formatPower } from '../lib/power-units.ts'
import {
  CROQUIS_GROUND_Y,
  CROQUIS_SHEET_NOTE,
  CROQUIS_VIEW_H,
  CROQUIS_VIEW_W,
  type CroquisSpec,
} from '../lib/croquis.ts'

/**
 * Elevación arquitectónica del proyecto como lámina SVG inline.
 *
 * El `spec` viene de `croquisSpec` (`lib/croquis.ts`), que concentra la
 * geometría, los elementos activos y todos los rótulos: este componente solo
 * dibuja. La lámina es un papel claro fijo dentro de la tarjeta; todos los
 * colores salen de `var(--croquis-*)` (sin hex propios) y el pie lleva la nota
 * fija «Croquis orientativo · sin escala» (`CROQUIS_SHEET_NOTE`).
 */
export interface CroquisElevationProps {
  /** Spec derivado por `croquisSpec`; si `isEmpty`, se muestra el estado vacío. */
  spec: CroquisSpec
}

const GY = CROQUIS_GROUND_Y
const PAPER = 'var(--croquis-paper)'
const INK = 'var(--croquis-ink)'
const LINE = 'var(--croquis-line)'
const MUTED = 'var(--croquis-muted)'
const ACCENT = 'var(--croquis-accent)'

const fill = (color: string) => ({ fill: color })
const stroke = (color: string) => ({ stroke: color })
const paint = (fillColor: string, strokeColor: string) => ({ fill: fillColor, stroke: strokeColor })

function DimH({ x1, x2, y, label }: { x1: number; x2: number; y: number; label: string }) {
  return (
    <g>
      <line x1={x1} y1={y} x2={x2} y2={y} style={stroke(INK)} strokeWidth={0.8} />
      <line x1={x1 - 4} y1={y + 4} x2={x1 + 4} y2={y - 4} style={stroke(INK)} strokeWidth={1.5} />
      <line x1={x2 - 4} y1={y + 4} x2={x2 + 4} y2={y - 4} style={stroke(INK)} strokeWidth={1.5} />
      <text
        x={(x1 + x2) / 2}
        y={y - 7}
        textAnchor="middle"
        fontSize={12}
        style={paint(INK, PAPER)}
        strokeWidth={5}
        paintOrder="stroke"
      >
        {label}
      </text>
    </g>
  )
}

function DimV({ x, y1, y2, label }: { x: number; y1: number; y2: number; label: string }) {
  const midY = (y1 + y2) / 2
  return (
    <g>
      <line x1={x} y1={y1} x2={x} y2={y2} style={stroke(INK)} strokeWidth={0.8} />
      <line x1={x - 4} y1={y1 + 4} x2={x + 4} y2={y1 - 4} style={stroke(INK)} strokeWidth={1.5} />
      <line x1={x - 4} y1={y2 + 4} x2={x + 4} y2={y2 - 4} style={stroke(INK)} strokeWidth={1.5} />
      <text
        transform={`rotate(-90 ${x - 8} ${midY})`}
        x={x - 8}
        y={midY}
        textAnchor="middle"
        fontSize={12}
        style={paint(INK, PAPER)}
        strokeWidth={5}
        paintOrder="stroke"
      >
        {label}
      </text>
    </g>
  )
}

function Window({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} style={paint(LINE, INK)} strokeWidth={1.2} />
      <line x1={x + w / 2} y1={y} x2={x + w / 2} y2={y + h} style={stroke(INK)} strokeWidth={1.2} />
      <line x1={x} y1={y + h / 2} x2={x + w} y2={y + h / 2} style={stroke(INK)} strokeWidth={0.7} />
    </g>
  )
}

function Door({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  const top = y - h
  return (
    <g>
      <rect x={x} y={top} width={w} height={h} style={paint(PAPER, INK)} strokeWidth={1.4} />
      <line x1={x + w / 2} y1={top} x2={x + w / 2} y2={y} style={stroke(INK)} strokeWidth={0.8} />
      <circle cx={x + w - 7} cy={y - h / 2} r={1.8} style={fill(INK)} />
      <circle cx={x + 7} cy={y - h / 2} r={1.8} style={fill(INK)} />
      <line x1={x - 12} y1={top - 4} x2={x + w + 12} y2={top - 4} style={stroke(INK)} strokeWidth={3} />
      <text x={x + w / 2} y={top - 9} textAnchor="middle" fontSize={8} style={fill(MUTED)} letterSpacing={1}>
        ACCESO
      </text>
    </g>
  )
}

function Car({ x, y }: { x: number; y: number }) {
  const w = 90
  return (
    <g style={stroke(INK)} strokeWidth={1.4}>
      <rect x={x} y={y - 20} width={w} height={15} rx={5} style={fill(LINE)} />
      <path d={`M ${x + 14} ${y - 20} L ${x + 23} ${y - 35} L ${x + 62} ${y - 35} L ${x + 75} ${y - 20} Z`} style={fill(LINE)} />
      <path d={`M ${x + 26} ${y - 22} L ${x + 32} ${y - 32} L ${x + 45} ${y - 32} L ${x + 45} ${y - 22} Z`} style={fill(PAPER)} strokeWidth={0.9} />
      <path d={`M ${x + 49} ${y - 22} L ${x + 49} ${y - 32} L ${x + 59} ${y - 32} L ${x + 66} ${y - 22} Z`} style={fill(PAPER)} strokeWidth={0.9} />
      <circle cx={x + 20} cy={y - 9} r={9} style={fill(PAPER)} />
      <circle cx={x + 20} cy={y - 9} r={3} style={fill('none')} strokeWidth={0.9} />
      <circle cx={x + w - 20} cy={y - 9} r={9} style={fill(PAPER)} />
      <circle cx={x + w - 20} cy={y - 9} r={3} style={fill('none')} strokeWidth={0.9} />
    </g>
  )
}

function ChargePost({ x, y, carX, carW }: { x: number; y: number; carX: number; carW: number }) {
  const bolt = `M ${x + 7} ${y - 50} l -5 9 h 4 l -3 8 l 8 -10 h -4 l 4 -7 Z`
  return (
    <g>
      <rect x={x} y={y - 58} width={14} height={58} style={paint(PAPER, INK)} strokeWidth={1.4} />
      <rect x={x + 3} y={y - 54} width={8} height={7} style={paint(LINE, INK)} strokeWidth={0.8} />
      <path d={bolt} style={fill(ACCENT)} />
      <circle cx={x + 7} cy={y - 22} r={3.5} style={paint('none', INK)} strokeWidth={1} />
      <path
        d={`M ${x + 14} ${y - 40} C ${x + 30} ${y - 46} ${carX + carW + 14} ${y - 44} ${carX + carW - 8} ${y - 20}`}
        style={paint('none', INK)}
        strokeWidth={1.6}
        strokeDasharray="3 2"
      />
      <text x={x + 7} y={y + 12} textAnchor="middle" fontSize={8} style={fill(MUTED)} letterSpacing={1}>
        EV
      </text>
    </g>
  )
}

function SurfaceBay({
  x, w, label, sign, electric,
}: { x: number; w: number; label: string; sign: string; electric: boolean }) {
  const carW = 90
  const carX = electric ? x + 24 : x + (w - carW) / 2
  return (
    <g>
      <line x1={x + 10} y1={GY} x2={x + 10} y2={GY - 78} style={stroke(INK)} strokeWidth={1.4} />
      <circle cx={x + 10} cy={GY - 88} r={11} style={paint(PAPER, INK)} strokeWidth={1.6} />
      <text x={x + 10} y={GY - 83} textAnchor="middle" fontSize={13} fontWeight={700} style={fill(INK)}>
        {sign}
      </text>
      <line x1={x + 20} y1={GY - 1} x2={x + 20} y2={GY - 12} style={stroke(INK)} strokeWidth={2} />
      <line x1={x + w - 4} y1={GY - 1} x2={x + w - 4} y2={GY - 12} style={stroke(INK)} strokeWidth={2} />
      <line x1={x + 20} y1={GY - 12} x2={x + w - 4} y2={GY - 12} style={stroke(INK)} strokeWidth={1} strokeDasharray="6 4" />
      <Car x={carX} y={GY} />
      {electric && <ChargePost x={x + w - 16} y={GY} carX={carX} carW={carW} />}
      <text x={x + w / 2} y={GY - 112} textAnchor="middle" fontSize={9} style={fill(MUTED)} letterSpacing={0.5}>
        {label}
      </text>
    </g>
  )
}

function Storefront({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  const nMull = Math.max(2, Math.round(w / 55))
  const doorX = x + w / 2 - 17
  return (
    <g>
      <path
        d={`M ${x - 8} ${y} L ${x + w + 8} ${y} L ${x + w + 2} ${y - 10} L ${x - 2} ${y - 10} Z`}
        style={paint(ACCENT, INK)}
        strokeWidth={1}
      />
      <line x1={x - 8} y1={y} x2={x + w + 8} y2={y} style={stroke(INK)} strokeWidth={1.4} />
      <rect x={x} y={y} width={w} height={h} style={paint(LINE, INK)} strokeWidth={1.6} />
      {Array.from({ length: nMull - 1 }, (_, i) => {
        const mx = x + ((i + 1) * w) / nMull
        return <line key={`mull-${i}`} x1={mx} y1={y} x2={mx} y2={y + h} style={stroke(INK)} strokeWidth={1.2} />
      })}
      <rect x={x} y={y + h} width={w} height={5} style={paint(PAPER, INK)} strokeWidth={1.2} />
      <rect x={doorX} y={y} width={34} height={h - 5} style={paint(PAPER, INK)} strokeWidth={1.4} />
      <line x1={doorX + 17} y1={y} x2={doorX + 17} y2={y + h - 5} style={stroke(INK)} strokeWidth={0.9} />
      <circle cx={doorX + 26} cy={y + (h - 5) / 2} r={1.8} style={fill(INK)} />
      <circle cx={doorX + 8} cy={y + (h - 5) / 2} r={1.8} style={fill(INK)} />
    </g>
  )
}

function UndergroundGarage({
  x, w, label, shaftX, shaftLabelEnd,
}: { x: number; w: number; label: string; shaftX: number; shaftLabelEnd: boolean }) {
  const ceilY = GY + 26
  const floorY = GY + 98
  const ductY = ceilY + 10
  const carX2 = x + 158
  return (
    <g>
      <rect x={x} y={GY + 1} width={w} height={floorY - GY - 1} style={fill(PAPER)} />

      <rect x={shaftX} y={GY - 34} width={16} height={34} style={paint(PAPER, INK)} strokeWidth={1.6} />
      <path
        d={`M ${shaftX + 8} ${GY - 26} L ${shaftX + 8} ${GY - 14} M ${shaftX + 4} ${GY - 19} L ${shaftX + 8} ${GY - 26} L ${shaftX + 12} ${GY - 19}`}
        style={paint('none', ACCENT)}
        strokeWidth={1.6}
      />
      <text
        x={shaftLabelEnd ? shaftX - 6 : shaftX + 14}
        y={shaftLabelEnd ? GY - 44 : GY - 22}
        textAnchor={shaftLabelEnd ? 'end' : 'start'}
        fontSize={8}
        style={fill(MUTED)}
        letterSpacing={0.5}
      >
        EXPULSIÓN AIRE
      </text>

      <path d={`M ${x} ${GY} V ${floorY} H ${x + w} V ${GY}`} style={paint('none', INK)} strokeWidth={3} />
      <line x1={x} y1={ceilY} x2={x + w} y2={ceilY} style={stroke(INK)} strokeWidth={3} />

      <rect x={x + 26} y={ductY} width={w - 70} height={7} style={paint(PAPER, INK)} strokeWidth={1.2} />
      {[70, 150, 230].map(dx => (
        <g key={`fan-${dx}`}>
          <circle cx={x + dx} cy={ductY + 3} r={8} style={paint(PAPER, INK)} strokeWidth={1.2} />
          <line x1={x + dx - 5} y1={ductY + 3} x2={x + dx + 5} y2={ductY + 3} style={stroke(INK)} strokeWidth={0.9} />
          <line x1={x + dx} y1={ductY - 2} x2={x + dx} y2={ductY + 8} style={stroke(INK)} strokeWidth={0.9} />
        </g>
      ))}
      <text x={x + 26} y={ductY + 21} fontSize={8} style={fill(MUTED)} letterSpacing={0.5}>
        CONDUCTO · VENT. FORZADA
      </text>

      <Car x={x + 52} y={floorY} />
      <Car x={carX2} y={floorY} />

      <line x1={x + w - 8} y1={GY + 2} x2={x + w - 48} y2={floorY - 2} style={stroke(INK)} strokeWidth={2.5} />
      <path d={`M ${x + w - 40} ${floorY - 12} l -8 4 l 8 4 Z`} style={fill(ACCENT)} />
      <text
        x={x + w - 22}
        y={GY + 46}
        textAnchor="end"
        fontSize={8}
        style={fill(MUTED)}
        letterSpacing={0.5}
        transform={`rotate(-65 ${x + w - 22} ${GY + 46})`}
      >
        RAMPA
      </text>

      <text x={x + w / 2} y={floorY + 14} textAnchor="middle" fontSize={9} style={fill(MUTED)} letterSpacing={0.5}>
        {label}
      </text>
    </g>
  )
}

function Building({ spec, startX, wallTop }: { spec: CroquisSpec; startX: number; wallTop: number }) {
  const { tipologia, geometry, hasLocals, hasDwellingWindows, windowsPerFloor } = spec
  const { totalW, unitW, units, floorH, levels } = geometry
  const floors = Array.from({ length: levels }, (_, f) => f)
  const wh = floorH >= 56 ? 34 : 22
  const sfH = Math.min(52, floorH - 18)
  const doorH = Math.min(50, floorH - 16)

  if (tipologia === 'edificio') {
    const x0 = startX
    const w = totalW
    const boxX = x0 + w * 0.58
    const nWin = windowsPerFloor
    const margin = 44
    const step = nWin > 1 ? (w - margin * 2) / (nWin - 1) : 0
    const doorW = 44
    const doorX = x0 + w / 2 - doorW / 2
    return (
      <g>
        <rect x={boxX} y={wallTop - 56} width={64} height={42} style={paint(PAPER, INK)} strokeWidth={1.5} />
        <rect x={boxX} y={wallTop - 56} width={64} height={10} fill="url(#croquis-roof-hatch)" style={stroke(INK)} strokeWidth={1} />
        <rect x={x0} y={wallTop - 14} width={w} height={14} fill="url(#croquis-roof-hatch)" style={stroke(INK)} strokeWidth={1.5} />
        <rect x={x0} y={wallTop} width={w} height={levels * floorH} style={paint(PAPER, INK)} strokeWidth={2} />
        {floors.slice(1).map(f => (
          <line
            key={`slab-${f}`}
            x1={x0}
            y1={GY - f * floorH}
            x2={x0 + w}
            y2={GY - f * floorH}
            style={stroke(INK)}
            strokeWidth={2.2}
          />
        ))}
        {floors.slice(1).map(f => (
          <text
            key={`level-${f}`}
            x={x0 - 14}
            y={GY - f * floorH - floorH / 2 + 3}
            textAnchor="end"
            fontSize={8}
            style={fill(MUTED)}
            letterSpacing={1}
          >
            {`PL. ${f + 1}`}
          </text>
        ))}
        {floors.map(f => {
          const bottom = GY - f * floorH
          const top = bottom - floorH
          const wy = top + (floorH - wh) / 2
          if (f === 0 && hasLocals) {
            return (
              <Storefront
                key={`floor-${f}`}
                x={x0 + 16}
                y={bottom - sfH - 5}
                w={w - 32}
                h={sfH}
              />
            )
          }
          return (
            <g key={`floor-${f}`}>
              {hasDwellingWindows && Array.from({ length: nWin }, (_, i) => {
                const wx = nWin > 1 ? x0 + margin + i * step - 12 : x0 + w / 2 - 12
                if (f === 0 && Math.abs(wx + 12 - (doorX + doorW / 2)) < 46) return null
                return <Window key={`win-${f}-${i}`} x={wx} y={wy} w={24} h={wh} />
              })}
              {f === 0 && <Door x={doorX} y={bottom} w={doorW} h={doorH} />}
            </g>
          )
        })}
      </g>
    )
  }

  const unitIndices = Array.from({ length: units }, (_, i) => i)
  return (
    <g>
      {unitIndices.map(i => {
        const x0 = startX + i * unitW
        const ovL = i === 0 ? 12 : 0
        const ovR = i === units - 1 ? 12 : 0
        const apexX = x0 + unitW / 2
        const roof = `M ${x0 - ovL} ${wallTop} L ${apexX} ${wallTop - 54} L ${x0 + unitW + ovR} ${wallTop} Z`
        const wx1 = x0 + 22
        const wx2 = x0 + unitW - 46
        return (
          <g key={`unit-${i}`}>
            <path d={roof} fill="url(#croquis-roof-hatch)" />
            <path d={roof} style={paint('none', INK)} strokeWidth={2} />
            <rect x={x0} y={wallTop} width={unitW} height={levels * floorH} style={paint(PAPER, INK)} strokeWidth={2} />
            {i > 0 && (
              <line
                x1={x0}
                y1={wallTop}
                x2={x0}
                y2={GY}
                style={stroke(INK)}
                strokeWidth={1}
                strokeDasharray="5 4"
              />
            )}
            {floors.slice(1).map(f => (
              <line
                key={`fl-${f}`}
                x1={x0}
                y1={GY - f * floorH}
                x2={x0 + unitW}
                y2={GY - f * floorH}
                style={stroke(INK)}
                strokeWidth={0.9}
              />
            ))}
            {floors.map(f => {
              const bottom = GY - f * floorH
              const top = bottom - floorH
              const wy = top + (floorH - wh) / 2
              if (f === 0 && hasLocals) {
                return (
                  <Storefront
                    key={`floor-${f}`}
                    x={x0 + 14}
                    y={bottom - sfH - 5}
                    w={unitW - 28}
                    h={sfH}
                  />
                )
              }
              if (f === 0) {
                return (
                  <g key={`floor-${f}`}>
                    {hasDwellingWindows && (
                      <>
                        <Window x={wx1} y={wy} w={24} h={wh} />
                        <Window x={wx2} y={wy} w={24} h={wh} />
                      </>
                    )}
                    <Door x={x0 + unitW / 2 - 17} y={bottom} w={34} h={doorH} />
                  </g>
                )
              }
              return (
                <g key={`floor-${f}`}>
                  {hasDwellingWindows && (
                    <>
                      <Window x={wx1} y={wy} w={24} h={wh} />
                      <Window x={wx2} y={wy} w={24} h={wh} />
                    </>
                  )}
                </g>
              )
            })}
            {tipologia === 'adosada' && (
              <text x={x0 + unitW / 2} y={GY + 32} textAnchor="middle" fontSize={8} style={fill(MUTED)} letterSpacing={1}>
                {i === 0 ? 'VIVIENDA A' : 'VIVIENDA B'}
              </text>
            )}
          </g>
        )
      })}
    </g>
  )
}

function NorthRose() {
  const cx = CROQUIS_VIEW_W - 56
  const cy = 58
  return (
    <g>
      <circle cx={cx} cy={cy} r={18} style={paint(PAPER, INK)} strokeWidth={1.2} />
      <path
        d={`M ${cx} ${cy - 14} L ${cx + 6} ${cy + 8} L ${cx} ${cy + 2} L ${cx - 6} ${cy + 8} Z`}
        style={fill(ACCENT)}
      />
      <text x={cx} y={36} textAnchor="middle" fontSize={10} style={fill(INK)}>
        N
      </text>
    </g>
  )
}

function TitleBlock({ spec }: { spec: CroquisSpec }) {
  const { titleBlock, labels } = spec
  const x = CROQUIS_VIEW_W - 36 - 256
  const y = CROQUIS_VIEW_H - 14 - 82
  const tx = x + 16
  return (
    <g>
      <rect x={x} y={y} width={256} height={82} style={paint(PAPER, INK)} strokeWidth={1.2} />
      <rect x={x} y={y} width={4} height={82} style={fill(ACCENT)} />
      <text x={tx} y={y + 16} fontSize={11} fontWeight={600} style={fill(INK)} letterSpacing={0.5}>
        {labels.title}
      </text>
      <text x={tx} y={y + 29} fontSize={8.5} style={fill(MUTED)} letterSpacing={0.3}>
        {labels.subtitle}
      </text>
      <text x={tx} y={y + 42} fontSize={8.5} style={fill(INK)} letterSpacing={0.2}>
        {`P total ${formatPower(titleBlock.powerW, 'kW')} · ${titleBlock.homes} viv. · ${titleBlock.levels} plant.`}
      </text>
      <text x={tx} y={y + 55} fontSize={8.5} style={fill(INK)} letterSpacing={0.2}>
        {`${titleBlock.totalSpots} plazas · ${titleBlock.garageCount} garajes · ${titleBlock.localsCount} locales`}
      </text>
      <text x={tx} y={y + 70} fontSize={8} style={fill(MUTED)} letterSpacing={0.2}>
        {labels.sheetNote}
      </text>
    </g>
  )
}

export function CroquisElevation({ spec }: CroquisElevationProps) {
  if (spec.isEmpty) {
    return (
      <figure className="w-full" style={{ backgroundColor: PAPER, color: INK }}>
        <p className="px-3 py-6 text-sm" style={{ color: MUTED }}>
          Sin datos del edificio todavía.
        </p>
        <figcaption className="px-3 pb-2 text-xs" style={{ color: MUTED }}>
          {CROQUIS_SHEET_NOTE}
        </figcaption>
      </figure>
    )
  }

  const { geometry, labels } = spec
  const { totalW, floorH, levels } = geometry
  const startX = (CROQUIS_VIEW_W - totalW) / 2
  const wallTop = GY - levels * floorH

  const parkingX = CROQUIS_VIEW_W - 36 - 136
  const naturalMax = spec.hasForcedGarage ? 140 : 200
  const naturalW = Math.min(naturalMax, Math.max(110, startX - 44 - 16))
  const shaftX = spec.hasNaturalGarage ? 44 + naturalW + 8 : 44 + 8

  const description = [
    `${labels.title}. ${labels.subtitle}.`,
    labels.sheetNote ? `${labels.sheetNote}.` : '',
    labels.surfaceParking,
    labels.naturalGarage,
    labels.forcedGarage,
    labels.locals,
    labels.ev,
  ].filter(Boolean).join(' ')

  return (
    <figure className="w-full" style={{ backgroundColor: PAPER, color: INK }}>
      <svg
        viewBox={`0 0 ${CROQUIS_VIEW_W} ${CROQUIS_VIEW_H}`}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        className="h-auto w-full select-none"
      >
        <title>{`${labels.title} · ${labels.subtitle}`}</title>
        <desc>{description}</desc>
        <defs>
          <pattern id="croquis-grid" width={25} height={25} patternUnits="userSpaceOnUse">
            <path d="M 25 0 L 0 0 0 25" style={paint('none', LINE)} strokeWidth={1} opacity={0.65} />
          </pattern>
          <pattern id="croquis-roof-hatch" width={8} height={8} patternUnits="userSpaceOnUse">
            <path d="M 0 8 L 8 0" style={paint('none', INK)} strokeWidth={0.6} opacity={0.45} />
          </pattern>
          <pattern id="croquis-earth-hatch" width={7} height={7} patternUnits="userSpaceOnUse">
            <path d="M 0 7 L 7 0" style={paint('none', INK)} strokeWidth={0.7} opacity={0.6} />
          </pattern>
        </defs>

        <rect width={CROQUIS_VIEW_W} height={CROQUIS_VIEW_H} style={fill(PAPER)} />
        <rect width={CROQUIS_VIEW_W} height={CROQUIS_VIEW_H} fill="url(#croquis-grid)" opacity={0.55} />

        <text x={40} y={46} fontSize={14} fontWeight={600} style={fill(INK)} letterSpacing={2.5}>
          {labels.title}
        </text>
        <text x={40} y={66} fontSize={10} style={fill(MUTED)} letterSpacing={1.5}>
          {labels.subtitle}
        </text>
        {labels.locals && (
          <text x={40} y={82} fontSize={8.5} style={fill(MUTED)} letterSpacing={0.3}>
            {labels.locals}
          </text>
        )}
        {labels.ev && (
          <text x={40} y={labels.locals ? 96 : 82} fontSize={8.5} style={fill(MUTED)} letterSpacing={0.3}>
            {labels.ev}
          </text>
        )}

        <NorthRose />

        <line x1={36} y1={GY} x2={CROQUIS_VIEW_W - 36} y2={GY} style={stroke(INK)} strokeWidth={2.5} />
        <rect x={36} y={GY} width={CROQUIS_VIEW_W - 72} height={12} fill="url(#croquis-earth-hatch)" opacity={0.8} />

        <Building spec={spec} startX={startX} wallTop={wallTop} />

        {spec.hasNaturalGarage && spec.labels.naturalGarage && (
          <SurfaceBay x={44} w={naturalW} label={spec.labels.naturalGarage} sign="G" electric={false} />
        )}
        {spec.hasSurfaceParking && (
          <SurfaceBay
            x={parkingX}
            w={136}
            label={spec.labels.surfaceParking}
            sign="P"
            electric={spec.hasEv}
          />
        )}
        {spec.hasForcedGarage && spec.forcedGarage && (
          <UndergroundGarage
            x={44}
            w={330}
            label={spec.labels.forcedGarage}
            shaftX={shaftX}
            shaftLabelEnd={spec.hasNaturalGarage}
          />
        )}

        <DimH x1={startX} x2={startX + totalW} y={GY + 20} label={labels.width} />
        <DimV x={startX + totalW + 34} y1={wallTop} y2={GY} label={labels.height} />

        <TitleBlock spec={spec} />
      </svg>
      <figcaption className="px-3 pb-2 text-xs" style={{ color: MUTED }}>
        {CROQUIS_SHEET_NOTE}
      </figcaption>
    </figure>
  )
}

export default CroquisElevation
