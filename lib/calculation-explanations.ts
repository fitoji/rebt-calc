/**
 * Structured explanations for the line-sizing engine.
 *
 * This module never recalculates: every number it prints comes from the
 * `sizeLine` result or from the inputs the user already provided. The UI and
 * the PDF consume the same steps, so the explanation cannot drift from the
 * calculation.
 */

import type { CalculationSettings } from './calculation-settings.ts'
import type { HousingCircuit } from './housing-circuits.ts'
import type { DifferentialDevice } from './differentials.ts'
import type { InteriorConductor } from './interior-conductors.ts'
import type { InstallationType as ConduitInstallationType, InteriorEvaluation, InteriorState, SurgeType } from './interior-installation.ts'
import type { InstallationType as LinkInstallationType } from './installation-config.ts'
import type { MeterCenter, MeterCenterEvaluation } from './meter-center.ts'
import type { LineRole, LineSystem } from './line-state.ts'
import type { PowerUnit } from './power-units.ts'
import type { LineState } from './line-state.ts'

type ExplanationRow = {
  label?: string
  value?: string
  section?: number
  tableCurrent?: number
  correctedCurrent?: number
  dropPercent?: number
  dropPercentIn?: number | null
  status?: 'chosen' | 'discarded'
  reason?: string
}

export type ExplanationStep = {
  id: string
  title: string
  kind: 'table' | 'formula' | 'selection' | 'text' | 'list'
  rows?: ExplanationRow[]
  formula?: string
  substitution?: string
  result?: string
  note?: string
  criterion?: string
  text?: string
  items?: string[]
}

export interface ExplanationDocument {
  title: string
  steps: ExplanationStep[]
}

export interface LineExplanation {
  title: string
  line: LineRole
  system: LineSystem
  steps: ExplanationStep[]
}

interface CircuitSizingResult {
  finalSection?: number | null
  section?: number | null
  protection?: number | null
  dropPercent?: number | null
  ratedCurrent?: number | null
  correctedCurrent?: number | null
  sectionByDrop?: number | null
  minimumSection?: number | null
}

interface LineSizingCandidate {
  section: number
  tableCurrent: number
  correctedCurrent: number
  dropPercent: number
  dropPercentIn: number | null
  meetsMinimum?: boolean
  meetsDrop?: boolean
  meetsDropIn?: boolean
  meetsCurrent?: boolean
}

interface LineSizingResult {
  sectionByDrop: number
  voltageV: number
  ratedCurrent: number
  groupingFactor: number
  minimumSection: number
  minimumTube: number | null
  cableType: string | null
  neutralSection: number | null
  protectiveSection: number | null
  momentKwM: number
  housingIga: number | null
  maxAdmissiblePowerW: number | null
  candidates?: LineSizingCandidate[]
  protection: number | null
  suggestedProtection: { rating: number; admissible: number } | null
  autoSection: number | null
  sectionOverride: number | null
  effectiveSection: number | null
  finalSection: number | null
  tableCurrent: number | null
  correctedCurrent: number | null
  dropPercent: number | null
  dropPercentIn: number | null
  dropVoltLimit: number
  problems: string[]
}

interface LoadHousingRow {
  level: string
  power: number
  homes: number
  area?: number
}

interface LoadForecastState {
  housing?: LoadHousingRow[]
  locals?: Array<{ name: string }>
  garages?: Array<{ name: string }>
  elevators?: unknown[]
  motors?: unknown[]
  otherLoads?: unknown[]
  lighting?: unknown[]
  parking?: number
  irveOption?: number
}

interface LoadForecastResult {
  homes: number
  housingPower: number
  average: number
  cs: number
  p1: number
  p2: number
  p3: number
  p4: number
  p5: number
  total: number
  plazas: number
  lightingPower: number
  motorIncrement: number
  elevatorPower: number
  motorPower: number
  largestMotorPower: number
  otherPower: number
  localPowers?: number[]
  garagePowers?: number[]
  irveCs: number
}

interface ExplainInteriorMeta {
  grade?: string
  circuits?: HousingCircuit[]
  differentialDevices?: DifferentialDevice[]
  powerUnit?: PowerUnit
  conductorType?: InteriorConductor | null
}

interface HousingPointsTotals {
  totals: Record<string, number>
  requiredCircuits: Record<string, number>
  totalPoints: number
}

interface HousingPointRoom {
  type: string
  area: number
  length: number
  nombre?: unknown
}

interface HousingPointFlags {
  hasHeating?: boolean
  hasCooling?: boolean
  hasDryer?: boolean
  hasIrve?: boolean
}

interface InstalledPointsSummary {
  totals?: Record<string, number> | null
  requiredCircuits?: Record<string, number> | null
  overridden?: string[] | null
}

interface HousingPointsArea {
  dwellingArea: number
  roomsArea: number
}

interface HousingPointsOptions {
  installed?: InstalledPointsSummary | null
  area?: HousingPointsArea | null
}

interface InteriorBoardSupply {
  label: string
  system: 'single-phase' | 'three-phase'
  powerW: number
}

interface InteriorBoardSummary {
  totalPowerW: number
  ib: number
  switchA: number | null
  supplyIb: number
  supplySwitchA: number | null
  supplyMaxPowerW: number | null
  sensitivityMa: number
  problems?: string[]
}

interface InteriorBoardCircuit {
  description: string
  use: string
  powerW: number
  lengthM: number
}

const MIN_STEP_TEXT: Record<LineRole, string> = {
  lga: 'ITC-BT-14 §3: «La sección mínima será de 10 mm2 en cobre o 16 mm2 en aluminio». El mínimo depende del tipo de línea y del material del conductor, no de si el suministro es monofásico o trifásico.',
  di: 'ITC-BT-15 §3: «La sección mínima será de 6 mm2 para los cables polares, neutro y protección y de 1,5 mm2 para el hilo de mando». El mínimo es el mismo en suministros monofásicos y trifásicos.',
}

const fmt = (value: number, digits = 2): string =>
  new Intl.NumberFormat('es-ES', {
    maximumFractionDigits: digits,
    minimumFractionDigits: digits,
  }).format(value)

const unit = (value: number | null | undefined, suffix: string, digits = 2): string =>
  value == null ? '—' : `${fmt(value, digits)} ${suffix}`

import { lgaNeutralSection, protectiveSection } from './conductor-sections.ts'
import { formatPower } from './power-units.ts'
import { gammaFor, insulationFor, recommendedGammaFor } from './line-state.ts'
import { interiorConductorCableType } from './interior-conductors.ts'
import { ASSEMBLY_LABELS, CABINET_LABELS, FLOOR_LABELS } from './meter-center.ts'
import { limitsForInstallation } from './installation-config.ts'
import { MAX_POINTS, POINT_CIRCUITS, POINT_CIRCUIT_LABELS, roomLabels } from './housing-points.ts'
import { housingCircuitSizing } from './housing-circuits.ts'
import { HOUSING_CIRCUIT_POWER_LIMITS, NORMATIVE_REGISTRY } from './normative-tables.ts'

const MINIMUM_DOC: Record<LineRole, string> = {
  lga: 'ITC-BT-14 §3',
  di: 'ITC-BT-15 §3',
}

/** Rótulo del protector de sobretensiones, ITC-BT-23 (los mismos valores del ELEC-3). */
const SURGE_LABEL: Record<SurgeType, string> = {
  tipo1: 'de Tipo 1 · descargas atmosféricas',
  tipo2: 'de Tipo 2 · sobretensiones por maniobras',
  tipo3: 'de Tipo 3 · protección en el punto de utilización',
}

/** Canalización declarada de la vivienda; los valores son los del panel de Cuadros. */
const CONDUIT_LABEL: Record<ConduitInstallationType, string> = {
  sinTubo: 'Sin tubo protector (sistema)',
  tuboEncastrado: 'Bajo tubo · encastrado',
  tuboSinEncastrar: 'Bajo tubo · sin encastrar',
  enterrado: 'Conductor enterrado',
}

/**
 * Sección adoptada de un resultado de `sizeLine`. El subconjunto histórico
 * `{ section }` de los cuadros de locales sigue aceptándose.
 */
const sectionOf = (result: CircuitSizingResult): number | null => result.finalSection ?? result.section ?? null

function inputsStep(
  state: LineState,
  result: LineSizingResult,
  { threePhase, line, powerUnit }: { threePhase: boolean; line: LineRole; powerUnit: PowerUnit },
): ExplanationStep {
  const insulation = insulationFor(state, line)
  const gamma = gammaFor(state, line)
  const recommendedGamma = recommendedGammaFor(state, line)
  const maxServiceTemperature = insulation === 'XLPE' ? 90 : 70
  const insulationName = insulation === 'XLPE' ? 'termoestable (XLPE/EPR)' : 'termoplástico (PVC)'
  const note = gamma === recommendedGamma
    ? `γ = ${fmt(gamma, 2)} m/(Ω·mm²): cobre a ${maxServiceTemperature} °C, la temperatura máxima de servicio del aislamiento ${insulationName}. El anexo 2 de la Guía del REBT pide tomar ese valor y nunca el de 20 °C (56), porque cuanto menor es γ más sección pide el mismo límite de caída y la línea se dimensiona para el caso más desfavorable. La ITC-BT-07 fija las temperaturas máximas de servicio: 70 °C en PVC (48) y 90 °C en XLPE/EPR (44). Las fórmulas de la línea van en vatios: es la unidad con la que están escritas y con la que trabaja el motor.`
    : `γ = ${fmt(gamma, 2)} m/(Ω·mm²): elegida a mano en el proyecto. El aislamiento ${insulationName} fija ${fmt(recommendedGamma, 2)} m/(Ω·mm²) a ${maxServiceTemperature} °C, que es el valor que pide el anexo 2 de la Guía del REBT; con el elegido la caída no se calcula para el caso más desfavorable y la sección resultante puede quedar por debajo de la que exige la Guía. La ITC-BT-07 fija las temperaturas máximas de servicio: 70 °C en PVC (48) y 90 °C en XLPE/EPR (44). Las fórmulas de la línea van en vatios: es la unidad con la que están escritas y con la que trabaja el motor.`

  return {
    id: 'inputs',
    title: 'Datos de partida',
    kind: 'table',
    rows: [
      { label: 'Potencia prevista', value: formatPower(state.powerW, powerUnit) },
      { label: threePhase ? 'Tensión entre fases' : 'Tensión fase-neutro', value: unit(result.voltageV ?? state.voltageV, 'V', 0) },
      { label: 'Factor de potencia (cos φ)', value: fmt(state.cosPhi, 2) },
      { label: 'Longitud de la línea', value: unit(state.lengthM, 'm') },
      { label: 'Caída máxima admisible', value: unit(state.maxDropPercent, '%') },
      { label: 'Conductividad (γ)', value: unit(gamma, 'm/(Ω·mm²)') },
      { label: 'Método de instalación', value: state.method },
      { label: 'Aislamiento', value: line === 'lga' ? 'XLPE · RZ1-K' : state.insulation },
      { label: 'Circuitos agrupados', value: fmt(state.circuits ?? 1, 0) },
      { label: 'Tipo de instalación', value: state.installation === 'buried' ? 'Enterrada bajo tubo' : 'Al aire' },
      { label: 'Factor de agrupamiento', value: fmt(result.groupingFactor, 2) },
    ],
    note,
  }
}

function currentStep(state: LineState, result: LineSizingResult, { threePhase }: { threePhase: boolean }): ExplanationStep {
  const formula = threePhase
    ? 'I_b = P / (√3 · U · cos φ)'
    : 'I_b = P / (U · cos φ)'
  const denominator = threePhase
    ? `√3 · ${fmt(result.voltageV ?? state.voltageV, 0)} V · ${fmt(state.cosPhi, 2)}`
    : `${fmt(result.voltageV ?? state.voltageV, 0)} V · ${fmt(state.cosPhi, 2)}`

  return {
    id: 'current',
    title: 'Intensidad de cálculo',
    kind: 'formula',
    formula,
    substitution: `I_b = ${fmt(state.powerW, 0)} W / (${denominator})`,
    result: unit(result.ratedCurrent, 'A'),
    note: 'La intensidad de cálculo es la corriente que la línea debe transportar en servicio normal.',
  }
}

function momentStep(state: LineState, result: LineSizingResult): ExplanationStep {
  return {
    id: 'moment',
    title: 'Momento eléctrico',
    kind: 'formula',
    formula: 'M = P(kW) · L',
    substitution: `M = ${fmt(state.powerW / 1000, 2)} kW · ${fmt(state.lengthM, 2)} m`,
    result: unit(result.momentKwM, 'kW·m'),
    note: 'El ELEC-3 pide el momento eléctrico en cada fila de la memoria, porque resume la carga y la longitud en un solo número. En monofásica a 230 V con γ = 48 m/(Ω·mm²) el atajo de la guía es e(%) ≈ 0,0788 · M / S: con el momento y la sección ya se puede comprobar la caída sin rehacer la fórmula.',
  }
}

function dropStep(state: LineState, result: LineSizingResult, { threePhase, line }: { threePhase: boolean; line: LineRole }): ExplanationStep {
  const gamma = gammaFor(state, line)
  const formula = threePhase
    ? 'S = (P · L) / (γ · U · ΔU)'
    : 'S = (2 · P · L) / (γ · U · ΔU)'
  const denominator = `${fmt(gamma, 2)} · ${fmt(result.voltageV ?? state.voltageV, 0)} V · ${fmt(result.dropVoltLimit, 2)} V`
  const numerator = threePhase
    ? `${fmt(state.powerW, 0)} W · ${fmt(state.lengthM, 2)} m`
    : `2 · ${fmt(state.powerW, 0)} W · ${fmt(state.lengthM, 2)} m`

  return {
    id: 'drop',
    title: 'Sección por caída de tensión',
    kind: 'formula',
    formula,
    substitution: `ΔU = ${fmt(state.maxDropPercent, 2)} % de ${fmt(result.voltageV ?? state.voltageV, 0)} V = ${fmt(result.dropVoltLimit, 2)} V; S = ${numerator} / (${denominator})`,
    result: unit(result.sectionByDrop, 'mm²'),
    note: 'La sección por caída es el mínimo que mantiene la tensión al final de la línea dentro del límite. La caída que calcula esta tarjeta es la parcial del tramo; el ELEC-3 pide además la total, que suma los tramos aguas arriba (LGA + derivación). La Guía-BT-25 admite compensar tramos: el total puede llegar a la suma de los límites parciales, nunca a más.',
  }
}

function thermalStep(result: LineSizingResult): ExplanationStep {
  return {
    id: 'thermal',
    title: 'Intensidad admisible corregida',
    kind: 'formula',
    formula: 'I_z = I_z,tabla · f_agrupamiento',
    substitution: `I_z = ${result.tableCurrent == null ? '—' : `${fmt(result.tableCurrent, 0)} A`} · ${fmt(result.groupingFactor, 2)}`,
    result: unit(result.correctedCurrent, 'A'),
    note: 'La intensidad de tabla se corrige por el agrupamiento real de los circuitos. La tabla es la de la propia instrucción de la línea (A/B en la LGA, C/D/E en la derivación); si la combinación no está publicada, la ITC-BT-19.',
  }
}

function reasonFor(candidate: LineSizingCandidate, result: LineSizingResult, state: LineState, line: LineRole): string {
  if (!candidate.meetsMinimum) {
    return `Por debajo del mínimo normativo (${fmt(result.minimumSection, 0)} mm², ${MINIMUM_DOC[line] ?? 'ITC-BT'}).`
  }
  if (!candidate.meetsDrop) {
    return `La caída (${fmt(candidate.dropPercent, 2)} %) supera el máximo (${fmt(state.maxDropPercent, 2)} %).`
  }
  if (candidate.meetsDropIn === false) {
    return `La caída con In (${fmt(candidate.dropPercentIn!, 2)} %) supera el máximo (${fmt(state.maxDropPercent, 2)} %).`
  }
  if (!candidate.meetsCurrent) {
    return `La intensidad corregida (${fmt(candidate.correctedCurrent, 0)} A) no alcanza Ib (${fmt(result.ratedCurrent, 2)} A).`
  }
  if (result.sectionOverride != null && candidate.section !== result.finalSection) {
    return 'Cumple los tres criterios, pero se adoptó la sección fijada para la línea.'
  }
  return 'Cumple los tres criterios: mínimo, caída y corriente.'
}

function selectionStep(state: LineState, result: LineSizingResult, line: LineRole): ExplanationStep {
  const finalSection = result.finalSection
  const candidates = result.candidates ?? []
  const rows = candidates
    .filter(candidate => finalSection == null || candidate.section <= finalSection)
    .map((candidate): ExplanationRow => ({
      section: candidate.section,
      tableCurrent: candidate.tableCurrent,
      correctedCurrent: candidate.correctedCurrent,
      dropPercent: candidate.dropPercent,
      dropPercentIn: candidate.dropPercentIn ?? null,
      status: candidate.section === finalSection ? 'chosen' : 'discarded',
      reason: reasonFor(candidate, result, state, line),
    }))

  let criterion
  if (finalSection == null) {
    criterion = 'Ninguna sección comercial cumple a la vez el mínimo, la caída y la corriente.'
  } else if (result.sectionOverride != null) {
    criterion = result.autoSection == null
      ? `Se adopta la sección fijada (${fmt(finalSection, 0)} mm²); ninguna sección automática cumplía a la vez el mínimo, la caída y la corriente.`
      : `Se adopta la sección fijada (${fmt(finalSection, 0)} mm²); la menor que cumplía los tres criterios era ${fmt(result.autoSection, 0)} mm².`
  } else {
    criterion = 'Se adopta la primera sección comercial que cumple a la vez el mínimo normativo, la caída de tensión y la intensidad admisible corregida.'
  }

  return {
    id: 'selection',
    title: 'Selección de sección',
    kind: 'selection',
    rows,
    result: finalSection == null ? 'Sin sección admisible' : unit(finalSection, 'mm²', 0),
    criterion,
  }
}

function protectionStep(result: LineSizingResult): ExplanationStep {
  return {
    id: 'protection',
    title: 'Protección',
    kind: 'table',
    rows: [
      { label: 'Intensidad de cálculo (Ib)', value: unit(result.ratedCurrent, 'A') },
      { label: 'Intensidad admisible corregida (Iz)', value: unit(result.correctedCurrent, 'A') },
      {
        label: 'Protección propuesta',
        value: result.suggestedProtection == null ? '—' : unit(result.suggestedProtection.rating, 'A', 0),
      },
      {
        label: 'Protección adoptada',
        value: result.protection == null ? '—' : unit(result.protection, 'A', 0),
      },
    ],
    criterion: 'La protección debe cumplir Ib ≤ In ≤ Iz.',
  }
}

function minimumStep(result: LineSizingResult, line: LineRole): ExplanationStep {
  return {
    id: 'minimum',
    title: 'Sección mínima normativa',
    kind: 'text',
    text: `${MIN_STEP_TEXT[line]} Se aplica ${fmt(result.minimumSection, 0)} mm².`,
  }
}

function conductorsStep(state: LineState, result: LineSizingResult, line: LineRole): ExplanationStep {
  const phase = result.finalSection
  const section = (value: number | null | undefined): string => (value == null ? '—' : `${fmt(value, 0)} mm² Cu`)
  const neutral = result.neutralSection ?? (phase == null ? null : (line === 'lga' ? lgaNeutralSection(phase) : phase))
  const protective = result.protectiveSection ?? (phase == null ? null : protectiveSection(phase))
  const tube = state.tubeDiameter == null || state.tubeDiameter <= 0
    ? '—'
    : `${fmt(state.tubeDiameter, 0)} mm${result.minimumTube == null ? '' : ` · mínimo de tabla ${fmt(result.minimumTube, 0)} mm`}`

  const rows = [
    { label: line === 'di' ? 'Fase' : 'Fase (R, S, T)', value: line === 'di' ? section(phase) : (phase == null ? '—' : `3 x ${fmt(phase, 0)} mm² Cu`) },
    { label: 'Neutro', value: section(neutral) },
    { label: 'Protección (PE)', value: section(protective) },
    ...(line === 'di' ? [{ label: 'Hilo de mando', value: '1,5 mm² Cu' }] : []),
    { label: 'Designación', value: result.cableType ?? '—' },
    { label: 'Tubo protector', value: tube },
  ]

  return {
    id: 'conductors',
    title: 'Conductores y canalización de la línea',
    kind: 'table',
    rows,
    note: line === 'di'
      ? 'ITC-BT-15 §3: el neutro tiene la misma sección que la fase, el hilo de mando 1,5 mm² y el conductor de protección sale de la tabla 2 de la ITC-BT-18. La designación la fija la instalación: ES07Z1-K 450/750 V bajo tubo y RZ1-K 0,6/1 kV enterrada, que es el multiconductor de la tabla E. El diámetro del tubo lo fija la tabla F de la guía.'
      : 'ITC-BT-14 tabla 1: el neutro es aproximadamente el 50 % de la fase y nunca inferior a la tabla (10→10, 16→10, 25→16, 50→25, 120→70, 240→120); el conductor de protección sale de la tabla 2 de la ITC-BT-18; la designación es RZ1-K 0,6/1 kV porque la instrucción no admite otra; y el tubo tiene mínimo de tabla (10→75 mm, 50→125, 70→140, 240→200).',
  }
}

function protectionDropStep(state: LineState, result: LineSizingResult, { threePhase, line }: { threePhase: boolean; line: LineRole }): ExplanationStep {
  const gamma = gammaFor(state, line)
  const factor = threePhase ? '√3' : '2'
  const fixed = (state.protectionA ?? 0) > 0

  return {
    id: 'protection-drop',
    title: 'Caída con la protección (In)',
    kind: 'formula',
    formula: `e(%) = (${factor} · I_n · L · cos φ · 100) / (γ · S · U)`,
    substitution: `I_n = ${unit(result.protection, 'A', 0)}; L = ${fmt(state.lengthM, 2)} m; cos φ = ${fmt(state.cosPhi, 2)}; S = ${unit(result.finalSection, 'mm²', 0)}; γ = ${fmt(gamma, 2)}; U = ${fmt(result.voltageV ?? state.voltageV, 0)} V`,
    result: result.dropPercentIn == null ? '—' : `${fmt(result.dropPercentIn, 2)} %`,
    criterion: fixed
      ? 'La protección está fijada: esta caída decide la sección, no la de la carga.'
      : 'La protección la propone el cálculo: esta caída se informa y no cambia la sección.',
    note: 'Guía-BT-25 ap. 3: la caída de un tramo se comprueba con la intensidad nominal del dispositivo de protección (M = 230 · In · L), no con la de la carga. Es el error que más se repite al rellenar el ELEC-3: una sección puede cumplir con Ib y no cumplir con In.',
  }
}

function housingSupplyStep(result: LineSizingResult): ExplanationStep {
  return {
    id: 'housing-iga',
    title: 'Potencia máxima admisible de la vivienda',
    kind: 'formula',
    formula: 'P_máx = U · I_GA',
    substitution: `I_GA = ${fmt(result.housingIga!, 0)} A; U = 230 V`,
    result: unit(result.maxAdmissiblePowerW, 'W', 0),
    note: 'ITC-BT-25 tabla A: la potencia prevista de la vivienda fija el calibre del IGA (5 750 W→25 A, 7 360→32, 9 200→40, 11 500→50, 14 490→63), salvo que la derivación declare otro calibre: el declarado manda y la app avisa si no coincide con el escalón. El IGA no es el ICP: marca el límite de diseño de la instalación, no la potencia contratada. Si la potencia prevista lo supera, la tarjeta lo avisa.',
  }
}

function referenceStep(line: LineRole): ExplanationStep {
  const text = line === 'di'
    ? 'ITC-BT-15 §3: caída máxima del 0,5 % con contadores concentrados en más de un lugar, del 1 % con contadores totalmente concentrados y del 1,5 % en suministros de un único usuario sin línea general; sección mínima de 6 mm² en cobre y 1,5 mm² para el hilo de mando. La intensidad admisible se lee en las tablas C (ES07Z1-K), D (RZ1-K unipolar) y E (multiconductor, el que la instrucción pide en enterrado) de la propia ITC-BT-15; si la combinación no está publicada, en la ITC-BT-19.'
    : 'ITC-BT-14 §3: caída máxima del 0,5 % con contadores totalmente centralizados y del 1 % con centralizaciones parciales; sección mínima de 10 mm² en cobre (16 mm² en aluminio). La LGA se dimensiona con cable unipolar RZ1-K o DZ1-K (XLPE, 0,6/1 kV) porque la instrucción no admite otro aislamiento, y su intensidad admisible se lee en la tabla A (cobre) o B (aluminio) de la propia ITC-BT-14, cuyas filas enterradas ya incluyen el factor 0,8 de la ITC-BT-07; si la combinación no está publicada, en la ITC-BT-19.'

  return {
    id: 'reference',
    title: 'Referencia normativa',
    kind: 'text',
    text,
  }
}

function warningsStep(result: LineSizingResult): ExplanationStep {
  return {
    id: 'warnings',
    title: 'Advertencias',
    kind: 'list',
    items: result.problems,
  }
}

export function explainLineCalculation(
  state: LineState,
  result: LineSizingResult,
  { system = 'three-phase', line = 'lga', powerUnit = 'W' }: {
    system?: LineSystem
    line?: LineRole
    powerUnit?: PowerUnit
  } = {},
): LineExplanation {
  const threePhase = system === 'three-phase'
  const steps = [
    inputsStep(state, result, { threePhase, line, powerUnit }),
    currentStep(state, result, { threePhase }),
    momentStep(state, result),
    dropStep(state, result, { threePhase, line }),
    thermalStep(result),
    minimumStep(result, line),
    selectionStep(state, result, line),
    conductorsStep(state, result, line),
    protectionStep(result),
    protectionDropStep(state, result, { threePhase, line }),
  ]

  if (result.housingIga != null) steps.push(housingSupplyStep(result))
  steps.push(referenceStep(line))
  if (result.problems?.length > 0) steps.push(warningsStep(result))

  return {
    title: line === 'di' ? 'Derivación Individual' : 'Línea General de Alimentación',
    line,
    system,
    steps,
  }
}

function housingStep(state: LoadForecastState, result: LoadForecastResult, unit: PowerUnit): ExplanationStep {
  const rows = (state.housing ?? []).map((row, index) => ({
    label: `Vivienda ${index + 1} · ${row.level}${row.area ? ` · ${fmt(row.area, 0)} m²/viv.` : ''}`,
    value: `${formatPower(row.power, unit)} × ${fmt(row.homes, 0)} = ${formatPower(row.power * Math.max(0, row.homes), unit)}`,
  }))
  if (rows.length === 0) rows.push({ label: 'Viviendas', value: 'Sin viviendas añadidas' })
  rows.push({ label: 'Potencia instalada', value: formatPower(result.housingPower, unit) })
  rows.push({ label: 'Total viviendas', value: `${fmt(result.homes, 0)} uds.` })
  rows.push({ label: 'Potencia media', value: formatPower(result.average, unit) })
  rows.push({ label: 'Coeficiente de simultaneidad', value: fmt(result.cs, 2) })

  return { id: 'housing', title: 'Viviendas consideradas', kind: 'table', rows }
}

function loadP1Step(result: LoadForecastResult, unit: PowerUnit): ExplanationStep {
  return {
    id: 'p1',
    title: 'P1 · Viviendas',
    kind: 'formula',
    formula: 'P1 = P_media · Cs(n)',
    substitution: `P_media = ${formatPower(result.housingPower, unit)} / ${fmt(result.homes, 0)} = ${formatPower(result.average, unit)}; Cs(${fmt(result.homes, 0)}) = ${fmt(result.cs, 2)}; P1 = ${formatPower(result.average, unit)} · ${fmt(result.cs, 2)}`,
    result: formatPower(result.p1, unit),
    note: 'ITC-BT-10 §3.1: la potencia media por vivienda se multiplica por el coeficiente de simultaneidad de la tabla 1.',
  }
}

function loadP2Step(result: LoadForecastResult, settings: CalculationSettings, unit: PowerUnit): ExplanationStep {
  const elevatorContribution = result.elevatorPower * settings.elevatorCoefficient

  return {
    id: 'p2',
    title: 'P2 · Servicios generales',
    kind: 'formula',
    formula: 'P2 = Σ(P_asc · k_asc) + Σ(P_motores) + (k_motor − 1) · P_motor_mayor + Σ(P_otras) + Σ(P_alumbrado)',
    substitution: `Ascensores: ${formatPower(result.elevatorPower, unit)} · ${fmt(settings.elevatorCoefficient, 2)} = ${formatPower(elevatorContribution, unit)}; Motores: ${formatPower(result.motorPower, unit)}; Incremento motor mayor: (${fmt(settings.motorCoefficient, 2)} − 1) · ${formatPower(result.largestMotorPower, unit)} = ${formatPower(result.motorIncrement, unit)}; Otras cargas: ${formatPower(result.otherPower, unit)}; Alumbrado: ${formatPower(result.lightingPower, unit)}`,
    result: formatPower(result.p2, unit),
    note: `ITC-BT-10 §3.2 exige sumar servicios generales sin simultaneidad. El coeficiente ${fmt(settings.motorCoefficient, 2)} del motor mayor es un criterio editable del proyecto, no un factor de previsión de cargas del REBT. ITC-BT-47 §3.2 aplica 125 % a la intensidad del motor mayor al dimensionar conductores de varios motores.`,
  }
}

function loadRowsStep(id: string, title: string, rows: Array<{ name: string }>, powers: number[], unit: PowerUnit): ExplanationStep {
  return {
    id,
    title,
    kind: 'table',
    rows: rows.map((row, index) => ({
      label: row.name,
      value: formatPower(powers[index] ?? 0, unit),
    })),
  }
}

function loadSumStep(id: string, title: string, formula: string, powers: number[], resultValue: number, note: string, unit: PowerUnit): ExplanationStep {
  return {
    id,
    title,
    kind: 'formula',
    formula,
    substitution: powers.length === 0
      ? 'Sin elementos añadidos.'
      : `${formula.split('=')[0].trim()} = ${powers.map(value => formatPower(value, unit)).join(' + ')}`,
    result: formatPower(resultValue, unit),
    note,
  }
}

function loadP5Step(state: LoadForecastState, result: LoadForecastResult, settings: CalculationSettings, unit: PowerUnit): ExplanationStep {
  const option = state.irveOption
  const formula = option === 2 ? 'P5 = plazas · P_cargador · 0,3' : 'P5 = plazas · P_cargador'
  const note = option === 3
    ? 'ITC-BT-10 §5.2 (apartado añadido por el RD 1053/2014): se toma el 10 % de las plazas construidas, mínimo reglamentario, y se redondea al alza por criterio del programa.'
    : 'ITC-BT-10 §5.2 e ITC-BT-52: la simultaneidad es 1 sin SPL y 0,3 con SPL.'

  return {
    id: 'p5',
    title: 'P5 · Recarga de vehículos eléctricos (IRVE)',
    kind: 'formula',
    formula,
    substitution: `Plazas consideradas = ${fmt(result.plazas, 0)}; P_cargador = ${formatPower(settings.evChargerPower, unit)}; Cs = ${fmt(result.irveCs, 2)}; P5 = ${fmt(result.plazas, 0)} · ${formatPower(settings.evChargerPower, unit)} · ${fmt(result.irveCs, 2)}`,
    result: formatPower(result.p5, unit),
    note,
  }
}

function loadTotalStep(result: LoadForecastResult, unit: PowerUnit): ExplanationStep {
  return {
    id: 'total',
    title: 'Potencia total prevista',
    kind: 'formula',
    formula: 'P_total = P1 + P2 + P3 + P4 + P5',
    substitution: `P_total = ${[result.p1, result.p2, result.p3, result.p4, result.p5].map(value => formatPower(value, unit)).join(' + ')}`,
    result: formatPower(result.total, unit),
    note: 'La potencia total prevista es la suma de las cinco previsiones parciales.',
  }
}

function loadReferenceStep(): ExplanationStep {
  return {
    id: 'reference',
    title: 'Referencia normativa',
    kind: 'text',
    text: 'ITC-BT-10 (previsión de cargas), ITC-BT-47 (motores) e ITC-BT-52 (infraestructura para la recarga de vehículos eléctricos).',
  }
}

export function explainLoadForecast(state: LoadForecastState, result: LoadForecastResult, settings: CalculationSettings): ExplanationDocument {
  const unit = settings.powerUnit ?? 'W'

  return {
    title: 'Previsión de cargas',
    steps: [
      housingStep(state, result, unit),
      loadP1Step(result, unit),
      loadP2Step(result, settings, unit),
      loadRowsStep('locals-rows', 'Locales considerados', state.locals ?? [], result.localPowers ?? [], unit),
      loadSumStep('p3', 'P3 · Locales y oficinas', 'P3 = Σ P_local', result.localPowers ?? [], result.p3, `Se toma el mayor valor entre previsión real, densidad por superficie y mínimo por abonado. Locales comerciales/oficinas: ${NORMATIVE_REGISTRY['loads.commercial'].values.powerPerM2W} W/m² y ${NORMATIVE_REGISTRY['loads.commercial'].values.minimumSupplyPowerW} W (ITC-BT-10 §3.3). Concentración de industrias: ${NORMATIVE_REGISTRY['loads.industry-concentration'].values.powerPerM2W} W/m² y ${NORMATIVE_REGISTRY['loads.industry-concentration'].values.minimumSupplyPowerW} W por local (ITC-BT-10 §4.2). ${NORMATIVE_REGISTRY['loads.industry-specific-default'].source}.`, unit),
      loadRowsStep('garages-rows', 'Garajes considerados', state.garages ?? [], result.garagePowers ?? [], unit),
      loadSumStep('p4', 'P4 · Garajes', 'P4 = Σ P_garaje', result.garagePowers ?? [], result.p4, `ITC-BT-10 §3.4: ${NORMATIVE_REGISTRY['loads.garage'].values.naturalPowerPerM2W} W/m² con ventilación natural o ${NORMATIVE_REGISTRY['loads.garage'].values.forcedPowerPerM2W} W/m² con ventilación forzada, con un mínimo de ${NORMATIVE_REGISTRY['loads.garage'].values.minimumSupplyPowerW} W por garaje.`, unit),
      loadP5Step(state, result, settings, unit),
      loadTotalStep(result, unit),
      loadReferenceStep(),
    ],
  }
}


const SCENARIO_NAMES: Record<LinkInstallationType, string> = {
  centralized: 'Contadores totalmente centralizados',
  partial: 'Contadores en más de un lugar',
  'single-user': 'Usuario único o dos usuarios, sin LGA',
}

/**
 * Didactic walkthrough of the meter centre, ITC-BT-16.
 *
 * Like the line explanations, it never recalculates: the numbers come from the
 * centre the user chose and from `evaluateMeterCenter`.
 */
export function explainMeterCenter(center: MeterCenter, evaluation: MeterCenterEvaluation): ExplanationDocument {
  const limits = limitsForInstallation(evaluation.installationType)
  const assemblyName = ASSEMBLY_LABELS[center.assembly] ?? center.assembly
  const cabinetName = center.assembly === 'armario' ? CABINET_LABELS[center.cabinet] : null
  const units = [
    center.hasMando ? 'Mando' : null,
    center.hasTelecom ? 'Telecomunicaciones' : null,
  ].filter(Boolean).join(' · ') || 'Ninguna adicional'

  const scenarioText = limits.lga == null
    ? `La colocación individual fija el supuesto «${SCENARIO_NAMES[evaluation.installationType]}»: no hay LGA y la DI admite un ${limits.di} % de caída (ITC-BT-15 §3).`
    : `La colocación y el número de concentraciones fijan el supuesto «${SCENARIO_NAMES[evaluation.installationType]}»: la LGA admite un ${limits.lga} % de caída (ITC-BT-14 §3) y la DI un ${limits.di} % (ITC-BT-15 §3).`

  const checkItems = [
    ...evaluation.problems,
    ...(evaluation.problems.length === 0 ? ['La combinación elegida no tiene incompatibilidades en la ITC-BT-16.'] : []),
    `Interruptor general de maniobra: ${evaluation.mainSwitch.required ? (evaluation.mainSwitch.amps == null ? 'obligatorio y fuera de la tabla tabulada (más de 150 kW)' : `obligatorio, ${evaluation.mainSwitch.amps} A para esta potencia`) : 'no obligatorio con dos usuarios o menos'}.`,
    ...evaluation.notes,
  ]

  return {
    title: 'Formas de contadores',
    steps: [
      {
        id: 'meter-inputs',
        title: 'Datos de la centralización',
        kind: 'table',
        rows: [
          { label: 'Forma de colocación', value: center.placement === 'individual' ? 'Individual' : `Concentrada en ${center.concentrations} ${center.concentrations === 1 ? 'lugar' : 'lugares'}` },
          { label: 'Conjunto de medida', value: assemblyName },
          ...(cabinetName == null ? [] : [{ label: 'Tipo de armario', value: cabinetName }]),
          { label: 'Contadores', value: `${Math.max(0, Math.round(center.meters ?? 0))} uds.` },
          { label: 'Contadores por concentración', value: `${Math.ceil(Math.max(0, Math.round(center.meters ?? 0)) / Math.max(1, center.concentrations))} uds.` },
          { label: 'Planta', value: FLOOR_LABELS[center.floor] ?? center.floor },
          { label: 'Plantas del edificio', value: `${center.buildingFloors}` },
          { label: 'Tipo de local', value: center.exterior ? 'Exterior · IP43 · IK09' : 'Interior · IP40 · IK09' },
          { label: 'Unidades funcionales', value: units },
        ],
        note: 'La centralización no cambia la potencia prevista: cambia dónde se mide y qué caída se exige a la LGA y a la derivación individual.',
      },
      {
        id: 'meter-scenario',
        title: 'Supuesto de enlace que se deriva',
        kind: 'text',
        text: scenarioText,
      },
      {
        id: 'meter-checks',
        title: 'Comprobaciones de la ITC-BT-16',
        kind: 'list',
        items: checkItems,
      },
      {
        id: 'meter-requirements',
        title: 'Requisitos del cuarto',
        kind: 'list',
        items: evaluation.requirements,
      },
    ],
  }
}

/**
 * Didactic walkthrough of the dwelling interior installation (DGMP).
 */
export function explainInterior(state: InteriorState, evaluation: InteriorEvaluation, meta: ExplainInteriorMeta = {}): ExplanationDocument {
  const powerUnit = meta.powerUnit ?? 'W'
  const iga = evaluation.igaA == null ? '—' : `${evaluation.igaA} A`
  const c4Branches = (meta.circuits ?? []).filter(circuit => circuit.baseId === 'C4')
  const differentialDevices = Array.isArray(meta.differentialDevices) ? meta.differentialDevices : []
  const sectionOverrides = (meta.circuits ?? []).flatMap(circuit => {
    const chosen = state.sectionOverride?.[circuit.id]
    if (chosen == null) return []
    const sizing = housingCircuitSizing(circuit, state.lengths?.[circuit.id] ?? 0, chosen)
    const reason = sizing.invalidReason === 'table'
      ? 'no cumple la tabla 1'
      : sizing.invalidReason === 'drop'
        ? 'no cumple la caída del 3 %'
        : 'válida'
    return [{
      label: `${circuit.id} · ${circuit.name}`,
      value: `${fmt(sizing.section as number, 1)} mm² · recomendada ${fmt(sizing.recommendedSection as number, 1)} mm² · ${reason}`,
    }]
  })

  return {
    title: 'Instalaciones interiores',
    steps: [
      {
        id: 'interior-inputs',
        title: 'Datos del cuadro de la vivienda',
        kind: 'table',
        rows: [
          { label: 'Electrificación', value: meta.grade === 'elevated' ? 'Elevada' : 'Básica' },
          { label: 'Potencia prevista', value: formatPower(state.powerW, powerUnit) },
          { label: 'IGA', value: iga },
          { label: 'Potencia contratada', value: state.contractedPowerW > 0 ? formatPower(state.contractedPowerW, powerUnit) : 'Sin definir' },
          { label: 'Circuitos instalados', value: `${fmt(state.circuits, 0)}` },
          { label: 'Sobretensiones', value: state.hasSurge ? 'Sí' : 'No' },
        ],
      },
      {
        id: 'interior-power',
        title: 'Potencia máxima admisible del IGA',
        kind: 'formula',
        formula: 'P_máx = 230 · IGA',
        substitution: `P_máx = 230 · ${evaluation.igaA ?? 0} A`,
        result: evaluation.maxPowerW == null ? '—' : formatPower(evaluation.maxPowerW, powerUnit),
        note: 'El IGA fija el límite de diseño de la vivienda; no es la potencia contratada.',
      },
      {
        id: 'interior-icp',
        title: 'Calibre del ICP a partir de la potencia contratada',
        kind: 'formula',
        formula: 'I_ICP = P_contratada / 230',
        substitution: evaluation.icpCurrentA == null ? 'Sin potencia contratada' : `I_ICP = ${formatPower(state.contractedPowerW, powerUnit)} / 230 V`,
        result: evaluation.icpCurrentA == null
          ? '—'
          : evaluation.icpRatingA == null
            ? `${fmt(evaluation.icpCurrentA, 2)} A → sin calibre: fuera de la serie normalizada`
            : `${fmt(evaluation.icpCurrentA, 2)} A → ICP ${fmt(evaluation.icpRatingA, Number.isInteger(evaluation.icpRatingA) ? 0 : 1)} A`,
        note: 'El ICP es un calibre de la serie normalizada de potencias de contratación: se toma el menor que no queda por debajo de la corriente calculada, nunca uno menor, y lo fija la distribuidora en envolvente precintable (ITC-BT-17).',
      },
      {
        id: 'interior-differential',
        title: 'Diferenciales exigidos',
        kind: 'text',
        text: `${evaluation.differentials} interruptor${evaluation.differentials === 1 ? '' : 'es'} diferencial${evaluation.differentials === 1 ? '' : 'es'} de ${evaluation.sensitivityMa} mA, con intensidad asignada igual o superior a la del IGA: uno por cada cinco circuitos instalados (ITC-BT-25 §2.1).${state.c4Mode! > 1 ? ' La subdivisión de C4 no añade diferencial: la nota (8) de la tabla 1 la exceptúa.' : ''}`,
      },
      {
        id: 'interior-surge',
        title: 'Protección contra sobretensiones',
        kind: 'text',
        text: state.hasSurge
          ? `Se declara protección contra sobretensiones ${SURGE_LABEL[state.surgeType as SurgeType] ?? 'sin tipo definido'}. La ITC-BT-25 §2.1 la exige cuando la ITC-BT-23 la determina; el tipo describe qué sobretensión atenúa —descargas atmosféricas (Tipo 1), maniobras (Tipo 2) o el punto de utilización (Tipo 3)—. El protector no cambia el IGA, el ICP ni la sección de los circuitos: se imprime en la hoja 1 del ELEC-3 junto a los demás datos de la instalación.`
          : 'No se declara protección contra sobretensiones. La ITC-BT-25 §2.1 la exige cuando la ITC-BT-23 lo determina; si el proyecto la omite, el ELEC-3 se imprime sin protector y el cálculo del cuadro no cambia.',
      },
      {
        id: 'interior-declared',
        title: 'Datos declarados de la instalación',
        kind: 'table',
        rows: [
          { label: 'Canalización', value: CONDUIT_LABEL[state.installationType as ConduitInstallationType] ?? 'Sin declarar' },
          ...(state.installationType === 'enterrado'
            ? [{ label: 'Profundidad de enterramiento', value: state.buriedDepthM == null ? 'Sin declarar' : `${fmt(state.buriedDepthM, 2)} m` }]
            : []),
          { label: 'Aislamiento de la instalación', value: state.insulationKohm == null ? 'Sin declarar' : `${fmt(state.insulationKohm, 2)} kΩ` },
          { label: 'Tipo de conductor', value: meta.conductorType == null ? 'Sin declarar' : interiorConductorCableType(meta.conductorType) },
          { label: 'Diferenciales instalados', value: `${differentialDevices.length} · mínimo ${evaluation.differentials}` },
        ],
        note: 'Estos datos no cambian el cálculo: el IGA sale del escalón de potencia (tabla A de la ITC-BT-25), el ICP de la potencia contratada (ITC-BT-17) y la sección de cada circuito de la tabla 1 más la caída del 3 %. Se declaran porque la hoja 1 del ELEC-3 los imprime tal cual, y el tipo de conductor de los circuitos interiores se elige de la tabla de la ITC-BT-26.',
      },
      ...(c4Branches.length > 0 ? [{
        id: 'interior-c4',
        title: `C4 subdividido en ${c4Branches.length} circuitos`,
        kind: 'table',
        rows: c4Branches.map(circuit => ({
          label: circuit.id,
          value: `${circuit.name} · ${circuit.breakerA} A · ${fmt(circuit.section as number, 1)} mm²`,
        })),
        note: 'ITC-BT-25 tabla 1, nota (8): cada aparato puede tener su circuito independiente con interruptor automático de 16 A. La subdivisión no añade diferencial ni cambia el grado de electrificación; los puntos de C4 se reparten entre las ramas, no se duplican.',
      }] as ExplanationStep[] : []),
      ...(differentialDevices.length > 0 ? [{
        id: 'interior-differential-devices',
        title: 'Diferenciales declarados',
        kind: 'table',
        rows: differentialDevices.map(device => ({
          label: `${device.id} · ${device.type ?? 'sin tipo'}${device.selective ? ' · selectivo' : ''}`,
          value: `${device.sensitivityMa} mA${device.rdcDd ? ' · RDC-DD' : ''} · ${device.circuits.join(', ') || 'sin circuitos'}`,
        })),
        note: 'El mínimo es uno por cada cinco circuitos instalados; C4 no suma. La letra AC/A/F/B describe la forma de onda que detecta, no la sensibilidad: los circuitos de la vivienda van a 30 mA. Los 300 mA sólo se admiten aguas arriba, tipo S y sin circuitos propios; C13 exige tipo B o tipo A con RDC-DD (IEC 62955).',
      }] as ExplanationStep[] : []),
      {
        id: 'interior-section-criteria',
        title: 'Sección de cada circuito',
        kind: 'text',
        text: 'La sección recomendada es la mayor entre la mínima de la tabla 1 y la que exige una caída de tensión no superior al 3 %. Si el proyecto elige otra sección, una mayor se propaga al ELEC-3 y al informe; una menor se marca en rojo, explica si falla la tabla o la caída, y no se imprime en el ELEC-3.',
      },
      ...(sectionOverrides.length > 0 ? [{
        id: 'interior-sections',
        title: 'Secciones elegidas por el proyecto',
        kind: 'table',
        rows: sectionOverrides,
        note: 'La opción «Calculada» del selector es siempre la recomendada. Una sección menor que la recomendada no se imprime en el ELEC-3: la memoria usa la recomendada para no emitir un cable subdimensionado.',
      }] as ExplanationStep[] : []),
      {
        id: 'interior-checks',
        title: 'Comprobaciones',
        kind: 'list',
        items: evaluation.problems.length > 0 ? evaluation.problems : ['La potencia prevista y la contratada no superan la máxima admisible del IGA.'],
      },
      {
        id: 'interior-requirements',
        title: 'Requisitos del DGMP',
        kind: 'list',
        items: evaluation.requirements,
      },
    ],
  }
}

/**
 * Didactic walkthrough of the dwelling rooms and their minimum points.
 */
export function explainHousingPoints(
  rooms: HousingPointRoom[],
  points: HousingPointsTotals,
  flags: HousingPointFlags = {},
  { installed = null, area = null }: HousingPointsOptions = {},
): ExplanationDocument {
  const labels = roomLabels(rooms)
  const roomRows = rooms.map((room, index) => ({
    label: labels[index],
    value: `${fmt(room.area, 1)} m² · ${fmt(room.length, 1)} m`,
  }))
  // Lo que el proyecto instala manda sobre el mínimo de la tabla 2: es el
  // número que decide cuántos circuitos hacen falta y el que previsa la carga.
  const declared = installed?.totals ?? null
  const declaredCircuits = installed?.requiredCircuits ?? null
  const overridden = installed?.overridden ?? []
  const overriddenSet = new Set(overridden)
  const totals = POINT_CIRCUITS
    .filter(circuit => (declared?.[circuit] ?? points.totals[circuit]) > 0)
    .map(circuit => {
      const value = declared?.[circuit] ?? points.totals[circuit]
      const circuits = MAX_POINTS[circuit] == null ? null : (declaredCircuits?.[circuit] ?? points.requiredCircuits[circuit])
      const changed = overriddenSet.has(circuit)
      return {
        label: `${circuit} · ${POINT_CIRCUIT_LABELS[circuit]}`,
        value: `${value} puntos${circuits == null ? ' (sin tope de puntos)' : ` · ${circuits} circuito(s)`}${changed ? ` · declarado; el mínimo de la tabla 2 era ${points.totals[circuit]}` : ''}`,
      }
    })
  const systems = [flags.hasHeating ? 'calefacción eléctrica' : null, flags.hasCooling ? 'aire acondicionado' : null, flags.hasDryer ? 'secadora' : null].filter(Boolean)

  return {
    title: 'Puntos de utilización',
    steps: [
      { id: 'rooms', title: 'Estancias consideradas', kind: 'table', rows: roomRows.length > 0 ? roomRows : [{ label: 'Sin estancias', value: 'Cargá salón, cocina, baños y dormitorios' }] },
      {
        id: 'points-formula',
        title: 'Puntos mínimos',
        kind: 'formula',
        formula: 'Puntos = Σ mínimos de la tabla 2 por estancia',
        substitution: `${rooms.length} estancia(s)${systems.length > 0 ? ` · ${systems.join(' · ')}` : ''}`,
        result: `${points.totalPoints} puntos`,
        note: 'La tabla 2 de la ITC-BT-25 fija los mínimos por estancia según superficie o longitud; C8, C9 y C10 solo se cuentan si la vivienda los prevé.',
      },
      { id: 'points-totals', title: 'Totales por circuito', kind: 'table', rows: totals.length > 0 ? totals : [{ label: 'Sin puntos', value: '—' }] },
      ...(overridden.length > 0 ? [{
        id: 'points-installed',
        title: 'Puntos declarados por el proyecto',
        kind: 'table',
        rows: overridden.map(circuit => ({
          label: `${circuit} · ${POINT_CIRCUIT_LABELS[circuit]}`,
          value: `${declared?.[circuit] ?? 0} puntos · mínimo de la tabla 2: ${points.totals[circuit]}`,
        })),
        note: 'La tabla 2 fija el mínimo por estancia; el proyecto declara cuántos puntos instala de verdad. El número declarado decide cuántos circuitos necesita cada C1–C5 (tabla 1, máximo de puntos por circuito) y es el que previsa la carga. Un número menor que el mínimo no es un error del cálculo: es una decisión de proyecto que la tabla de arriba permite.',
      }] as ExplanationStep[] : []),
      ...(area != null && area.dwellingArea > 0 && area.roomsArea > area.dwellingArea + 0.001 ? [{
        id: 'points-surface',
        title: 'Superficie de las estancias',
        kind: 'text',
        text: `La suma de estancias (${fmt(area.roomsArea, 1)} m²) supera la superficie declarada de la vivienda (${fmt(area.dwellingArea, 1)} m²) en ${fmt(area.roomsArea - area.dwellingArea, 1)} m². La tabla 2 cuenta puntos por estancia: si una estancia no existe o está mal medida, sus puntos inflan el mínimo y el número de circuitos. La ITC-BT-25 §2.3.2 usa además la superficie para exigir electrificación elevada por encima de 160 m², así que el dato conviene corregirlo antes de firmar.`,
      }] as ExplanationStep[] : []),
      {
        id: 'points-rules',
        title: 'Criterios aplicados',
        kind: 'list',
        items: [
          'Salón y dormitorios: un punto de luz, dos si la superficie supera 10 m²; tomas de uso general, tres como mínimo más una por cada 6 m².',
          'Cocina: dos tomas de uso general, una de cocina y horno, tres de lavadora/lavavajillas/termo y tres de baño/cuarto de cocina.',
          'Baño: un punto de luz y una toma de baño. Pasillo: un punto de luz cada 5 m y dos tomas si supera 5 m.',
          `C8 y C9 no tienen máximo de puntos en la tabla 1; su potencia máxima es ${fmt(HOUSING_CIRCUIT_POWER_LIMITS.C8, 0)} W y ${fmt(HOUSING_CIRCUIT_POWER_LIMITS.C9, 0)} W por circuito, respectivamente (ITC-BT-25 §3, tabla 1, nota 2).`,
        ],
      },
    ],
  }
}

/**
 * Didactic walkthrough of a non-dwelling interior board.
 */
export function explainInteriorCircuits(
  supply: InteriorBoardSupply,
  board: InteriorBoardSummary,
  circuits: InteriorBoardCircuit[],
  size: (circuit: InteriorBoardCircuit) => CircuitSizingResult,
  { powerUnit = 'W' }: { powerUnit?: PowerUnit } = {},
): ExplanationDocument {
  const factor = supply.system === 'three-phase' ? '√3' : '1'
  return {
    title: 'Cuadro interior del suministro',
    steps: [
      {
        id: 'board-inputs',
        title: 'Datos del suministro',
        kind: 'table',
        rows: [
          { label: 'Suministro', value: supply.label },
          { label: 'Sistema', value: supply.system === 'three-phase' ? 'Trifásico' : 'Monofásico' },
          { label: 'Potencia prevista', value: formatPower(supply.powerW, powerUnit) },
          { label: 'Interruptor general del suministro', value: board.supplySwitchA == null ? '—' : `${board.supplySwitchA} A` },
          { label: 'Potencia máxima con ese IGA', value: board.supplyMaxPowerW == null ? '—' : formatPower(board.supplyMaxPowerW, powerUnit) },
        ],
      },
      {
        id: 'board-current',
        title: 'Intensidad de cálculo del cuadro',
        kind: 'formula',
        formula: 'Ib = ΣP / (k · U)',
        substitution: `Ib = ${formatPower(board.totalPowerW, powerUnit)} / (${factor} · ${supply.system === 'three-phase' ? 400 : 230} V)`,
        result: `${fmt(board.ib, 2)} A`,
        note: 'El interruptor general del cuadro se elige por la intensidad del conjunto de circuitos, no por el escalón de una vivienda.',
      },
      {
        id: 'board-switch',
        title: 'Interruptor general y diferencial',
        kind: 'text',
        text: `Interruptor general propuesto: ${board.switchA == null ? 'fuera de la serie' : `${board.switchA} A`}. Protección contra contactos indirectos: ${board.sensitivityMa} mA (ITC-BT-24).`,
      },
      {
        id: 'board-circuits',
        title: 'Circuitos del cuadro',
        kind: 'table',
        rows: circuits.length === 0
          ? [{ label: 'Sin circuitos', value: 'Agregá las cargas del local o de los servicios generales' }]
          : circuits.map(circuit => {
            const result = size(circuit)
            const section = sectionOf(result)
            return {
              label: `${circuit.description || 'Circuito'} · ${circuit.use}`,
              value: `${formatPower(circuit.powerW, powerUnit)} · ${fmt(circuit.lengthM, 1)} m · ${section == null ? '—' : `${section} mm²`} · ${result.protection == null ? '—' : `${result.protection} A`} · ${result.dropPercent == null ? '—' : `${fmt(result.dropPercent, 2)} %`}`,
            }
          }),
      },
      ...(circuits.length === 0 ? [] : [{
        id: 'board-circuits-trace',
        title: 'Trazabilidad de cada circuito',
        kind: 'table',
        rows: circuits.flatMap(circuit => {
          const result = size(circuit)
          const label = circuit.description || 'Circuito'
          const section = sectionOf(result)
          return [
            {
              label: `${label} · corrientes`,
              value: `Ib ${result.ratedCurrent == null ? '—' : `${fmt(result.ratedCurrent, 2)} A`} · Iz ${result.correctedCurrent == null ? '—' : `${fmt(result.correctedCurrent, 1)} A`} · In ${result.protection == null ? '—' : `${fmt(result.protection, 0)} A`}`,
            },
            {
              label: `${label} · sección`,
              value: `caída pide ${result.sectionByDrop == null ? '—' : `${fmt(result.sectionByDrop, 2)} mm²`} · mínimo ${result.minimumSection == null ? '—' : `${fmt(result.minimumSection, 0)} mm²`} · adoptada ${section == null ? 'sin sección admisible' : `${fmt(section, 1)} mm²`} · e ${result.dropPercent == null ? '—' : `${fmt(result.dropPercent, 2)} %`}`,
            },
          ]
        }),
        note: 'Cada circuito se dimensiona con el mismo motor que la LGA y la DI: sección por caída, sección mínima de la ITC-BT-19 y la intensidad admisible de la tabla corregida por agrupamiento. Adoptar la sección es cumplir las tres a la vez.',
      }] as ExplanationStep[]),
      ...(circuits.length === 0 ? [] : [{
        id: 'board-governing',
        title: 'Qué decide la sección',
        kind: 'table',
        rows: circuits.map(circuit => {
          const result = size(circuit)
          const section = sectionOf(result)
          const drop = result.sectionByDrop ?? 0
          const minimum = result.minimumSection ?? 0
          const floor = Math.max(drop, minimum)
          const governing = section == null
            ? 'ninguna sección comercial cumple la caída y la corriente a la vez'
            : section > floor
              ? 'la intensidad admisible: la sección que piden la caída y el mínimo no alcanza para Iz'
              : drop >= minimum
                ? 'la caída de tensión'
                : 'el mínimo de la ITC-BT-19'
          return { label: circuit.description || 'Circuito', value: governing }
        }),
        note: 'El criterio se deduce comparando la sección adoptada con la que piden la caída y el mínimo: si la adoptada es mayor que las dos, la que manda es la intensidad admisible. Es una lectura del resultado, no un segundo cálculo.',
      }] as ExplanationStep[]),
      ...(board.problems?.length ? [{
        id: 'board-problems',
        title: 'Avisos del cuadro',
        kind: 'list',
        items: board.problems,
      }] as ExplanationStep[] : []),
      {
        id: 'board-rules',
        title: 'Criterios aplicados',
        kind: 'list',
        items: [
          `Caída máxima del ${NORMATIVE_REGISTRY['voltage-drop.interior'].values.lighting} % en alumbrado y ${NORMATIVE_REGISTRY['voltage-drop.interior'].values.other} % en los demás usos desde el origen de la instalación interior (ITC-BT-19 §2.2.2).`,
          'Cada circuito verifica Ib ≤ In ≤ Iz (ITC-BT-22).',
          'La protección contra contactos indirectos se resuelve con diferencial de 30 mA (ITC-BT-24).',
        ],
      },
    ],
  }
}
