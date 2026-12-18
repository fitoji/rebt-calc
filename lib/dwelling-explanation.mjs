/**
 * Las explicaciones didácticas de una vivienda, en un solo punto de entrada.
 *
 * Vivía dentro de `components/interior-panel.tsx`, y el informe no puede
 * importar un componente. Acá la card y el PDF de la memoria entran por la
 * misma función: no hay una segunda forma de explicar el DGMP que pueda
 * quedar desincronizada de la primera.
 *
 * Igual que el resto de los explicadores, este módulo no recalcula: arma el
 * estado que ya producen las funciones puras y se lo pasa a
 * `explainInterior` / `explainHousingPoints`.
 */

import { explainHousingPoints, explainInterior } from './calculation-explanations.mjs'
import { normalizeDifferentials } from './differentials.mjs'
import { housingCircuitsFor, housingGradeFor, resolveC4Split } from './housing-circuits.mjs'
import { applyPointOverrides, totalPoints } from './housing-points.mjs'
import { defaultCircuitsFor, evaluateInterior, resolveInterior } from './interior-installation.mjs'
import { igaForDerivation } from './housing-supply.mjs'

/**
 * El interior de una vivienda, normalizado. Misma forma que
 * `InteriorInputsState` del panel; el tipo fuerte se queda allí porque este
 * módulo es JS puro.
 *
 * @param {{ powerW: number, interior?: object | null }} dwelling
 * @returns {object}
 */
export function resolveInteriorInputs(dwelling) {
  const resolved = resolveInterior(dwelling.powerW, dwelling.interior)
  return {
    contractedPowerW: resolved.contractedPowerW ?? 0,
    circuits: resolved.circuits ?? 0,
    hasSurge: resolved.hasSurge ?? false,
    lengths: resolved.lengths ?? {},
    rooms: (resolved.rooms ?? []).map((room, index) => ({ ...room, id: room.id ?? `room-${index}` })),
    hasHeating: resolved.hasHeating ?? false,
    hasCooling: resolved.hasCooling ?? false,
    hasDryer: resolved.hasDryer ?? false,
    pointsOverride: resolved.pointsOverride ?? {},
    circuitPowerOverride: resolved.circuitPowerOverride ?? {},
    sectionOverride: resolved.sectionOverride ?? {},
    insulationKohm: resolved.insulationKohm,
    installationType: resolved.installationType,
    buriedDepthM: resolved.buriedDepthM,
    surgeType: resolved.surgeType,
    hasDifferential: resolved.hasDifferential ?? false,
    differentialType: resolved.differentialType,
    c4Mode: resolveC4Split(resolved).c4Mode,
    c4Pair: resolveC4Split(resolved).c4Pair,
    disabledCircuits: Array.isArray(resolved.disabledCircuits) ? resolved.disabledCircuits : [],
    differentials: resolved.differentials,
  }
}

/**
 * Estado derivado de una vivienda y sus dos explicaciones didácticas.
 *
 * @param {{ powerW: number, housingIgaA?: number | null, protectionA?: number | null, housingAreaM2?: number, interior?: object | null }} dwelling
 * @param {{ hasIrve?: boolean, powerUnit?: 'W' | 'kW', conductorType?: string | null }} [options]
 * @returns {{ interior: { title: string, steps: object[] }, points: { title: string, steps: object[] } }}
 */
export function explainDwelling(dwelling, { hasIrve = false, powerUnit = 'W', conductorType = null } = {}) {
  const inputs = resolveInteriorInputs(dwelling)
  const { c4Mode, c4Pair } = resolveC4Split(inputs)
  const grade = housingGradeFor(dwelling.powerW)
  const circuits = housingCircuitsFor(dwelling.powerW, { hasIrve, c4Mode, c4Pair, disabledCircuits: inputs.disabledCircuits })
  const evaluation = evaluateInterior({
    igaA: igaForDerivation(dwelling),
    powerW: dwelling.powerW,
    ...inputs,
    circuits: Math.max(0, defaultCircuitsFor(dwelling.powerW) + (c4Mode - 1) - inputs.disabledCircuits.length),
    c4Mode,
  })
  const { devices: differentialDevices } = normalizeDifferentials({
    differentials: inputs.differentials,
    differentialType: inputs.differentialType,
    circuitIds: circuits.map(circuit => circuit.id),
    minimum: evaluation.differentials,
  })
  const rooms = inputs.rooms ?? []
  // Declarar puntos en C8, C9 o C10 implica que la vivienda prevé esa carga:
  // misma regla que la columna Puntos de la card.
  const foreseen = (circuitId, stored) => {
    const declared = inputs.pointsOverride?.[circuitId]
    return declared == null ? stored : declared > 0
  }
  const pointFlags = {
    hasHeating: foreseen('C8', inputs.hasHeating),
    hasCooling: foreseen('C9', inputs.hasCooling),
    hasDryer: foreseen('C10', inputs.hasDryer),
    hasIrve,
  }
  // El grado decide si las estancias declaran C6 y C7: la explicación y la card
  // leen el mismo total, así que un C6 viejo en una vivienda básica no se explica.
  const points = totalPoints(rooms, pointFlags, grade)
  const effectivePoints = applyPointOverrides(points, inputs.pointsOverride)
  const roomsArea = rooms.reduce((sum, room) => sum + Math.max(0, room.area || 0), 0)
  const dwellingArea = dwelling.housingAreaM2 ?? 0

  return {
    interior: explainInterior(
      { igaA: igaForDerivation(dwelling), powerW: dwelling.powerW, ...inputs },
      evaluation,
      { grade, circuits, differentialDevices, powerUnit, conductorType },
    ),
    points: explainHousingPoints(rooms, points, pointFlags, { installed: effectivePoints, area: { dwellingArea, roomsArea } }),
  }
}
