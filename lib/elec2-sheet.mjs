/**
 * Disposición del modelo ELEC-2 (esquema unifilar) a partir del documento ELEC-3
 * de una vivienda.
 *
 * Este módulo calcula qué valores y conexiones se representan en cada
 * hueco de la plantilla `public/elec2_esquema_unifilar_v3.svg` y en qué coordenada
 * de su mismo `viewBox`. El SVG de fondo conserva el marco y la rotulación fija.
 *
 * Geometría tomada del propio SVG:
 *  - doce columnas de circuito, de `C — D` a `Y — Z`;
 *  - las bandas verticales las delimitan los corchetes del margen izquierdo;
 *  - el tronco de alimentación en `x = 833,7`.
 *
 * Regla del proyecto: lo que la app no calcula se deja en `null` y la hoja lo
 * imprime pendiente. Nunca se estima.
 */

import { DIFFERENTIAL_SENSITIVITY_MA } from './interior-installation.mjs'

/** Coordenadas x de las doce columnas de circuito de la plantilla, en orden. */
export const ELEC2_CIRCUIT_X = [224.0, 334.7, 445.5, 556.2, 666.9, 777.6, 888.4, 999.1, 1109.8, 1220.5, 1331.3, 1442.0]

/** Housing circuit line: phase and neutral. PE has its own line on the sheet. */
export const ELEC2_CIRCUIT_CONDUCTORS = 2

/** Tronco vertical: la alimentación baja del cuadro de protecciones al IGA. */
export const ELEC2_TRUNK_X = 833.7

/** Baselines of the vertical labels measured inside each printed band. */
export const ELEC2_LABEL_Y = { power: 128, receiver: 387, section: 692 }

const number = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 2 })

/** Un número con el formato del impreso, o `null` si la hoja no lo tiene. */
function fmt(value) {
  return typeof value === 'number' && Number.isFinite(value) ? number.format(value) : null
}

/**
 * La sección como la escribe la guía y los ELEC-2 rellenos: dos conductores (fase
 * y neutro) por su sección, más la del conductor de protección, con la T final.
 * `2x2,5+2,5T`.
 */
function sectionText(row) {
  const fase = fmt(row?.seccio)
  const diameter = fmt(row?.tubEncastrat ?? row?.tubSenseEncastrar)
  if (fase == null && diameter == null) return null
  const tierra = fmt(row?.proteccio) ?? '—'
  const section = fase == null ? '—' : `${ELEC2_CIRCUIT_CONDUCTORS}x${fase}+${tierra}T`
  return diameter == null ? section : `${section} Ø${diameter} mm`
}

/**
 * El rótulo de un diferencial: calibre y sensibilidad. El calibre queda pendiente
 * cuando la app no elige la denominación comercial.
 *
 * @param {{ inA?: number | null, sensibilidadMa?: number | null }} differential
 */
function differentialLabel(differential) {
  const sensitivity = fmt(differential?.sensibilidadMa)
  const rating = fmt(differential?.inA)
  if (rating == null && sensitivity == null) return null
  return `${rating ?? '—'}A ${sensitivity ?? '—'}mA`
}

/**
 * Arma la hoja ELEC-2 desde el documento ELEC-3 de una vivienda.
 *
 * @param {import('./elec3.mjs').Elec3Document | null} document
 * @returns {{
 *   di: { potenciaKw: number | null, seccion: number | null, intensidadA: number | null, cable: string | null, seccionTexto: string | null },
 *   circuits: Array<{ x: number, potenciaKw: number | null, code: string | null, name: string | null, seccion: string | null, piaA: number | null }>,
 *   igaA: number | null,
 *   icpA: number | null,
 *   surge: { present: boolean, label: string | null },
 *   header: { emplazamiento: string | null, tensionV: number | null, seccionDi: string | null },
 *   differentials: Array<{ x: number, label: string | null, columns: number[] }>,
 *   upstreamDifferentials: Array<{ label: string | null }>,
 * } | null}
 */
export function buildElec2Sheet(document) {
  if (document == null || !Array.isArray(document.files) || document.files.length === 0) return null

  const [diRow, ...circuitRows] = document.files
  const declared = document.administrative?.diferenciales ?? []
  /** @param {typeof declared[number]} device */
  const isUpstream = device => (device.sensibilidadMa ?? 0) > DIFFERENTIAL_SENSITIVITY_MA
  const downstream = declared.filter(device => !isUpstream(device))
  const upstreamDifferentials = declared
    .filter(isUpstream)
    .map(device => ({ label: differentialLabel(device) }))
  const groupByCode = new Map()
  for (const [index, device] of downstream.entries()) {
    for (const code of device.circuito?.split(',').map(code => code.trim()) ?? []) {
      if (!groupByCode.has(code)) groupByCode.set(code, index)
    }
  }

  // Keep each differential's outgoing bus contiguous; preserve source order
  // inside each group and do not connect unassigned circuits to a device.
  const ordered = circuitRows.map(row => {
    const [code, ...rest] = String(row?.nom ?? '').split(' · ')
    return { row, code, name: rest.join(' · ') || null, group: groupByCode.get(code) ?? downstream.length }
  }).sort((a, b) => a.group - b.group)

  const circuits = ELEC2_CIRCUIT_X.map((x, index) => {
    const entry = ordered[index]
    const row = entry?.row
    return {
      x,
      potenciaKw: row?.potencia ?? null,
      code: row?.nom == null ? null : entry.code,
      name: entry?.name ?? null,
      seccion: sectionText(row),
      piaA: row?.intensitat ?? null,
    }
  })

  const differentials = downstream.map((device, index) => {
    const columns = circuits.filter(circuit => circuit.code != null && groupByCode.get(circuit.code) === index).map(circuit => circuit.x)
    return {
      x: columns.length === 0 ? ELEC2_TRUNK_X : (columns[0] + columns[columns.length - 1]) / 2,
      label: differentialLabel(device),
      columns,
    }
  })
  const occupied = differentials.filter(device => device.columns.length > 0).map(device => device.x)
  // A declared device without loads still has an incoming connection. Place it
  // in a free slot, without letting it touch another differential's symbol.
  for (const device of differentials.filter(device => device.columns.length === 0)) {
    device.x = [...ELEC2_CIRCUIT_X].reverse().find(x => occupied.every(used => Math.abs(x - used) >= 80)) ?? device.x
    occupied.push(device.x)
  }

  const emplazamiento = document.administrative?.emplazamiento ?? null
  const diSection = diRow?.seccio == null
    ? null
    : `2x${number.format(diRow.seccio)}+${diRow.proteccio == null ? '—' : number.format(diRow.proteccio)}T mm2`

  return {
    di: {
      potenciaKw: diRow?.potencia ?? null,
      seccion: diRow?.seccio ?? null,
      intensidadA: diRow?.intensitat ?? null,
      cable: diRow?.conductor ?? null,
      seccionTexto: diSection,
    },
    circuits,
    igaA: document.administrative?.igaA ?? null,
    icpA: document.elec2?.icpA ?? null,
    surge: {
      present: document.elec2?.surge?.present === true,
      label: document.elec2?.surge?.label ?? null,
    },
    // Lo que el cajetín del impreso pide y la app ya declara.
    header: {
      emplazamiento: [
        document.obra?.trim() || emplazamiento?.calle,
        emplazamiento?.numero,
        [emplazamiento?.piso, emplazamiento?.puerta].filter(Boolean).join(' '),
      ].filter(Boolean).join(', ') || null,
      tensionV: document.administrative?.tensionV ?? null,
      seccionDi: diSection,
    },
    differentials,
    upstreamDifferentials,
  }
}
