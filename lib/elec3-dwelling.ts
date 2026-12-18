/**
 * Adaptador entre el estado vivo de una vivienda y el modelo ELEC-3.
 *
 * El modelo (`lib/elec3.ts`) no calcula: recibe la derivación individual y los
 * circuitos ya dimensionados. Este módulo arma esa entrada desde lo que la app
 * tiene en memoria —la DI de la pestaña Cuadros, los circuitos de la ITC-BT-25
 * de esa vivienda, sus longitudes y las dos hojas administrativas— sin leer
 * archivos, sin DOM y sin efectos.
 *
 * Regla del proyecto: ninguna celda se estima. Lo que una función existente del
 * proyecto no expone queda a `null` y se pinta como pendiente.
 */

import { resolveAdministrative } from './administrative.ts'
import { HOUSING_CIRCUIT_VOLTAGE, c4BranchPoints, circuitPowerW, housingCircuitForecastW, housingCircuitLength, housingCircuitSimultaneityPercent, housingCircuitSizing, housingCircuitsFor, housingGradeFor, resolveC4Split, withC12Base } from './housing-circuits.ts'
import type { HousingCircuit } from './housing-circuits.ts'
import { interiorConductorCableType } from './interior-conductors.ts'
import type { InteriorConductor } from './interior-conductors.ts'
import { protectiveSection } from './conductor-sections.ts'
import { applyPointOverrides, totalPoints } from './housing-points.ts'
import { getSimultaneityCoefficient } from './simultaneity.ts'
import { defaultCircuitsFor, evaluateInterior } from './interior-installation.ts'
import type { InteriorInputs, InteriorState } from './interior-installation.ts'
import { differentialLabel, normalizeDifferentials } from './differentials.ts'
import { igaForDerivation } from './housing-supply.ts'
import type { AdministrativeInput, DwellingCircuitInput, DwellingDocumentInput, ExportedLineResult, LgaContext } from './elec3.ts'

/** Tipos de instalación que el impreso reconoce; cualquier otro token queda pendiente. */
const INSTALLATION_TYPES = new Set(['nueva', 'ampliacion', 'reforma'])

/** Un número ya calculado por la app, o `null` si no lo hay. */
function num(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

/** Un vatio en kilovatios, como lo imprime la hoja. */
function kw(watts: unknown): number | null {
  const value = num(watts)
  return value == null ? null : value / 1000
}

/** La derivación individual tal como la deja el motor de líneas. */
interface LiveDerivation {
  powerW?: number
  label?: string
  method?: string
  cosPhi?: number
  lengthM?: number
  installation?: 'air' | 'buried'
  tubeDiameter?: number
  result?: ExportedLineResult
  protectionA?: number | null
  housingIgaA?: number | null
}

/** La LGA ya calculada por `calculateProject`. */
interface LiveLga {
  powerW?: number
  tubeDiameter?: number
  result?: ExportedLineResult
}

/** El interior declarado por la vivienda, con lo que el motor propaga sin tipar. */
interface SourceInterior extends Partial<InteriorInputs> {
  c12Base?: unknown
  c4Mode?: number
  c4Pair?: string | null
  differentials?: unknown
}

/** Los datos con los que se arma la entrada documental de una vivienda. */
export interface DwellingDocumentSource {
  derivation?: LiveDerivation | null
  interior?: SourceInterior | null
  circuits?: HousingCircuit[]
  projectInfo?: Partial<Record<string, string>> | null
  lga?: LiveLga | null
  hasIrve?: boolean
  date?: string
  conductorType?: InteriorConductor
  disabledCircuits?: string[]
}

/**
 * El contexto del edificio que la hoja imprime junto a la vivienda. Sale de la
 * LGA ya calculada por `calculateProject`, con las mismas columnas que usa
 * `buildDocument` para una exportación.
 */
function lgaContext(lga: LiveLga | null | undefined): LgaContext | null {
  if (lga == null) return null
  const raw: ExportedLineResult = lga.result ?? {}
  const result: ExportedLineResult = raw.documentable ?? raw
  return {
    potencia: kw(lga.powerW),
    seccio: num(result.effectiveSection ?? result.finalSection),
    proteccio: num(result.protection),
    neutre: num(result.neutralSection),
    terra: num(result.protectiveSection),
    tub: num(lga.tubeDiameter),
    caiguda: num(result.dropPercent),
  }
}

/**
 * Un circuito de la ITC-BT-25 ya resuelto para la hoja.
 *
 * La sección y la caída salen de `housingCircuitSizing` con la longitud que el
 * proyecto declara; el PIA y el tubo, de la tabla 1. La potencia del tramo es la
 * prevista, la misma que muestra la card: P/toma (tabla 1, o la que el proyecto
 * fija en C8/C9/C11/C13) por los puntos que el proyecto declara y por fs · fu
 * (ITC-BT-25 §3 y tabla 1), con los factores no publicados en 1. El factor de
 * simultaneidad se escribe en su columna del modelo como fs · fu · 100. El
 * momento es la aritmética de unidades del motor: kW · m.
 */
function circuitInput(circuit: HousingCircuit, interior: SourceInterior, points: Record<string, number>): DwellingCircuitInput {
  const lengthM = housingCircuitLength(interior?.lengths, circuit)
  const sizing = housingCircuitSizing(circuit, lengthM, interior?.sectionOverride?.[circuit.id] ?? null)
  const documentable = sizing.documentable ?? sizing
  const perPointW = circuitPowerW(circuit.id, interior?.circuitPowerOverride) ?? circuit.powerPerPointW
  const count = num(points?.[circuit.id])
  const powerW = perPointW == null || count == null || count <= 0
    ? null
    : housingCircuitForecastW({ powerPerPointW: perPointW, points: count, fs: circuit.fs, fu: circuit.fu })

  return {
    id: circuit.id,
    label: circuit.name == null ? circuit.id : `${circuit.id} · ${circuit.name}`,
    powerW: powerW ?? undefined,
    // Términos con los que la planilla muestra la fórmula de la potencia prevista.
    powerTerms: perPointW == null || count == null || count <= 0 ? undefined : {
      powerPerPointW: perPointW,
      points: count,
      fs: circuit.fs ?? null,
      fu: circuit.fu ?? null,
    },
    simultaneitat: housingCircuitSimultaneityPercent(circuit),
    lengthM,
    breakerA: num(circuit.breakerA) ?? undefined,
    section: documentable.effectiveSection,
    momentKwM: powerW == null || powerW <= 0 ? undefined : (powerW / 1000) * lengthM,
    dropPercent: documentable.dropPercent,
    // Neutro y PE de los circuitos interiores: el neutro iguala la fase y el PE
    // sigue la tabla ITC-BT-18 (igual hasta 16 mm², 16 hasta 35 y mitad después).
    // Siguen a la sección documentada, no a un override que no se imprime.
    neutralSection: documentable.effectiveSection ?? undefined,
    protectiveSection: documentable.effectiveSection == null ? undefined : protectiveSection(documentable.effectiveSection),
    // Los circuitos de vivienda de la ITC-BT-25 van bajo tubo: la tabla 1 fija el
    // diámetro, y la canalización de la hoja se escribe con ese dato.
    installation: 'air',
    tubeDiameter: num(circuit.tube) ?? undefined,
  }
}

/**
 * La entrada de `buildDwellingDocument` para una vivienda, desde el estado vivo.
 */
export function dwellingDocumentInput({ derivation, interior, circuits, projectInfo, lga, hasIrve = false, date, conductorType, disabledCircuits = [] }: DwellingDocumentSource = {}): DwellingDocumentInput {
  const line: LiveDerivation = derivation ?? {}
  const info = projectInfo ?? {}
  const housing: SourceInterior = interior ?? {}
  const powerW = num(line.powerW)
  const { c4Mode, c4Pair } = resolveC4Split(housing)
  // Los circuitos de la vivienda los resuelve la app; sin ellos se resuelven acá
  // con el grado de electrificación de su escalón de potencia y el modo de C4.
  // C12 hereda lo que la vivienda declara que amplía aunque las filas lleguen ya
  // resueltas: la declaración vive en el interior, no en el rótulo del circuito.
  const rows = withC12Base(
    Array.isArray(circuits) ? circuits : housingCircuitsFor(powerW ?? 0, { hasIrve, c4Mode, c4Pair, disabledCircuits }),
    housing.c12Base,
  )
  const result: ExportedLineResult = line.result ?? {}
  const documentable: ExportedLineResult = result.documentable ?? result
  // Las protecciones que la vivienda exige: mismo cálculo que muestra su cuadro.
  // C4 suma circuitos físicos pero no diferenciales (nota 8 de la tabla 1).
  const evaluation = evaluateInterior(
    { igaA: igaForDerivation(line), powerW: powerW ?? 0, ...housing, circuits: Math.max(0, defaultCircuitsFor(powerW ?? 0) + (c4Mode - 1) - disabledCircuits.length), c4Mode } as InteriorState,
  )
  // Los diferenciales declarados son la fuente de verdad del impreso. No se
  // infiere el calibre: sólo se imprime si quedó declarado por dispositivo.
  const { devices: differentialDevices } = normalizeDifferentials({
    differentials: housing.differentials,
    differentialType: housing.differentialType,
    circuitIds: rows.map(circuit => circuit.id),
    minimum: evaluation.differentials,
  })
  // La hoja 2 no adivina nada: la herencia entre lo declarado en el proyecto y lo
  // declarado por esta instalación la resuelve `resolveAdministrative`, que además
  // deriva el `uso` del tipo de derivación (S5, S6).
  const resolved = resolveAdministrative(info, derivation)
  // Los puntos que la vivienda instala, por circuito: el mínimo de las estancias
  // con lo que el proyecto haya declarado encima. Sin puntos no hay potencia de
  // circuito que escribir, y la celda queda pendiente en vez de suponerse. El
  // grado decide si las estancias declaran C6 y C7: la hoja y la card cuentan lo
  // mismo, y un C6 viejo en una vivienda básica no se imprime (L7).
  const pointTotals = applyPointOverrides(
    totalPoints(housing.rooms ?? [], { hasHeating: housing.hasHeating, hasCooling: housing.hasCooling, hasDryer: housing.hasDryer }, housingGradeFor(powerW ?? 0)),
    housing.pointsOverride,
  ).totals
  // Los puntos de C4 se reparten entre sus ramas; dividir un circuito nunca
  // duplica la potencia prevista de la vivienda.
  const points = { ...pointTotals, ...c4BranchPoints(pointTotals.C4 ?? 0, c4Mode, c4Pair) }

  const administrative: AdministrativeInput = {
    titular: resolved.titular ?? undefined,
    uso: resolved.uso ?? undefined,
    emplazamiento: {
      calle: resolved.emplazamiento.calle ?? undefined,
      numero: resolved.emplazamiento.numero ?? undefined,
      piso: resolved.emplazamiento.piso ?? undefined,
      puerta: resolved.emplazamiento.puerta ?? undefined,
      localidad: resolved.emplazamiento.localidad ?? undefined,
      codigoPostal: resolved.emplazamiento.codigoPostal ?? undefined,
    },
    ...(INSTALLATION_TYPES.has(resolved.instalacion ?? '') ? { instalacion: resolved.instalacion as 'nueva' | 'ampliacion' | 'reforma' } : {}),
    distribuidora: resolved.distribuidora ?? undefined,
    resistenciaTierraOhm: resolved.resistenciaTierraOhm,
    superficieLocalM2: resolved.superficieLocalM2,
    seccionDi: num(documentable.effectiveSection ?? documentable.finalSection),
    potenciaMaximaAdmisibleKw: kw(num(result.maxAdmissiblePowerW) ?? evaluation.maxPowerW),
    tensionV: HOUSING_CIRCUIT_VOLTAGE,
    potenciaInstalarKw: kw(powerW),
    igaA: num(igaForDerivation(line)),
    // El motor resuelve cuántos diferenciales exige la vivienda y con qué
    // sensibilidad; el calibre del aparato lo elige el instalador.
    diferenciales: differentialDevices.map(device => ({
      circuito: device.circuits.join(', ') || undefined,
      nombre: differentialLabel(device),
      inA: device.inA,
      sensibilidadMa: device.sensitivityMa,
    })),
  }

  // El tipo de conductor es una declaración del instalador (ITC-BT-26), no un
  // dato que el motor exponga: se imprime en los circuitos cuando se eligió y se
  // deja pendiente cuando nadie lo declaró. La DI conserva el cable del motor.
  const circuitRows = rows
    .map(circuit => circuitInput(circuit, housing, points))
    .map(circuit => conductorType ? { ...circuit, cableType: interiorConductorCableType(conductorType) } : circuit)

  return {
    obra: resolved.emplazamiento.calle ?? undefined,
    data: date,
    totalKw: kw(powerW),
    lga: lgaContext(lga),
    // Un solo valor de aislamiento para toda la vivienda; la hoja lo repite en
    // la DI y en cada circuito. Sin declararlo la celda queda pendiente.
    aillament: num(housing.insulationKohm) ?? undefined,
    // El calibre del ICP sale de la potencia contratada (nota 1 del modelo) y el
    // protector de sobretensiones es una declaración de la vivienda: los dos los
    // resuelve el motor para el ELEC-2, no la hoja del ELEC-3.
    icpA: evaluation.icpRatingA,
    hasSurge: Boolean(housing.hasSurge),
    surgeType: housing.surgeType,
    installationType: housing.installationType,
    buriedDepthM: num(housing.buriedDepthM) ?? undefined,
    derivation: {
      label: line.label,
      method: line.method,
      // Una derivación individual alimenta una vivienda: el coeficiente de la
      // tabla ITC-BT-10 para n = 1 es 1, o sea 100 % en la celda del impreso.
      simultaneitat: getSimultaneityCoefficient(1) * 100,
      powerW: line.powerW,
      powerTerms: typeof line.powerW === 'number' && Number.isFinite(line.powerW) ? { powerW: line.powerW } : undefined,
      cosPhi: num(line.cosPhi) ?? undefined,
      lengthM: num(line.lengthM) ?? undefined,
      installation: line.installation,
      tubeDiameter: num(line.tubeDiameter) ?? undefined,
      result: line.result,
    },
    circuits: circuitRows,
    administrative,
  }
}
