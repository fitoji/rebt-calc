/**
 * Filas de las tablas del informe de previsión (secciones 12–14): circuitos de
 * vivienda, estancias y puntos por vivienda.
 *
 * Construyen exactamente las celdas que imprime el informe; el componente sólo
 * las pega en sus páginas. Módulo puro: recibe las viviendas ya resueltas y si
 * hay plazas de garaje (el escenario de recarga), y no lee estado ni DOM.
 */
import {
  housingCircuitLength,
  housingCircuitSizing,
  housingCircuitsFor,
  housingGradeFor,
  resolveC12Base,
  resolveC4Split,
} from './housing-circuits.ts'
import { applyPointOverrides, POINT_CIRCUITS, roomLabels, totalPoints } from './housing-points.ts'
import { resolveInterior } from './interior-installation.ts'
import type { InteriorInputs } from './interior-installation.ts'
import { fmt } from './number-format.ts'

/** Lo que las filas leen de una vivienda de la pestaña Interior. */
export interface ReportDwelling {
  label: string
  powerW: number
  interior?: (Partial<InteriorInputs> & { c12Base?: 'C3' | 'C4' | 'C5' }) | null
}

/**
 * Una fila por circuito de vivienda: vivienda, circuito, calibre de su PIA,
 * sección efectiva, longitud y caída, con los mismos números que la tabla.
 */
export function housingCircuitReportRows(dwellings: readonly ReportDwelling[], parking: number): string[][] {
  return dwellings.flatMap(dwelling => {
    const { c4Mode, c4Pair } = resolveC4Split(dwelling.interior)
    return housingCircuitsFor(dwelling.powerW, { hasIrve: parking > 0, c4Mode, c4Pair, c12Base: resolveC12Base(dwelling.interior?.c12Base), disabledCircuits: dwelling.interior?.disabledCircuits ?? [] }).map(circuit => {
      const lengthM = housingCircuitLength(dwelling.interior?.lengths, circuit)
      const sizing = housingCircuitSizing(circuit, lengthM, dwelling.interior?.sectionOverride?.[circuit.id] ?? null)
      return [
        dwelling.label,
        `${circuit.id} · ${circuit.name}`,
        circuit.breakerA == null ? '—' : `${circuit.breakerA} A`,
        sizing.effectiveSection == null ? '—' : `${sizing.effectiveSection} mm²`,
        `${fmt(lengthM, 1)} m`,
        sizing.dropPercent == null ? '—' : `${fmt(sizing.dropPercent, 2)} %`,
      ]
    })
  })
}

/**
 * Una fila por estancia de cada vivienda. La estancia se imprime con la misma
 * etiqueta que la card de estancias (S10): nombre si lo lleva y, sin nombre, el
 * tipo numerado cuando comparte tipo.
 */
export function housingRoomReportRows(dwellings: readonly ReportDwelling[]): string[][] {
  return dwellings.flatMap(dwelling => {
    const interior = resolveInterior(dwelling.powerW, dwelling.interior)
    const rooms = interior.rooms ?? []
    const labels = roomLabels(rooms)
    return rooms.map((room, index) => [
      dwelling.label,
      labels[index],
      `${fmt(room.area, 1)} m²`,
      `${fmt(room.length, 1)} m`,
    ])
  })
}

/**
 * Una fila por vivienda con los puntos de cada circuito y el total. El grado de
 * la vivienda entra en la regla: las estancias declaran C6 y C7 sólo en
 * elevada, y el informe imprime lo mismo que la card (L7).
 */
export function housingPointReportRows(dwellings: readonly ReportDwelling[], parking: number): string[][] {
  return dwellings.map(dwelling => {
    const interior = resolveInterior(dwelling.powerW, dwelling.interior)
    const points = applyPointOverrides(totalPoints(interior.rooms ?? [], {
      hasHeating: interior.hasHeating,
      hasCooling: interior.hasCooling,
      hasDryer: interior.hasDryer,
      hasIrve: parking > 0,
    }, housingGradeFor(dwelling.powerW)), interior.pointsOverride)
    return [dwelling.label, ...POINT_CIRCUITS.map(circuit => String(points.totals[circuit])), String(points.totalPoints)]
  })
}
