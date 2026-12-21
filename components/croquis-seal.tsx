'use client'

import type { CroquisSpec } from '../lib/croquis.ts'

/**
 * Sello compacto del croquis del proyecto para el encabezado de cada tarjeta
 * de la pestaña Proyectos (T10, artboard `05-sello-encabezado.html`).
 *
 * Dibuja sólo la silueta reconocible del edificio en una caja de 56 px
 * (`viewBox="0 0 120 84"`): bloque con plantas y local para `edificio`,
 * vivienda con un aguilón para `aislada`, dos aguilones para `adosada`, con
 * pistas de garaje subterráneo, coche de aparcamiento y poste de recarga EV.
 * Todos los colores salen de `var(--croquis-*)`; no hay texto dentro del SVG.
 */
export interface CroquisSealProps {
  spec: CroquisSpec
}

const PAPER = 'var(--croquis-paper)'
const INK = 'var(--croquis-ink)'
const LINE = 'var(--croquis-line)'
const ACCENT = 'var(--croquis-accent)'

const fill = (color: string) => ({ fill: color })
const stroke = (color: string) => ({ stroke: color })
const paint = (fillColor: string, strokeColor: string) => ({ fill: fillColor, stroke: strokeColor })
const nss = { vectorEffect: 'non-scaling-stroke' as const }

const LEVEL_WORDS = ['cero', 'una', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez'] as const

function floorsPhrase(levels: number): string {
  if (levels === 1) return 'de una planta'
  return `de ${LEVEL_WORDS[levels] ?? String(levels)} plantas`
}

function joinSpanish(parts: readonly string[]): string {
  if (parts.length <= 1) return parts[0] ?? ''
  return `${parts.slice(0, -1).join(', ')} y ${parts.at(-1)}`
}

/** Etiqueta accesible en español que describe la silueta dibujada. */
function croquisSealLabel(spec: CroquisSpec): string {
  if (spec.isEmpty) return 'Croquis del proyecto: sin datos del edificio todavía'

  const levels = spec.geometry.levels
  let head: string
  if (spec.tipologia === 'aislada') {
    head = `vivienda unifamiliar aislada ${floorsPhrase(levels)} con cubierta a dos aguas`
  } else if (spec.tipologia === 'adosada') {
    head = `viviendas adosadas ${floorsPhrase(levels)} con cubierta a dos aguas`
  } else if (!spec.hasDwellingWindows) {
    head = spec.hasLocals
      ? spec.titleBlock.localsCount > 1
        ? `edificio en planta baja con ${spec.titleBlock.localsCount} locales, sin viviendas`
        : 'local comercial en planta baja, sin viviendas'
      : 'edificio sin viviendas'
  } else {
    head = `edificio en bloque ${floorsPhrase(levels)}`
  }

  const extras: string[] = []
  if (spec.hasLocals && (spec.tipologia !== 'edificio' || spec.hasDwellingWindows)) {
    extras.push('local en planta baja')
  }
  if (spec.hasForcedGarage) extras.push('garaje subterráneo')
  else if (spec.hasNaturalGarage) extras.push('garaje')
  if (spec.hasSurfaceParking) extras.push('aparcamiento')
  if (spec.hasEv) extras.push('poste de recarga de vehículo eléctrico')

  const suffix = extras.length === 0 ? '' : ` con ${joinSpanish(extras)}`
  return `Croquis del proyecto: ${head}${suffix}`
}

function GroundLine() {
  return <line {...nss} x1={4} y1={72} x2={116} y2={72} style={stroke(INK)} strokeWidth={1.4} />
}

function ParkingCar({ x, y, w }: { x: number; y: number; w: number }) {
  const bodyH = 6.5
  return (
    <g>
      <rect {...nss} x={x} y={y} width={w} height={bodyH} rx={2} style={paint(LINE, INK)} strokeWidth={1} />
      <path
        {...nss}
        d={`M ${x + 4} ${y} L ${x + 6.5} ${y - 5} H ${x + w - 4.5} L ${x + w - 2} ${y} Z`}
        style={paint(LINE, INK)}
        strokeWidth={1}
      />
      <circle {...nss} cx={x + 6} cy={y + bodyH + 0.8} r={2.4} style={paint(PAPER, INK)} strokeWidth={1} />
      <circle {...nss} cx={x + w - 6} cy={y + bodyH + 0.8} r={2.4} style={paint(PAPER, INK)} strokeWidth={1} />
      <line {...nss} x1={x + 3} y1={y + bodyH / 2} x2={x + w - 3} y2={y + bodyH / 2} style={stroke(INK)} strokeWidth={0.7} />
    </g>
  )
}

function EvPost({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <rect {...nss} x={x} y={y} width={5} height={18} style={paint(PAPER, INK)} strokeWidth={1.1} />
      <path
        {...nss}
        d={`M ${x + 2.5} ${y + 3} L ${x + 1} ${y + 8} H ${x + 3.5} L ${x + 1.8} ${y + 13}`}
        style={stroke(ACCENT)}
        strokeWidth={1.2}
      />
      <path
        {...nss}
        d={`M ${x} ${y + 9} C ${x - 3} ${y + 9} ${x - 5} ${y + 10} ${x - 8} ${y + 10}`}
        style={stroke(INK)}
        strokeWidth={0.8}
        strokeDasharray="1.5 1.5"
      />
    </g>
  )
}

function GaragePit({ x, width }: { x: number; width: number }) {
  return (
    <g>
      <path {...nss} d={`M ${x} 72 V 81 H ${x + width} V 72`} style={paint('none', INK)} strokeWidth={1.4} />
      <rect {...nss} x={x + 8} y={75.5} width={18} height={4.5} rx={1.6} style={paint(LINE, INK)} strokeWidth={0.9} />
      <path
        {...nss}
        d={`M ${x + 11} 75.5 L ${x + 12.5} 72.5 H ${x + 21} L ${x + 22.5} 75.5 Z`}
        style={paint(LINE, INK)}
        strokeWidth={0.8}
      />
      <circle {...nss} cx={x + 12.5} cy={80} r={1.4} style={paint(PAPER, INK)} strokeWidth={0.7} />
      <circle {...nss} cx={x + 21.5} cy={80} r={1.4} style={paint(PAPER, INK)} strokeWidth={0.7} />
    </g>
  )
}

function GableUnit({
  x, width, wallTop, bodyH, levels, roofH, overhang, hasLocals, partyWall = false,
}: {
  x: number
  width: number
  wallTop: number
  bodyH: number
  levels: number
  roofH: number
  overhang: number
  hasLocals: boolean
  partyWall?: boolean
}) {
  const floorH = bodyH / levels
  const winW = 5
  const winH = Math.min(8, Math.max(4, floorH - 6))
  const doorW = width >= 50 ? 14 : 10
  const doorH = Math.min(16, Math.max(8, floorH - 4))
  const floors = Array.from({ length: levels }, (_, index) => index)

  return (
    <g>
      <path
        {...nss}
        d={`M ${x - overhang} ${wallTop} L ${x + width / 2} ${wallTop - roofH} L ${x + width + overhang} ${wallTop} Z`}
        style={paint(LINE, INK)}
        strokeWidth={1.6}
      />
      <rect {...nss} x={x} y={wallTop} width={width} height={bodyH} style={paint(PAPER, INK)} strokeWidth={1.5} />
      {partyWall && (
        <line {...nss} x1={x} y1={wallTop} x2={x} y2={72} style={stroke(INK)} strokeWidth={1} strokeDasharray="3 2" />
      )}
      {floors.slice(1).map(f => (
        <line
          key={`gable-floor-${x}-${f}`}
          {...nss}
          x1={x}
          y1={72 - f * floorH}
          x2={x + width}
          y2={72 - f * floorH}
          style={stroke(INK)}
          strokeWidth={1}
        />
      ))}
      {floors.map(f => {
        const bottom = 72 - f * floorH
        const floorTop = bottom - floorH
        if (f === 0 && hasLocals) {
          return (
            <g key={`gable-local-${x}-${f}`}>
              <path
                {...nss}
                d={`M ${x + 3} ${floorTop + 1} H ${x + width - 3} L ${x + width - 6} ${floorTop + 4} H ${x + 6} Z`}
                style={fill(ACCENT)}
                strokeWidth={0}
              />
              <rect
                {...nss}
                x={x + 6}
                y={floorTop + 4}
                width={width - 12}
                height={Math.max(3, floorH - 6)}
                style={paint(LINE, INK)}
                strokeWidth={1.1}
              />
            </g>
          )
        }
        const winY = floorTop + Math.max(1.5, (floorH - winH) / 2)
        const leftX = x + (width >= 50 ? 6 : 4)
        const rightX = x + width - (width >= 50 ? 11 : 9)
        return (
          <g key={`gable-windows-${x}-${f}`}>
            <rect {...nss} x={leftX} y={winY} width={winW} height={winH} rx={0.5} style={paint(LINE, INK)} strokeWidth={0.9} />
            <rect {...nss} x={rightX} y={winY} width={winW} height={winH} rx={0.5} style={paint(LINE, INK)} strokeWidth={0.9} />
            {f === 0 && (
              <>
                <rect
                  {...nss}
                  x={x + width / 2 - doorW / 2}
                  y={72 - doorH}
                  width={doorW}
                  height={doorH}
                  style={paint(PAPER, INK)}
                  strokeWidth={1.2}
                />
                <line
                  {...nss}
                  x1={x + width / 2}
                  y1={72 - doorH}
                  x2={x + width / 2}
                  y2={72}
                  style={stroke(INK)}
                  strokeWidth={0.9}
                />
              </>
            )}
          </g>
        )
      })}
    </g>
  )
}

function SealExtras({ spec, pitX, pitWidth }: { spec: CroquisSpec; pitX: number; pitWidth: number }) {
  const carX = spec.hasEv ? 86 : 88
  const carW = spec.hasEv ? 18 : 22
  return (
    <g>
      {spec.hasForcedGarage && <GaragePit x={pitX} width={pitWidth} />}
      {spec.hasSurfaceParking && <ParkingCar x={carX} y={63} w={carW} />}
      {spec.hasEv && <EvPost x={109} y={54} />}
    </g>
  )
}

function EdificioLocal({
  bodyX, bodyW, floorTop, floorH, doorW,
}: {
  bodyX: number
  bodyW: number
  floorTop: number
  floorH: number
  doorW: number
}) {
  const bodyRight = bodyX + bodyW
  const centerX = bodyX + bodyW / 2
  const localH = Math.max(3, floorH - 3)
  return (
    <g>
      <path
        {...nss}
        d={`M ${bodyX + 3} ${floorTop - 1} H ${bodyRight - 3} L ${bodyRight - 6} ${floorTop + 2} H ${bodyX + 6} Z`}
        style={fill(ACCENT)}
        strokeWidth={0}
      />
      <rect {...nss} x={bodyX + 7} y={floorTop + 2} width={bodyW - 14} height={localH} style={paint(LINE, INK)} strokeWidth={1.1} />
      <line {...nss} x1={bodyX + 19} y1={floorTop + 2} x2={bodyX + 19} y2={72} style={stroke(INK)} strokeWidth={0.9} />
      <line {...nss} x1={bodyRight - 19} y1={floorTop + 2} x2={bodyRight - 19} y2={72} style={stroke(INK)} strokeWidth={0.9} />
      <rect {...nss} x={centerX - doorW / 2} y={floorTop + 2} width={doorW} height={localH} style={paint(PAPER, INK)} strokeWidth={1.1} />
      <line {...nss} x1={centerX} y1={floorTop + 2} x2={centerX} y2={72} style={stroke(INK)} strokeWidth={0.9} />
    </g>
  )
}

function EdificioFloor({
  floor, bodyX, bodyW, floorH, hasLocals, nWin, winW, winH, innerLeft, step, doorW, doorH,
}: {
  floor: number
  bodyX: number
  bodyW: number
  floorH: number
  hasLocals: boolean
  nWin: number
  winW: number
  winH: number
  innerLeft: number
  step: number
  doorW: number
  doorH: number
}) {
  const bottom = 72 - floor * floorH
  const floorTop = bottom - floorH
  if (floor === 0 && hasLocals) {
    return <EdificioLocal bodyX={bodyX} bodyW={bodyW} floorTop={floorTop} floorH={floorH} doorW={doorW} />
  }
  const winY = floorTop + (floorH - winH) / 2
  const centerX = bodyX + bodyW / 2
  const showDoor = floor === 0 && !hasLocals
  return (
    <g>
      {Array.from({ length: nWin }, (_, index) => (
        <rect
          key={`seal-win-${floor}-${index}`}
          {...nss}
          x={nWin > 1 ? innerLeft + index * step : centerX - winW / 2}
          y={winY}
          width={winW}
          height={winH}
          rx={0.5}
          style={paint(LINE, INK)}
          strokeWidth={0.9}
        />
      ))}
      {showDoor && (
        <>
          <rect {...nss} x={centerX - doorW / 2} y={72 - doorH} width={doorW} height={doorH} style={paint(PAPER, INK)} strokeWidth={1.1} />
          <line {...nss} x1={centerX} y1={72 - doorH} x2={centerX} y2={72} style={stroke(INK)} strokeWidth={0.9} />
        </>
      )}
    </g>
  )
}

function PlantaBajaSeal({ spec }: { spec: CroquisSpec }) {
  const hasParking = spec.hasSurfaceParking
  const hasLocals = spec.hasLocals
  const nave = hasLocals && spec.titleBlock.localsCount > 1
  const bodyX = nave ? 10 : 18
  const bodyW = hasParking ? (nave ? 72 : 64) : (nave ? 100 : 84)
  const bodyRight = bodyX + bodyW
  const bodyY = nave ? 46 : 48
  const bodyH = 24
  const bays = Math.min(6, Math.max(1, spec.titleBlock.localsCount))
  const bayAreaX = bodyX + 4
  const bayAreaW = bodyW - 8
  const bayGap = 3
  const bayW = (bayAreaW - bayGap * (bays - 1)) / bays

  return (
    <g>
      <rect {...nss} x={bodyX - 4} y={bodyY - 4} width={bodyW + 8} height={4} style={paint(LINE, INK)} strokeWidth={1.1} />
      <rect {...nss} x={bodyX} y={bodyY} width={bodyW} height={bodyH} style={paint(PAPER, INK)} strokeWidth={1.5} />

      {hasLocals && nave && Array.from({ length: bays }, (_, index) => {
        const bayX = bayAreaX + index * (bayW + bayGap)
        return (
          <g key={`seal-bay-${index}`}>
            <rect {...nss} x={bayX} y={54} width={bayW} height={17} rx={0.8} style={paint(LINE, INK)} strokeWidth={1} />
            <rect {...nss} x={bayX} y={50} width={bayW} height={1.8} rx={0.4} style={fill(ACCENT)} strokeWidth={0} />
            <line {...nss} x1={bayX + bayW / 2} y1={54} x2={bayX + bayW / 2} y2={71} style={stroke(INK)} strokeWidth={0.8} />
          </g>
        )
      })}

      {hasLocals && !nave && (
        <g>
          <path
            {...nss}
            d={`M ${bodyX - 1} 53.5 H ${bodyRight + 1} L ${bodyRight - 3} 57.5 H ${bodyX + 3} Z`}
            style={fill(ACCENT)}
            strokeWidth={0}
          />
          <rect {...nss} x={bodyX + 6} y={57.5} width={bodyW - 12} height={11} style={paint(LINE, INK)} strokeWidth={1.1} />
          <line {...nss} x1={bodyX + 18} y1={57.5} x2={bodyX + 18} y2={68.5} style={stroke(INK)} strokeWidth={0.9} />
          <line {...nss} x1={bodyX + 28} y1={57.5} x2={bodyX + 28} y2={68.5} style={stroke(INK)} strokeWidth={0.9} />
          <line {...nss} x1={bodyRight - 28} y1={57.5} x2={bodyRight - 28} y2={68.5} style={stroke(INK)} strokeWidth={0.9} />
          <line {...nss} x1={bodyRight - 18} y1={57.5} x2={bodyRight - 18} y2={68.5} style={stroke(INK)} strokeWidth={0.9} />
          <rect {...nss} x={bodyX + bodyW / 2 - 7} y={57.5} width={14} height={11} style={paint(PAPER, INK)} strokeWidth={1.1} />
          <line {...nss} x1={bodyX + bodyW / 2} y1={57.5} x2={bodyX + bodyW / 2} y2={68.5} style={stroke(INK)} strokeWidth={0.9} />
        </g>
      )}

      <SealExtras spec={spec} pitX={bodyX} pitWidth={bodyW} />
    </g>
  )
}

function EdificioSeal({ spec }: { spec: CroquisSpec }) {
  if (!spec.hasDwellingWindows) return <PlantaBajaSeal spec={spec} />

  const levels = Math.max(1, spec.geometry.levels)
  const bodyH = Math.min(48, Math.max(20, 10 + levels * 9.5))
  const floorH = bodyH / levels
  const top = 72 - bodyH
  const bodyX = spec.hasSurfaceParking ? 12 : 24
  const bodyW = 70
  const bodyRight = bodyX + bodyW
  const floors = Array.from({ length: levels }, (_, index) => index)
  const nWin = Math.max(1, Math.min(6, spec.windowsPerFloor))
  const winW = 6
  const winH = Math.min(5, Math.max(2.5, floorH - 4))
  const innerLeft = bodyX + 8
  const innerRight = bodyRight - 8
  const step = nWin > 1 ? (innerRight - innerLeft - winW) / (nWin - 1) : 0
  const roofBoxX = bodyX + bodyW * 0.52
  const doorW = 12
  const doorH = Math.min(16, Math.max(6, floorH - 4))

  return (
    <g>
      <rect {...nss} x={roofBoxX} y={top - 13} width={20} height={10} style={paint(PAPER, INK)} strokeWidth={1.1} />
      <line {...nss} x1={roofBoxX} y1={top - 8} x2={roofBoxX + 20} y2={top - 8} style={stroke(INK)} strokeWidth={1} />
      <rect {...nss} x={bodyX} y={top - 3} width={bodyW} height={3} style={paint(LINE, INK)} strokeWidth={1.1} />
      <rect {...nss} x={bodyX} y={top} width={bodyW} height={bodyH} style={paint(PAPER, INK)} strokeWidth={1.5} />

      {floors.slice(1).map(f => (
        <line
          key={`seal-floor-${f}`}
          {...nss}
          x1={bodyX}
          y1={72 - f * floorH}
          x2={bodyRight}
          y2={72 - f * floorH}
          style={stroke(INK)}
          strokeWidth={f === 1 && spec.hasLocals ? 1.2 : 1}
        />
      ))}

      {floors.map(f => (
        <EdificioFloor
          key={`seal-floor-${f}`}
          floor={f}
          bodyX={bodyX}
          bodyW={bodyW}
          floorH={floorH}
          hasLocals={spec.hasLocals}
          nWin={nWin}
          winW={winW}
          winH={winH}
          innerLeft={innerLeft}
          step={step}
          doorW={doorW}
          doorH={doorH}
        />
      ))}

      <SealExtras spec={spec} pitX={bodyX} pitWidth={bodyW} />
    </g>
  )
}

function AdosadaSeal({ spec }: { spec: CroquisSpec }) {
  const levels = Math.max(1, spec.geometry.levels)
  const bodyH = Math.min(40, Math.max(24, 14 + levels * 12))
  const wallTop = 72 - bodyH
  const unitW = spec.hasSurfaceParking ? 30 : 34
  const startX = spec.hasSurfaceParking ? 12 : 26
  const roofH = unitW >= 34 ? 14 : 12

  return (
    <g>
      <GableUnit
        x={startX}
        width={unitW}
        wallTop={wallTop}
        bodyH={bodyH}
        levels={levels}
        roofH={roofH}
        overhang={2}
        hasLocals={spec.hasLocals}
      />
      <GableUnit
        x={startX + unitW}
        width={unitW}
        wallTop={wallTop}
        bodyH={bodyH}
        levels={levels}
        roofH={roofH}
        overhang={2}
        hasLocals={spec.hasLocals}
        partyWall
      />
      <SealExtras spec={spec} pitX={startX} pitWidth={unitW * 2} />
    </g>
  )
}

function AisladaSeal({ spec }: { spec: CroquisSpec }) {
  const levels = Math.max(1, spec.geometry.levels)
  const bodyH = Math.min(40, Math.max(24, 14 + levels * 12))
  const wallTop = 72 - bodyH
  const width = spec.hasSurfaceParking ? 56 : 52
  const x = spec.hasSurfaceParking ? 14 : 34

  return (
    <g>
      <GableUnit
        x={x}
        width={width}
        wallTop={wallTop}
        bodyH={bodyH}
        levels={levels}
        roofH={width >= 50 ? 20 : 16}
        overhang={6}
        hasLocals={spec.hasLocals}
      />
      <SealExtras spec={spec} pitX={x} pitWidth={width} />
    </g>
  )
}

function SealSilhouette({ spec }: { spec: CroquisSpec }) {
  if (spec.tipologia === 'edificio') return <EdificioSeal spec={spec} />
  if (spec.tipologia === 'adosada') return <AdosadaSeal spec={spec} />
  if (spec.tipologia === 'aislada') return <AisladaSeal spec={spec} />
  return <EdificioSeal spec={spec} />
}

export function CroquisSeal({ spec }: CroquisSealProps) {
  const label = croquisSealLabel(spec)
  return (
    <span
      className="block aspect-[120/84] w-14 shrink-0 overflow-hidden rounded-tab border bg-[var(--croquis-paper)] shadow-control"
      style={{ borderColor: LINE }}
    >
      <svg viewBox="0 0 120 84" role="img" aria-label={label} className="block size-full">
        <title>{label}</title>
        <GroundLine />
        {!spec.isEmpty && <SealSilhouette spec={spec} />}
      </svg>
    </span>
  )
}

export default CroquisSeal
