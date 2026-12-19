/**
 * Minimum section of the polar conductors, as the two instructions prescribe.
 *
 * ITC-BT-14 §3 (LGA): "La sección mínima será de 10 mm2 en cobre o 16 mm2 en
 * aluminio." ITC-BT-15 §3 (DI): "La sección mínima será de 6 mm2 para los
 * cables polares, neutro y protección". Neither depends on the system, so the
 * floor follows the line role and the conductor material.
 */
import type { LineRole, LineSystem } from './line-state.ts'
import { issue } from './project-warnings.ts'
import type { ProjectIssue } from './project-warnings.ts'

const MINIMUM_SECTION: Record<LineInput['role'], { copper: number; aluminium: number }> = {
  lga: { copper: 10, aluminium: 16 },
  di: { copper: 6, aluminium: 6 },
  // Interior circuits have no instruction-wide minimum; 1,5 mm² is the smallest
  // commercial section, and ITC-BT-19 lets the design start there.
  interior: { copper: 1.5, aluminium: 1.5 },
}

function minimumSectionFor(input: LineInput): number {
  const byMaterial = MINIMUM_SECTION[input.role]
  if (!byMaterial) throw new RangeError(`Unknown line role: ${input.role}`)
  return byMaterial[input.material === 'aluminium' ? 'aluminium' : 'copper']
}

/**
 * Section sizing for the LGA (ITC-BT-14) and the individual derivations
 * (ITC-BT-15).
 *
 * Two criteria must hold at the same time: the voltage drop at the end of the
 * line and the admissible current of the conductor, reduced by the grouping
 * factor. The final section is the smallest standard section that satisfies
 * both and the role's minimum, so the result never hides an unmet criterion
 * behind the next size up.
 *
 * Voltage drop is expressed as a section, which removes cos phi from the
 * formula: with I = P / (sqrt(3) * U * cos phi), the drop
 * dU = sqrt(3) * I * L * cos phi / (gamma * S) simplifies to
 * S = P * L / (gamma * U * dU) for three-phase and to
 * S = 2 * P * L / (gamma * U * dU) for single-phase.
 */

import {
  SECTIONS,
  admissibleCurrent,
  buriedAdmissibleCurrent,
  buriedSpacingFactor,
  groupingReduction,
  tubesContactAirFactor,
  tubesContactBuriedFactor,
} from './cable-tables.ts'
import { guideAdmissibleCurrent } from './guide-tables.ts'
import { LGA_TUBE_DIAMETER } from './normative-tables.ts'
import { validateLineInput } from './line-input-validation.ts'
import { maxAdmissiblePowerW } from './housing-supply.ts'
import { lgaNeutralSection, protectiveSection } from './conductor-sections.ts'

/** Rated currents of the usual circuit breakers, in amperes. */
export const PROTECTION_SERIES = [
  6, 10, 16, 20, 25, 32, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400, 500, 630, 800, 1000, 1250,
]

/**
 * Admissible current of a section for the installation being sized.
 *
 * ITC-BT-14 and ITC-BT-15 publish their own tables for the cable families the
 * LGA and the DI may use, so those are consulted first. When the guide does not
 * tabulate the combination (a method other than B, a single-phase LGA, a
 * section outside the published range) the ITC-BT-19 tables apply: buried
 * lines from table D, everything else from table A.
 */
function baseCurrent(section: number, input: LineInput): number | null {
  const fromGuide = guideAdmissibleCurrent({
    role: input.role as 'lga' | 'di',
    system: input.system,
    insulation: input.variant.insulation,
    installation: input.installation,
    method: input.variant.method,
    material: input.material,
    section,
  })
  if (fromGuide != null) return fromGuide

  if (input.installation === 'buried') {
    return buriedAdmissibleCurrent(section, {
      loadedConductors: input.variant.loadedConductors,
      material: input.material ?? 'copper',
    })
  }
  // Table A of ITC-BT-19 is a copper table. Aluminium is never sized with it:
  // when neither the instruction of the line nor the buried tables publish the
  // combination, the section stays unresolved and the line says so.
  if (input.material === 'aluminium') return null
  return admissibleCurrent(section, input.variant)
}

/**
 * Reduction applied to the table value. The grouping family follows the
 * installation: circuits in air use Table E (times Table F for several layers),
 * tubes in contact use Table G or I, and buried cables use Table H.
 */
export function reductionFor(input: LineReductionInput): number {
  const grouping: LineGroupingSelection = input.grouping ?? {}
  if (grouping.kind === 'tubes-air') return tubesContactAirFactor(grouping.tubes ?? 1, grouping.layers ?? 1)
  if (grouping.kind === 'tubes-buried') return tubesContactBuriedFactor(grouping.tubes ?? 2, grouping.layers ?? 1)
  if (grouping.kind === 'buried-cables') return buriedSpacingFactor(grouping.cables ?? 1, grouping.spacing ?? 0)
  return groupingReduction({
    layout: (grouping.layout ?? input.layout ?? 'embedded') as LineGroupingLayout,
    circuits: grouping.circuits ?? input.circuits ?? 1,
    layers: grouping.layers ?? input.layers ?? 1,
  })
}

type SystemFactors = {
  voltageFactor: number
  currentFactor: number
  dropFactor: number
  currentDropFactor: number
}

const SYSTEMS: Record<string, SystemFactors | undefined> = {
  'three-phase': { voltageFactor: 1, currentFactor: Math.sqrt(3), dropFactor: 1, currentDropFactor: Math.sqrt(3) },
  'single-phase': { voltageFactor: 2, currentFactor: 1, dropFactor: 2, currentDropFactor: 2 },
}

/**
 * Outer tube diameter the instruction ties to the phase section. Only the LGA
 * publishes one in the guides transcribed here, so the DI returns null instead
 * of guessing a value.
 */
function minimumTubeFor(role: LineInput['role'], section: number | null): number | null {
  if (role !== 'lga' || section == null) return null
  return LGA_TUBE_DIAMETER.get(section) ?? null
}

/**
 * Conductor designation the instruction publishes for the line.
 *
 * ITC-BT-14 §3 admits only RZ1-K (AS) or DZ1-K (AS) in the LGA. The DI in air is
 * the 450/750 V ES07Z1-K of Guía-BT-15 tabla C; underground it is the
 * multiconductor RZ1-K of tabla E, which is the one the instruction asks for.
 */
function cableTypeFor(role: LineInput['role'], installation: 'air' | 'buried'): string {
  if (role === 'lga') return 'RZ1-K 0,6/1 kV'
  return installation === 'buried' ? 'RZ1-K 0,6/1 kV' : 'ES07Z1-K 450/750 V'
}

export type LineGroupingLayout = NonNullable<NonNullable<Parameters<typeof groupingReduction>[0]>['layout']>

export type LineGroupingSelection =
  | { kind: 'tubes-air'; tubes?: number; layers?: number }
  | { kind: 'tubes-buried'; tubes?: number; layers?: number }
  | { kind: 'buried-cables'; cables?: number; spacing?: number }
  | { kind?: undefined; layout?: LineGroupingLayout | 'tubes-air'; circuits?: number; layers?: number }

export type LineInput = {
  /** which instruction governs the minimum section */
  role: LineRole | 'interior'
  system: LineSystem
  /** active power at the origin of the line */
  powerW: number
  /** line-to-line voltage (three-phase) or line-to-neutral (single-phase) */
  voltageV: number
  cosPhi: number
  lengthM: number
  maxDropPercent: number
  /** conductivity, m/(ohm*mm2) */
  gamma: number
  variant: { method: string; loadedConductors: 2 | 3; insulation: 'PVC' | 'XLPE' }
  /** defaults to air */
  installation?: 'air' | 'buried'
  /** only used for buried installations */
  material?: 'copper' | 'aluminium'
  /** circuits sharing the same conduit, default 1 */
  circuits?: number
  /** vertical layers, default 1 */
  layers?: number
  /** Table E disposition, default embedded */
  layout?: LineGroupingLayout | 'tubes-air'
  /** explicit grouping selection (tubes or buried spacing) */
  grouping?: LineGroupingSelection
  /** rated current of the chosen breaker, when already known */
  protectionA?: number | null
  /** outer tube diameter the user adopted, when known */
  tubeDiameter?: number | null
  /** IGA of the housing power step, for a dwelling derivation */
  housingIgaA?: number | null
  /**
   * phase section fixed by the user. When it is present the engine keeps every
   * criterion visible over that section instead of replacing it with the
   * smallest compliant one, so a larger cable can be adopted and a smaller one
   * is reported as non-compliant rather than silently ignored.
   */
  sectionOverride?: number | null
  elementId?: string
}

export type LineReductionInput = Pick<LineInput, 'grouping' | 'layout' | 'circuits' | 'layers'>

export interface LineSizingCandidate {
  section: number
  tableCurrent: number
  correctedCurrent: number
  dropPercent: number
  dropPercentIn: number | null
  meetsMinimum: boolean
  meetsDrop: boolean
  meetsDropIn: boolean
  meetsCurrent: boolean
}

export interface LineSizingCompliance {
  minimum: boolean
  current: boolean
  drop: boolean
}

export type OverrideInvalidReason = 'minimum' | 'current' | 'drop' | 'protection' | null

export interface LineSizingDocumentable {
  effectiveSection: number | null
  finalSection: number | null
  protection: number | null
  ratedCurrent: number
  cableType: string
  momentKwM: number
  minimumTube: number | null
  neutralSection: number | null
  protectiveSection: number | null
  tableCurrent: number | null
  correctedCurrent: number | null
  dropPercent: number | null
  dropPercentIn: number | null
}

export interface LineSizingResult {
  sectionByDrop: number
  /** Tensión con la que se dimensionó: la del sistema, nunca una inventada. */
  voltageV: number
  ratedCurrent: number
  groupingFactor: number
  circuits: number
  minimumSection: number
  minimumTube: number | null
  cableType: string
  neutralSection: number | null
  protectiveSection: number | null
  momentKwM: number
  gamma: number
  housingIga: number | null
  maxAdmissiblePowerW: number | null
  candidates: LineSizingCandidate[]
  protection: number | null
  suggestedProtection: { rating: number; admissible: number } | null
  autoSection: number | null
  sectionOverride: number | null
  overrideCompliance: LineSizingCompliance | null
  overrideInvalidReason: OverrideInvalidReason
  effectiveSection: number | null
  finalSection: number | null
  documentable: LineSizingDocumentable
  maxDropPercent: number
  tableCurrent: number | null
  correctedCurrent: number | null
  dropPercent: number | null
  dropPercentIn: number | null
  dropVoltLimit: number
  ok: boolean
  problems: string[]
  issues: ProjectIssue[]
}

export function sizeLine(input: LineInput): LineSizingResult {
  const system = SYSTEMS[input.system]
  if (!system) throw new RangeError(`Unknown system: ${input.system}`)

  const cosPhi = Math.max(input.cosPhi, 0.01)
  const voltage = Math.max(input.voltageV, 1)
  const length = Math.max(input.lengthM, 0)
  const maxDrop = Math.max(input.maxDropPercent, 0.01)
  const gamma = Math.max(input.gamma, 0.01)
  const circuits = input.circuits ?? 1
  // Las entradas se revisan antes de tocar una tabla: si algo es imposible, la
  // línea no entrega sección y dice qué campo lo impide.
  const validation = validateLineInput(input)

  const dropVoltLimit = voltage * (maxDrop / 100)
  const sectionByDrop = (system.voltageFactor * Math.max(input.powerW, 0) * length)
    / (gamma * voltage * dropVoltLimit)
  const ratedCurrent = Math.max(input.powerW, 0) / (system.currentFactor * voltage * cosPhi)
  const reduction = reductionFor({ ...input, circuits })
  /**
   * The drop criterion follows the device when the user pinned one: the training
   * material states the calculation with In (`M = 230 · In · L`), and a suggested
   * device only informs. Keeping the split means no existing automatic result
   * moves.
   */
  const fixedProtection = input.protectionA != null && input.protectionA > 0 ? input.protectionA : null

  const candidates: LineSizingCandidate[] = []
  const minimumSection = minimumSectionFor(input)
  // Una entrada imposible no produce candidatos: sin sección no hay número
  // plausible que el técnico pueda copiar.
  for (const section of validation.blocks ? [] : SECTIONS) {
    const tableCurrent = baseCurrent(section, input)
    if (tableCurrent == null) continue
    const correctedCurrent = tableCurrent * reduction
    const dropPercent = dropPercentAt(section, input, system)
    const candidateDropPercentIn = fixedProtection == null ? null : dropPercentForCurrent(section, fixedProtection, input, system)
    candidates.push({
      section,
      tableCurrent,
      correctedCurrent,
      dropPercent,
      dropPercentIn: candidateDropPercentIn,
      meetsMinimum: section >= minimumSection,
      meetsDrop: section >= sectionByDrop,
      meetsDropIn: fixedProtection == null || (candidateDropPercentIn != null && candidateDropPercentIn <= maxDrop),
      meetsCurrent: correctedCurrent >= ratedCurrent,
    })
  }

  const feasible = candidates.filter(candidate =>
    candidate.meetsMinimum && candidate.meetsDrop && candidate.meetsDropIn && candidate.meetsCurrent)
  /**
   * ITC-BT-24 exige Ib <= In <= Iz. Con protección fijada, In entra en la
   * comparación: la primera sección que cubre solo Ib deja un aviso de Iz
   * superada aunque la siguiente admita el calibre. Sin protección fijada,
   * la serie normalizada debe contener un rating entre Ib e Iz; si no lo
   * contiene, esa sección no puede certificarse. Si ninguna lo logra, se
   * conserva la primera factible para no perder el cálculo ni su aviso.
   */
  const protectionRatingFor = (candidate: LineSizingCandidate): number | null => fixedProtection != null
    ? (fixedProtection <= candidate.correctedCurrent ? fixedProtection : null)
    : chooseProtection(ratedCurrent, candidate.correctedCurrent)?.rating ?? null

  const automatic: LineSizingCandidate | null = feasible.find(candidate => protectionRatingFor(candidate) != null) ?? feasible[0] ?? null
  const overrideSection = input.sectionOverride != null && input.sectionOverride > 0
    ? input.sectionOverride
    : null
  const overrideCandidate: LineSizingCandidate | null = overrideSection == null
    ? null
    : candidates.find(candidate => candidate.section === overrideSection) ?? null
  /**
   * Criterios que la sección fijada a mano cumple. La interfaz necesita nombrar
   * el que falla —mínimo de la instrucción, corriente admisible o caída— en vez
   * de solo pintar la fila en rojo. Un override que cumple los tres se propaga;
   * uno que falla se queda en pantalla pero no se imprime.
   */
  const overrideCompliance: LineSizingCompliance | null = overrideCandidate == null ? null : {
    minimum: overrideCandidate.meetsMinimum,
    current: overrideCandidate.meetsCurrent,
    drop: overrideCandidate.meetsDrop && overrideCandidate.meetsDropIn,
  }
  const overrideMeetsProtection = overrideCandidate == null
    || fixedProtection == null
    || overrideCandidate.correctedCurrent >= fixedProtection
  const overrideInvalidReason: OverrideInvalidReason = overrideCompliance == null
    ? null
    : !overrideCompliance.minimum ? 'minimum'
      : !overrideCompliance.current ? 'current'
        : !overrideCompliance.drop ? 'drop'
          : !overrideMeetsProtection ? 'protection'
            : null
  const chosen = overrideCandidate ?? automatic
  /**
   * Sección que el informe, el ELEC-3 y el esquema pueden imprimir: la fijada
   * solo si cumple; si no, la automática. Nunca certifica un cable por debajo
   * de la recomendación.
   */
  const effectiveSection: number | null = chosen == null
    ? null
    : overrideInvalidReason == null
      ? chosen.section
      : (automatic?.section ?? null)
  const suggestedProtection = chooseProtection(ratedCurrent, chosen?.correctedCurrent ?? null)
  const protection = input.protectionA ?? suggestedProtection?.rating ?? null
  const dropPercentIn: number | null = chosen == null || protection == null
    ? null
    : dropPercentForCurrent(chosen.section, protection, input, system)
  const momentKwM = (Math.max(input.powerW, 0) / 1000) * length
  const minimumTube = minimumTubeFor(input.role, effectiveSection)
  const tubeDiameter = input.tubeDiameter != null && input.tubeDiameter > 0 ? input.tubeDiameter : null
  const cableType = cableTypeFor(input.role, input.installation ?? 'air')
  // Neutral and protective conductor as the instructions derive them, so an
  // export describes the line without the reader repeating the table rules.
  // Siguen a la sección que se imprime, no a un override que no cumple.
  const phaseSection = effectiveSection
  const neutralSection = phaseSection == null
    ? null
    : (input.role === 'lga' ? lgaNeutralSection(phaseSection) : phaseSection)
  const sectionProtective = phaseSection == null ? null : protectiveSection(phaseSection)
  /**
   * Resultado que se puede documentar: sección, protección y caída del MISMO
   * cable. Lo que se muestra para explicar un override que falla conserva los
   * valores de la sección fijada; el documento no puede mezclar esa caída con
   * la sección automática que la reemplaza. Sin combinación válida, la sección
   * queda pendiente en vez de imprimir la fijada.
   */
  const documentCandidate = overrideInvalidReason == null ? chosen : automatic
  const documentProtection = fixedProtection != null
    ? fixedProtection
    : documentCandidate == null ? null : chooseProtection(ratedCurrent, documentCandidate.correctedCurrent)?.rating ?? null
  const documentable: LineSizingDocumentable = {
    effectiveSection,
    finalSection: effectiveSection,
    protection: documentProtection,
    ratedCurrent,
    cableType,
    momentKwM,
    minimumTube,
    neutralSection,
    protectiveSection: sectionProtective,
    tableCurrent: documentCandidate?.tableCurrent ?? null,
    correctedCurrent: documentCandidate?.correctedCurrent ?? null,
    dropPercent: documentCandidate?.dropPercent ?? null,
    dropPercentIn: effectiveSection == null || documentProtection == null
      ? null
      : dropPercentForCurrent(effectiveSection, documentProtection, input, system),
  }
  const housingIga = input.housingIgaA ?? null
  const maxAdmissiblePower = maxAdmissiblePowerW(housingIga)

  const problems: string[] = []
  const issues: ProjectIssue[] = []
  const warn = (code: string, message: string): void => {
    problems.push(message)
    issues.push(issue({
      code,
      message,
      source: input.role === 'lga' ? 'ITC-BT-14' : 'ITC-BT-15',
      targetTab: input.role === 'lga' ? 'lga' : 'di',
      elementId: input.elementId,
    }))
  }

  for (const item of validation.issues) {
    warn(item.code, item.message)
  }
  if (overrideSection != null && overrideCandidate == null) {
    warn('SECTION-NO-TABLE', `La sección fijada (${format(overrideSection)} mm²) no tiene intensidad admisible publicada para esta instalación.`)
  }
  if (overrideCandidate != null && !overrideCandidate.meetsMinimum) {
    warn('SECTION-BELOW-MINIMUM', `La sección fijada (${format(overrideCandidate.section)} mm²) está por debajo del mínimo de ${format(minimumSection)} mm² de la instrucción.`)
  }
  if (overrideCandidate != null && !overrideCandidate.meetsCurrent) {
    warn('SECTION-UNDER-CURRENT', `La sección fijada (${format(overrideCandidate.section)} mm²) no admite la intensidad de línea: Iz ${format(overrideCandidate.correctedCurrent)} A es inferior a Ib ${format(ratedCurrent)} A.`)
  }
  if (!chosen && !validation.blocks) {
    if (candidates.length === 0) {
      // Ninguna sección tiene intensidad admisible publicada para esta
      // combinación: el caso no está cubierto y no se entrega sección.
      const materialLabel = input.material === 'aluminium' ? 'aluminio' : 'cobre'
      warn('METHOD-NOT-COVERED', `No hay intensidad admisible tabulada para ${materialLabel} en este método de instalación: la ITC-BT-19 no publica columna de ${materialLabel} para este montaje y la instrucción de la línea no lo tabula. La sección queda pendiente.`)
    } else {
      const byCurrent = candidates.filter(candidate => candidate.correctedCurrent >= ratedCurrent)
      const byDrop = candidates.filter(candidate => candidate.meetsDrop && candidate.meetsDropIn)
      if (byCurrent.length === 0) {
        warn('NO-SECTION-CURRENT', `Ninguna sección de la tabla alcanza los ${format(ratedCurrent)} A con este método de instalación.`)
      }
      if (byDrop.length === 0 && fixedProtection != null) {
        warn('NO-SECTION-DROP-IN', `Ninguna sección normalizada cumple la caída del ${format(maxDrop)} % con In de ${format(fixedProtection)} A.`)
      } else if (byDrop.length === 0) {
        warn('NO-SECTION-DROP', `Ninguna sección normalizada alcanza los ${format(sectionByDrop)} mm² que exige la caída de tensión.`)
      }
      if (problems.length === 0) {
        warn('NO-SECTION-COMBINED', 'Ninguna sección cumple a la vez la caída de tensión y la intensidad admisible.')
      }
    }
  }
  if (chosen && protection != null) {
    if (protection < ratedCurrent) {
      warn('PROTECTION-BELOW-IB', `La protección (${format(protection)} A) queda por debajo de la intensidad de línea (${format(ratedCurrent)} A).`)
    }
    if (protection > chosen.correctedCurrent) {
      warn('PROTECTION-ABOVE-IZ', `La protección (${format(protection)} A) supera la intensidad admisible corregida (${format(chosen.correctedCurrent)} A).`)
    }
  }
  if (chosen && protection == null && chosen.correctedCurrent >= ratedCurrent) {
    warn('PROTECTION-UNRESOLVED', `No hay calibre normalizado de protección entre la intensidad de línea (${format(ratedCurrent)} A) y la intensidad admisible corregida (${format(chosen.correctedCurrent)} A).`)
  }
  if (chosen && chosen.dropPercent > maxDrop) {
    warn('DROP-ABOVE-LIMIT', `La caída de tensión (${format(chosen.dropPercent)} %) supera el límite del ${format(maxDrop)} %.`)
  }
  if (chosen && fixedProtection != null && dropPercentIn != null && dropPercentIn > maxDrop) {
    warn('DROP-ABOVE-LIMIT-IN', `La caída de tensión con In (${format(dropPercentIn)} %) supera el límite del ${format(maxDrop)} %.`)
  }
  if (chosen && minimumTube != null && tubeDiameter != null && tubeDiameter < minimumTube) {
    warn('TUBE-BELOW-MINIMUM', `El tubo de ${format(tubeDiameter)} mm es menor que los ${format(minimumTube)} mm que la tabla 1 de la ITC-BT-14 pide para ${format(chosen.section)} mm².`)
  }
  if (maxAdmissiblePower != null && input.powerW > maxAdmissiblePower) {
    warn('POWER-ABOVE-IGA', `La potencia prevista (${format(input.powerW)} W) supera la potencia máxima admisible del IGA de ${format(housingIga!)} A (${format(maxAdmissiblePower)} W).`)
  }

  return {
    sectionByDrop,
    /** Tensión con la que se dimensionó: la del sistema, nunca una inventada. */
    voltageV: voltage,
    ratedCurrent,
    groupingFactor: reduction,
    circuits,
    minimumSection,
    minimumTube,
    cableType,
    neutralSection,
    protectiveSection: sectionProtective,
    momentKwM,
    gamma,
    housingIga,
    maxAdmissiblePowerW: maxAdmissiblePower,
    candidates,
    protection,
    suggestedProtection,
    autoSection: automatic?.section ?? null,
    sectionOverride: overrideCandidate?.section ?? null,
    overrideCompliance,
    overrideInvalidReason,
    effectiveSection,
    finalSection: chosen?.section ?? null,
    documentable,
    maxDropPercent: maxDrop,
    tableCurrent: chosen?.tableCurrent ?? null,
    correctedCurrent: chosen?.correctedCurrent ?? null,
    dropPercent: chosen?.dropPercent ?? null,
    dropPercentIn,
    dropVoltLimit,
    ok: chosen != null && problems.length === 0,
    problems,
    issues,
  }
}

/**
 * Motivo por el que una sección fijada a mano no cumple, con las cifras que
 * explican el fallo. Devuelve `null` cuando la sección fijada cumple o no hay
 * sección fijada.
 */
export function lineSectionWarning(result: LineSizingResult): string | null {
  const reason = result?.overrideInvalidReason
  if (reason == null) return null
  if (reason === 'minimum') {
    return `No cumple la sección mínima de ${format(result.minimumSection)} mm² de la instrucción.`
  }
  if (reason === 'current') {
    return `No cumple la corriente admisible: Iz ${format(result.correctedCurrent!)} A es inferior a Ib ${format(result.ratedCurrent)} A.`
  }
  if (reason === 'drop') {
    return result.autoSection == null
      ? `No cumple la caída máxima del ${format(result.maxDropPercent)} %: ninguna sección normalizada la alcanza.`
      : `No cumple la caída máxima del ${format(result.maxDropPercent)} %: la recomendada es ${format(result.autoSection)} mm².`
  }
  if (reason === 'protection') {
    return `La sección fijada no admite la protección de ${format(result.protection!)} A: Iz ${format(result.correctedCurrent!)} A queda por debajo de In.`
  }
  return 'La sección fijada no tiene intensidad admisible publicada para esta instalación.'
}

function dropPercentAt(section: number, input: LineInput, system: SystemFactors): number {
  if (section <= 0) return 0
  const dropVolts = (system.dropFactor * Math.max(input.powerW, 0) * Math.max(input.lengthM, 0))
    / (Math.max(input.gamma, 0.01) * section * Math.max(input.voltageV, 1))
  return (dropVolts / Math.max(input.voltageV, 1)) * 100
}

/**
 * Drop over a section for a known current. The power form above collapses the
 * system factor into U; with a current the factor is √3 or 2 and multiplies the
 * current, which is what the training material writes as `M = 230 · In · L`.
 *
 * Returns `null` when there is no current to apply.
 */
function dropPercentForCurrent(section: number, current: number | null, input: LineInput, system: SystemFactors): number | null {
  if (section <= 0 || current == null || !Number.isFinite(current)) return null
  const dropVolts = (system.currentDropFactor * current * Math.max(input.cosPhi, 0.01) * Math.max(input.lengthM, 0))
    / (Math.max(input.gamma, 0.01) * section)
  return (dropVolts / Math.max(input.voltageV, 1)) * 100
}

function chooseProtection(ratedCurrent: number, admissible: number | null): { rating: number; admissible: number } | null {
  if (admissible == null) return null
  const rating = PROTECTION_SERIES.find(value => value >= ratedCurrent && value <= admissible)
  if (rating == null) return null
  return { rating, admissible }
}

const VALUE_FORMAT = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 2 })

function format(value: number): string {
  return VALUE_FORMAT.format(value)
}
