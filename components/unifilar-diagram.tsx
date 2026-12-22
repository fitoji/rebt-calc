'use client'

import { useMemo, useRef, useState } from 'react'
import { TriangleAlert, Minus, Plus, Maximize2, Download } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Busbar,
  CircuitBreaker,
  Conductor,
  Earth,
  EnergyMeter,
  Load,
  NetworkSource,
  RCD,
} from '@/components/unifilar-symbols'
import { formatPower } from '../lib/power-units.ts'
import {
  UNIFILAR_LAYOUT as L,
  UNIFILAR_ZOOM,
  buildUnifilarScene,
  busEndX,
  columnX,
  derivationSlots,
  diagramWidth,
  differentialDevicesFor,
  differentialsFor,
  kindColor,
  kindInk,
  kindLabel,
  polesFor,
  shortCable,
  stepZoom,
  svgStyleBlock,
  truncateLabel,
  unifilarIssueCounts,
  unifilarSvgTokenNames,
} from '../lib/unifilar.ts'
import { igaForDerivation } from '../lib/housing-supply.ts'

/** Lo que la lámina necesita del resultado de una línea ya dimensionada. */
export type UnifilarResult = {
  finalSection?: number | null
  /** Sección que la lámina puede imprimir: la fijada si cumple, si no la automática. */
  effectiveSection?: number | null
  protection?: number | null
  cableType?: string
  dropPercent?: number | null
  ok?: boolean
  /** Avisos que el motor de líneas ya emitió para esta línea, con su elemento. */
  issues?: Array<{ code?: string, message?: string, elementId?: string }>
}

export type UnifilarLine = {
  powerW: number
  voltageV: number
  lengthM: number
  cosPhi: number
  protectionA: number
  result?: UnifilarResult | null
}

export type UnifilarDerivation = UnifilarLine & {
  id: string
  kind: string
  label: string
  system: 'single-phase' | 'three-phase'
  housingIgaA?: number
  interior?: { circuits: number; contractedPowerW: number; hasSurge: boolean } | null
}

export type InstallationKind = 'centralized' | 'partial' | 'single-user'

const drop = new Intl.NumberFormat('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

function section(value: number | null | undefined) {
  return value == null ? '—' : `${value} mm²`
}

function amps(value: number | null | undefined) {
  return value == null || value <= 0 ? '—' : `${value} A`
}

/** Etiqueta de dos líneas junto a un conductor vertical. */
function LineLabel({
  x, y, title, sub, anchor = 'start', color,
}: { x: number; y: number; title: string; sub?: string; anchor?: 'start' | 'end'; color?: string }) {
  return (
    <g style={{ fill: color ?? 'var(--ink)' }} textAnchor={anchor}>
      <text x={x} y={y} fontSize={10} fontWeight={600}>{title}</text>
      {sub && <text x={x} y={y + 11} fontSize={8.5} style={{ fill: 'var(--ink-faint)' }}>{sub}</text>}
    </g>
  )
}

/**
 * Columna de origen: acometida, LGA y su protección hasta el embarrado.
 *
 * En el suministro sin LGA (uno o dos usuarios) la LGA no existe (ITC-BT-14 solo
 * la exige cuando hay centralización de contadores): la lámina muestra la caja
 * general, la caja de protección y medida y el embarrado, sin inventar una
 * línea que el proyecto no tiene.
 */
function OriginColumn({ x, lga, singleUser }: { x: number; lga: UnifilarLine; singleUser: boolean }) {
  const res = lga.result
  const protection = res?.protection ?? lga.protectionA

  return (
    <g>
      <text x={x} y={22} fontSize={11} fontWeight={700} textAnchor="middle" style={{ fill: 'var(--ink)' }}>Acometida</text>

      <g transform={`translate(${x},40)`}><NetworkSource /></g>
      <Conductor x={x} y1={54} y2={96} />

      {singleUser ? (
        <>
          <LineLabel x={x + 9} y={70} title="CGP" sub="Sin LGA · uno o dos usuarios" />
          <g transform={`translate(${x},110)`}><EnergyMeter /></g>
          <text x={x + 18} y={112} fontSize={9.5} fontWeight={600} style={{ fill: 'var(--ink)' }}>Contador</text>
          <Conductor x={x} y1={124} y2={L.busY} ticks={lga.voltageV === 400 ? 3 : 1} />
        </>
      ) : (
        <>
          <LineLabel x={x + 9} y={70} title="LGA" sub={`${section(res?.effectiveSection ?? res?.finalSection)} · ${polesFor('three-phase')}`} />
          <g transform={`translate(${x},110)`}><CircuitBreaker /></g>
          <text x={x + 18} y={105} fontSize={10} fontWeight={600} style={{ fill: 'var(--ink)' }}>In {amps(protection)}</text>
          <text x={x + 18} y={117} fontSize={8.5} style={{ fill: 'var(--ink-faint)' }}>{shortCable(res?.cableType)}</text>
          <Conductor x={x} y1={124} y2={L.busY} ticks={3} />
        </>
      )}

      <LineLabel x={x - 9} y={140} title={formatPower(lga.powerW, 'kW')} sub={`${lga.voltageV} V`} anchor="end" />
      <text x={x - 9} y={164} fontSize={8.5} textAnchor="end" style={{ fill: 'var(--ink-faint)' }}>cos φ {lga.cosPhi} · {lga.lengthM} m</text>
      <text x={x - 9} y={176} fontSize={8.5} textAnchor="end" style={{ fill: 'var(--ink-faint)' }}>
        ΔU {res?.dropPercent == null ? '—' : `${drop.format(res.dropPercent)} %`}
      </text>
    </g>
  )
}

/**
 * Columna de una derivación individual: toma del embarrado, contador (si la
 * medida es centralizada), protección de la línea, diferencial del cuadro del
 * abonado y receptor.
 */
function DerivationColumn({
  derivation, x, withMeter, index,
}: { derivation: UnifilarDerivation; x: number; withMeter: boolean; index: number }) {
  const color = kindColor(derivation.kind)
  const ink = kindInk(derivation.kind)
  const res = derivation.result
  const protection = res?.protection ?? derivation.protectionA
  const iga = igaForDerivation(derivation)
  const showIga = iga != null && iga > 0 && iga !== protection
  const { sensitivityMa } = differentialsFor(derivation)
  const devices = differentialDevicesFor(derivation)
  const label = truncateLabel(derivation.label)
  const poles = polesFor(derivation.system)

  const { meterY, inY, rcdY, loadY } = derivationSlots(derivation)

  return (
    <g>
      <Conductor
        x={x}
        y1={L.busY + 8}
        y2={(withMeter ? meterY : inY) - 14}
        color={color}
        ticks={derivation.system === 'three-phase' ? 3 : 1}
      />
      <text x={x - 8} y={L.busY + 18} fontSize={9} fontWeight={700} textAnchor="end" style={{ fill: ink }}>{'DI-'}{index + 1}</text>
      <text x={x - 8} y={L.busY + 29} fontSize={8} textAnchor="end" style={{ fill: 'var(--ink-faint)' }}>{section(res?.effectiveSection ?? res?.finalSection)}</text>

      {withMeter && (
        <>
          <g transform={`translate(${x},${meterY})`}><EnergyMeter color={color} /></g>
          <Conductor x={x} y1={meterY + 14} y2={inY - 14} color={color} />
        </>
      )}

      <g transform={`translate(${x},${inY})`}><CircuitBreaker color={color} /></g>
      <text x={x + 18} y={inY - 2} fontSize={9.5} fontWeight={600} style={{ fill: ink }}>{amps(protection)}</text>
      <text x={x - 24} y={inY + 3} fontSize={8.5} textAnchor="middle" style={{ fill: 'var(--ink-faint)' }}>{poles}</text>
      {showIga && (
        <text x={x + 18} y={inY + 10} fontSize={8.5} style={{ fill: 'var(--ink-faint)' }}>IGA {iga} A</text>
      )}

      <Conductor x={x} y1={inY + 14} y2={rcdY - 14} color={color} />
      {devices.length === 1 ? (
        <>
          <g transform={`translate(${x},${rcdY})`}><RCD color={color} /></g>
          <text x={x + 28} y={rcdY + 4} fontSize={8.5} style={{ fill: ink }}>
            {sensitivityMa} mA{devices[0]?.type ? ` · ${devices[0].type}` : ''}
          </text>
        </>
      ) : (
        <>
          <line x1={x - (devices.length - 1) * 24} y1={rcdY - 22} x2={x + (devices.length - 1) * 24} y2={rcdY - 22} stroke={color} strokeWidth={1.6} />
          {devices.map((device, index) => {
            const offset = (index - (devices.length - 1) / 2) * 48
            return (
              <g key={device.id} transform={`translate(${x + offset},${rcdY})`}>
                <title>{`${device.id} · ${device.type ?? 'sin declarar'} · ${device.sensitivityMa} mA · ${device.circuits.join(', ') || 'sin circuitos'}`}</title>
                <Conductor x={0} y1={-22} y2={-14} color={color} />
                <RCD color={color} />
                <text x={0} y={26} fontSize={7.5} textAnchor="middle" style={{ fill: ink }}>{device.id} · {device.type ?? '—'}</text>
                <text x={0} y={36} fontSize={6.5} textAnchor="middle" style={{ fill: 'var(--ink-faint)' }}>{device.circuits.join(', ') || 'sin asignar'}</text>
              </g>
            )
          })}
        </>
      )}

      <Conductor x={x} y1={rcdY + 14} y2={loadY - 14} color={color} />
      <g transform={`translate(${x},${loadY})`}>
        <title>{`${derivation.label} · ${kindLabel(derivation.kind)}`}</title>
        <Load label={label} sub={`${formatPower(derivation.powerW, 'kW')} · ${poles}`} color={color} ink={ink} />
      </g>
      <g transform={`translate(${x - 28},${loadY})`}><Earth color={color} sw={1.6} /></g>

      <text x={x} y={loadY + 38} fontSize={8.5} textAnchor="middle" style={{ fill: 'var(--ink-faint)' }}>
        {shortCable(res?.cableType)} · {derivation.lengthM} m
      </text>
      <text x={x} y={loadY + 50} fontSize={8.5} textAnchor="middle" style={{ fill: 'var(--ink-faint)' }}>
        ΔU {res?.dropPercent == null ? '—' : `${drop.format(res.dropPercent)} %`}
      </text>
      {res && (
        <text
          x={x} y={loadY + 63} fontSize={9} fontWeight={700} textAnchor="middle"
          style={{ fill: res.ok ? 'var(--ink-subtle)' : 'var(--danger)' }}
        >
          {res.ok ? 'Conforme' : 'Revisar'}
        </text>
      )}
    </g>
  )
}

/**
 * Lámina del esquema unifilar.
 *
 * El ancho crece con el número de derivaciones y la lámina se desplaza en
 * horizontal: comprimir columnas hasta que no se lean sería peor que scrollear.
 * El contenedor es enfocable para que el desplazamiento no dependa del ratón
 * (WCAG 2.1.1).
 */
export function UnifilarDiagram({
  lga, derivations, installationType = 'centralized',
}: { lga: UnifilarLine; derivations: UnifilarDerivation[]; installationType?: InstallationKind }) {
  const singleUser = installationType === 'single-user'
  const scene = useMemo(
    () => buildUnifilarScene({ lga, derivations, installationType }),
    [lga, derivations, installationType],
  )
  const [zoom, setZoom] = useState(1)
  const svgRef = useRef<SVGSVGElement>(null)
  // Los avisos llegan con el resultado de cada línea: no se recalculan ni se
  // buscan por texto. El nodo culpable se marca con su cuenta.
  const issueCounts = useMemo(
    () => unifilarIssueCounts(scene, [
      ...(lga.result?.issues ?? []),
      ...derivations.flatMap(derivation => derivation.result?.issues ?? []),
    ]),
    [scene, lga, derivations],
  )
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const selectedNode = scene.nodes.find(node => node.id === selectedId) ?? null
  const selectedDerivation = selectedNode?.derivationId == null
    ? null
    : derivations.find(derivation => String(derivation.id) === selectedNode.derivationId) ?? null

  /** Nombre accesible de cada control: qué es y con qué protección. */
  const issueText = (id: string) => {
    const count = issueCounts[id] ?? 0
    return count === 0 ? '' : ` · ${count} ${count === 1 ? 'aviso' : 'avisos'}`
  }

  const nameFor = (node: { id: string, role: string, derivationId?: string, index?: number | null }) => {
    if (node.role === 'origin') {
      const res = lga.result
      return `Acometida y LGA · ${section(res?.effectiveSection ?? res?.finalSection)} · In ${amps(res?.protection ?? lga.protectionA)}${issueText(node.id)}`
    }
    const derivation = derivations.find(row => String(row.id) === node.derivationId)
    if (derivation == null) return 'Elemento del esquema'
    const protection = derivation.result?.protection ?? derivation.protectionA
    // La numeración sale de la escena: la lámina, el detalle y el SVG exportado
    // nombran igual el mismo elemento.
    const number = `DI-${(node.index ?? 0) + 1}`
    return node.role === 'load'
      ? `${number} · ${derivation.label} · ${kindLabel(derivation.kind)} · ${formatPower(derivation.powerW, 'kW')}${issueText(node.id)}`
      : `${number} · ${derivation.label} · protección ${amps(protection)}${issueText(node.id)}`
  }

  const select = (id: string) => setSelectedId(current => (current === id ? null : id))

  /**
   * Descarga el esquema como SVG suelto.
   *
   * No redibuja: clona la lámina viva, así que el archivo no puede describir una
   * instalación distinta de la que se está viendo. Lo único que agrega son los
   * tokens resueltos, porque un SVG fuera de la aplicación no hereda la hoja de
   * estilos y `var(--ink)` se quedaría sin color.
   */
  const exportSvg = () => {
    const svg = svgRef.current
    if (svg == null) return
    const clone = svg.cloneNode(true) as SVGSVGElement
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
    const computed = getComputedStyle(document.documentElement)
    const tokens: Record<string, string> = {}
    for (const name of unifilarSvgTokenNames()) tokens[name] = computed.getPropertyValue(name).trim()
    const style = svgStyleBlock(tokens)
    if (style !== '') clone.insertAdjacentHTML('afterbegin', style)
    const markup = new XMLSerializer().serializeToString(clone)
    const url = URL.createObjectURL(new Blob([markup], { type: 'image/svg+xml;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'unifilar.svg'
    link.click()
    URL.revokeObjectURL(url)
  }
  const selectableCount = scene.nodes.filter(node => node.selectable).length

  return (
    <div className="w-full rounded-card border border-line bg-paper">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-3 py-2">
        <p className="text-xs leading-5 text-ink-faint">
          Seleccioná un elemento para ver su cálculo.
        </p>
        <div className="flex items-center gap-1">
          <Button
            type="button" variant="ghost" size="icon-sm" aria-label="Alejar el esquema"
            disabled={zoom <= UNIFILAR_ZOOM.min} onClick={() => setZoom(current => stepZoom(current, -1))}
          >
            <Minus aria-hidden="true" />
          </Button>
          <output className="w-12 text-center text-xs tabular-nums text-ink-subtle" aria-live="polite">
            {Math.round(zoom * 100)} %
          </output>
          <Button
            type="button" variant="ghost" size="icon-sm" aria-label="Acercar el esquema"
            disabled={zoom >= UNIFILAR_ZOOM.max} onClick={() => setZoom(current => stepZoom(current, 1))}
          >
            <Plus aria-hidden="true" />
          </Button>
          <Button
            type="button" variant="ghost" size="icon-sm" aria-label="Ajustar el esquema al ancho"
            disabled={zoom === 1} onClick={() => setZoom(1)}
          >
            <Maximize2 aria-hidden="true" />
          </Button>
          <Button
            type="button" variant="ghost" size="icon-sm" aria-label="Descargar el esquema en SVG"
            onClick={exportSvg}
          >
            <Download aria-hidden="true" />
          </Button>
        </div>
      </div>
      <div
        role="region"
        aria-label={`Esquema unifilar del edificio, desplazable en horizontal. ${selectableCount} elementos se pueden seleccionar para ver su cálculo.`}
        tabIndex={0}
        onKeyDown={event => { if (event.key === 'Escape') setSelectedId(null) }}
        className="w-full overflow-x-auto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
      >
        <svg
          ref={svgRef}
          width={scene.width * zoom}
          height={scene.height * zoom}
          viewBox={`0 0 ${scene.width} ${scene.height}`}
          className="block"
          style={{ minWidth: scene.width * zoom }}
          role="group"
          aria-roledescription="esquema unifilar"
          aria-label={`Esquema unifilar: acometida, ${singleUser ? 'caja de protección y medida' : 'LGA'} y ${derivations.length} derivaciones individuales`}
        >
          <text x={L.lgaX + 9} y={L.busY - 12} fontSize={9.5} fontWeight={700} style={{ fill: 'var(--ink)' }}>
            Embarrado general
          </text>

          <OriginColumn x={L.lgaX} lga={lga} singleUser={singleUser} />

          <Busbar x1={scene.bus.x1} y1={scene.bus.y1} x2={scene.bus.x2} y2={scene.bus.y2} sw={5} />

          {derivations.map((derivation, index) => (
            <DerivationColumn
              key={derivation.id}
              derivation={derivation}
              x={columnX(index)}
              withMeter={!singleUser}
              index={index}
            />
          ))}

          {/* Capa de interacción: las cajas salen de la escena, no del dibujo. */}
          {scene.nodes.filter(node => node.selectable).map(node => {
            const selected = node.id === selectedId
            return (
              <g key={node.id}>
                {selected && (
                  <rect
                    x={node.box.x} y={node.box.y} width={node.box.width} height={node.box.height}
                    rx={6} fill="none" stroke="var(--brand)" strokeWidth={1.4} strokeDasharray="4 3"
                  />
                )}
                {(issueCounts[node.id] ?? 0) > 0 && (
                  <g aria-hidden="true">
                    <circle
                      cx={node.box.x + node.box.width - 3} cy={node.box.y + 3} r={7}
                      fill="var(--danger)" stroke="var(--paper)" strokeWidth={1.5}
                    />
                    <text
                      x={node.box.x + node.box.width - 3} y={node.box.y + 6.5}
                      fontSize={8.5} fontWeight={700} textAnchor="middle" fill="#fff"
                    >
                      {issueCounts[node.id]}
                    </text>
                  </g>
                )}
                <rect
                  x={node.box.x} y={node.box.y} width={node.box.width} height={node.box.height}
                  rx={6} fill="transparent" role="button" tabIndex={0}
                  aria-label={nameFor(node)} aria-pressed={selected}
                  className="cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                  onClick={() => select(node.id)}
                  onKeyDown={event => {
                    if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); select(node.id) }
                  }}
                />
              </g>
            )
          })}
        </svg>
      </div>

      {selectedNode && <NodeDetail node={selectedNode} lga={lga} derivation={selectedDerivation} />}
    </div>
  )
}

function nodeDetailRows({ isOrigin, line, derivation }: { isOrigin: boolean; line: UnifilarLine; derivation: UnifilarDerivation | null }): Array<[string, string]> {
  const res = line.result
  const protection = res?.protection ?? line.protectionA
  const iga = derivation == null ? null : igaForDerivation(derivation)
  const devices = derivation == null ? [] : differentialDevicesFor(derivation)

  const rows: Array<[string, string]> = [
    ['Potencia', formatPower(line.powerW, 'kW')],
    ['Tensión', `${line.voltageV} V`],
    ['cos φ', String(line.cosPhi)],
    ['Longitud', `${line.lengthM} m`],
    ['Sección', section(res?.effectiveSection ?? res?.finalSection)],
    [isOrigin ? 'In de la LGA' : 'In de la derivación', amps(protection)],
  ]
  if (iga != null && iga > 0) rows.push(['IGA del escalón', amps(iga)])
  rows.push(['Cable', shortCable(res?.cableType)])
  rows.push(['Caída', res?.dropPercent == null ? '—' : `${drop.format(res.dropPercent)} %`])
  if (derivation != null) {
    rows.push(['Sistema', derivation.system === 'three-phase' ? 'Trifásico' : 'Monofásico'])
    rows.push([
      'Diferenciales',
      devices.length === 0 ? '—' : `${devices.length} · ${differentialsFor(derivation).sensitivityMa} mA`,
    ])
  }
  return rows
}

function nodeDetailTitle({ isOrigin, node, derivation }: { isOrigin: boolean; node: { role: string, index?: number | null }; derivation: UnifilarDerivation | null }): string {
  return isOrigin
    ? 'Acometida y línea general de alimentación'
    : `DI-${(node.index ?? 0) + 1} · ${derivation?.label} · ${kindLabel(derivation?.kind)}`
}

const DETAIL_OK_CLASS = 'shrink-0 rounded-tab border px-2 py-0.5 text-[11px] font-semibold border-brand-line bg-brand-soft text-brand-ink'
const DETAIL_WARN_CLASS = 'shrink-0 rounded-tab border px-2 py-0.5 text-[11px] font-semibold border-danger-line bg-danger-soft text-danger'

function NodeDetail({
  node, lga, derivation,
}: { node: { role: string, index?: number | null }, lga: UnifilarLine, derivation: UnifilarDerivation | null }) {
  const isOrigin = node.role === 'origin'
  const line: UnifilarLine = isOrigin ? lga : derivation as UnifilarLine
  if (line == null) return null

  const res = line.result
  const issues = res?.issues ?? []
  const rows = nodeDetailRows({ isOrigin, line, derivation })
  const title = nodeDetailTitle({ isOrigin, node, derivation })

  return (
    <section
      aria-labelledby="unifilar-detail-title"
      className="border-t border-line bg-surface-muted px-4 py-4 sm:px-5"
    >
      <div className="flex items-start justify-between gap-3">
        <h4 id="unifilar-detail-title" className="text-sm font-bold text-ink">{title}</h4>
        {res && (
          <span className={res.ok ? DETAIL_OK_CLASS : DETAIL_WARN_CLASS}>
            {res.ok ? 'Conforme' : 'Revisar'}
          </span>
        )}
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-xs sm:grid-cols-3 lg:grid-cols-4">
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt className="text-ink-faint">{label}</dt>
            <dd className="font-semibold tabular-nums text-ink">{value}</dd>
          </div>
        ))}
      </dl>
      {issues.length > 0 && (
        <ul className="mt-3 space-y-1.5">
          {issues.map(item => (
            <li key={`${item.code ?? 'aviso'}-${item.message ?? ''}`} className="flex items-start gap-2 text-xs leading-5 text-ink-subtle">
              <TriangleAlert className="mt-0.5 size-3.5 shrink-0 text-danger" aria-hidden="true" />
              {item.message}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/** Leyenda de tipos de carga: el color del punto es el de la columna. */
export function KindLegend() {
  const kinds = ['dwelling', 'local', 'common-services', 'garage', 'irve', 'custom']

  return (
    <ul className="flex flex-wrap gap-2">
      {kinds.map(kind => (
        <li
          key={kind}
          className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-muted px-2.5 py-1 text-xs font-medium text-ink-muted"
        >
          <span aria-hidden="true" className="size-2 rounded-full" style={{ backgroundColor: kindColor(kind) }} />
          {kindLabel(kind)}
        </li>
      ))}
    </ul>
  )
}
