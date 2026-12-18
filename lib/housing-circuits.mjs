import { HOUSING_CIRCUITS, HOUSING_CIRCUIT_NOTES, HOUSING_CIRCUIT_POWER_LIMITS, HOUSING_DERIVED_CIRCUITS } from './normative-tables.mjs'

/**
 * Circuitos de la instalación interior de una vivienda, ITC-BT-25 tabla 1.
 *
 * Values transcribed from the consolidated REBT (BOE-A-2002-18099, ITC-BT-25
 * §3, table 1, last update by RD 1053/2014). C6, C7 and C12 are additional
 * circuits of the basic types and inherit their characteristics; C13 depends on
 * ITC-BT-52 and only appears when the project foresees EV charging.
 *
 * @typedef {{
 *   id: string,
 *   name: string,
 *   powerPerPointW: number | null,
 *   fs: number | null,
 *   fu: number | null,
 *   socket: string,
 *   breakerA: number | null,
 *   maxPoints: number | null,
 *   section: number | null,
 *   tube: number | null,
 *   note?: string,
 *   base?: string | null,
 *   baseId?: string
 * }} HousingCircuit
 */

/** @type {Record<string, HousingCircuit>} */
const CIRCUITS = Object.fromEntries(Object.entries(HOUSING_CIRCUITS).map(([id, circuit]) => [id, { id, ...circuit }]))

/**
 * Power per point a circuit declares.
 *
 * Table 1 fixes the power of C1–C5 and C10, so those circuits keep the
 * published value and ignore any manual entry. C8, C9, C11 and C13 have no
 * power per point in the table: they declare the value the project types, and
 * nothing while the project has not typed one. The result never changes the
 * PIA, the section or the tube of the circuit.
 *
 * @param {string} circuitId
 * @param {Record<string, number> | null | undefined} [circuitPowerOverride] circuit id → W per point
 * @returns {number | null}
 */
export function circuitPowerW(circuitId, circuitPowerOverride = {}) {
  // C4.1/C4.2/C4.3 are independent branches of the published C4 row: they keep
  // its power per point, including a manual override typed on C4. C6 and C7 are
  // the derived rows of C1 and C2, so they inherit their power per point instead
  // of falling back to a null nobody can resolve.
  const derivedBase = typeof circuitId === 'string' ? HOUSING_DERIVED_CIRCUITS[circuitId]?.base : null
  const baseId = derivedBase ?? (typeof circuitId === 'string' && /^C4\.\d+$/.test(circuitId) ? 'C4' : circuitId)
  const circuit = CIRCUITS[baseId]
  if (circuit == null) return null
  if (circuit.powerPerPointW != null) return circuit.powerPerPointW

  const source = circuitPowerOverride != null && typeof circuitPowerOverride === 'object' ? circuitPowerOverride : {}
  const key = Object.hasOwn(source, circuitId) ? circuitId : baseId
  const value = source[key]
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null
}

/**
 * Circuits C12 may expand: the table 1 additional circuit of C3, C4 or C5.
 *
 * @type {Array<'C3' | 'C4' | 'C5'>}
 */
export const C12_BASE_IDS = ['C3', 'C4', 'C5']

/**
 * Base circuit C12 declares it expands, or `null` when the dwelling declares
 * none. An impossible value is read as no declaration: the table only publishes
 * the additional circuit for C3, C4 and C5.
 *
 * @param {unknown} [value]
 * @returns {'C3' | 'C4' | 'C5' | null}
 */
export function resolveC12Base(value) {
  return C12_BASE_IDS.find(base => base === value) ?? null
}

/** Circuits of each electrification grade, ITC-BT-25 §2.3. */
export const BASIC_CIRCUIT_IDS = ['C1', 'C2', 'C3', 'C4', 'C5']
export const ELEVATED_CIRCUIT_IDS = ['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7', 'C8', 'C9', 'C10', 'C11', 'C12']

/** Rows of table 1 as published, without the derived C6/C7/C12. */
export const HOUSING_CIRCUIT_TABLE = ['C1', 'C2', 'C3', 'C4', 'C5', 'C8', 'C9', 'C10', 'C11', 'C13'].map(id => CIRCUITS[id])

/** Notes of table 1, abridged to the ones that change a design decision. */
export const HOUSING_CIRCUIT_TABLE_NOTES = HOUSING_CIRCUIT_NOTES

/** Reference for the maximum drop of a housing circuit, ITC-BT-25 §3. */
export const HOUSING_CIRCUIT_MAX_DROP = HOUSING_CIRCUIT_POWER_LIMITS.maxDropPercent

/** Conductivity of copper at 70 °C (PVC), the table-1 reference installation. */
export const HOUSING_CIRCUIT_GAMMA = 48

/** Voltage of the housing circuits, ITC-BT-25 table 1 note 1. */
export const HOUSING_CIRCUIT_VOLTAGE = 230

/** Standard sections the drop criterion can adopt. */
export const HOUSING_CIRCUIT_SECTIONS = [1.5, 2.5, 4, 6, 10, 16, 25, 35, 50, 70, 95, 120, 150, 185, 240]

/**
 * Section the drop criterion requires, at the rated current of the circuit
 * breaker and the farthest point, for a two-conductor single-phase circuit.
 *
 * @param {{ breakerA: number | null, lengthM: number, maxDrop?: number }} input
 * @returns {number | null}
 */
export function sectionForDrop({ breakerA, lengthM, maxDrop = HOUSING_CIRCUIT_MAX_DROP }) {
  if (breakerA == null || !Number.isFinite(lengthM) || lengthM <= 0 || maxDrop <= 0) return null
  const required = (2 * breakerA * lengthM * 100) / (HOUSING_CIRCUIT_GAMMA * HOUSING_CIRCUIT_VOLTAGE * maxDrop)
  return HOUSING_CIRCUIT_SECTIONS.find(section => section >= required) ?? null
}

/**
 * Drop of a circuit at the rated current of its breaker, over its length, with
 * the section adopted after checking both the table and the drop.
 *
 * `recommendedSection` is the normative result. `section` is what the project
 * chose to show (the override, or the recommendation). An override below the
 * recommendation is kept on screen but `effectiveSection` stays normative, so
 * ELEC-3 and the report never print an undersized cable.
 *
 * @param {HousingCircuit} circuit
 * @param {number} lengthM
 * @param {number | null} [overrideSection]
 * @returns {{
 *   tableSection: number | null,
 *   requiredSection: number | null,
 *   recommendedSection: number | null,
 *   section: number | null,
 *   effectiveSection: number | null,
 *   overrideSection: number | null,
 *   compliant: boolean,
 *   invalidReason: 'table' | 'drop' | null,
 *   dropPercent: number | null,
 *   documentable: { effectiveSection: number | null, finalSection: number | null, dropPercent: number | null },
 *   over: boolean
 * }}
 */
export function housingCircuitSizing(circuit, lengthM, overrideSection = null) {
  const tableSection = circuit.section
  const requiredSection = sectionForDrop({ breakerA: circuit.breakerA, lengthM })
  const recommendedSection = tableSection == null
    ? null
    : Math.max(tableSection, requiredSection ?? tableSection)
  const candidate = typeof overrideSection === 'number' && Number.isFinite(overrideSection) && overrideSection > 0
    ? overrideSection
    : null
  const section = recommendedSection == null ? null : candidate ?? recommendedSection
  const compliant = candidate == null || recommendedSection == null || candidate >= recommendedSection
  const invalidReason = compliant || recommendedSection == null
    ? null
    : candidate < (tableSection ?? 0) ? 'table' : 'drop'
  const effectiveSection = compliant ? section : recommendedSection
  const dropPercent = section == null || circuit.breakerA == null || lengthM <= 0
    ? null
    : (2 * circuit.breakerA * lengthM * 100) / (HOUSING_CIRCUIT_GAMMA * section * HOUSING_CIRCUIT_VOLTAGE)
  // El override que no cumple se conserva para explicar el error en pantalla,
  // pero el ELEC-3 imprime la sección efectiva con su caída recalculada.
  const effectiveDropPercent = effectiveSection == null || circuit.breakerA == null || lengthM <= 0
    ? null
    : (2 * circuit.breakerA * lengthM * 100) / (HOUSING_CIRCUIT_GAMMA * effectiveSection * HOUSING_CIRCUIT_VOLTAGE)

  return {
    tableSection,
    requiredSection,
    recommendedSection,
    section,
    effectiveSection,
    overrideSection: candidate,
    compliant,
    invalidReason,
    dropPercent,
    documentable: {
      effectiveSection,
      finalSection: effectiveSection,
      dropPercent: effectiveDropPercent,
    },
    over: dropPercent != null && dropPercent > HOUSING_CIRCUIT_MAX_DROP,
  }
}

/**
 * User-facing reason for a section override that falls below the recommendation.
 *
 * @param {{ invalidReason?: 'table' | 'drop' | null, tableSection?: number | null, requiredSection?: number | null }} sizing
 * @returns {string | null}
 */
export function sectionOverrideWarning(sizing) {
  if (sizing?.invalidReason === 'table') {
    return `No cumple la sección mínima de la tabla 1 (${sizing.tableSection} mm²).`
  }
  if (sizing?.invalidReason === 'drop') {
    return `No cumple la caída máxima del 3 %: necesita ${sizing.requiredSection} mm².`
  }
  return null
}

/**
 * Factor de simultaneidad o de uso de un circuito. La tabla 1 deja fs y fu en
 * blanco cuando no hay reducción: el coeficiente que se aplica entonces es 1.
 *
 * @param {number | null | undefined} value
 * @returns {number}
 */
export function housingCircuitFactor(value) {
  return value ?? 1
}

/**
 * Potencia prevista de un circuito: P/toma · puntos · fs · fu.
 *
 * Sin P/toma no hay previsión, pero un factor no publicado vale 1 y no anula
 * la fila: C8, C9, C11, C13 y el derivado C12 se calculan con sus factores en 1.
 *
 * @param {{ powerPerPointW: number | null, points: number, fs: number | null, fu: number | null }} circuit
 * @returns {number | null}
 */
export function housingCircuitForecastW({ powerPerPointW, points, fs, fu }) {
  if (powerPerPointW == null) return null
  if (![powerPerPointW, points].every(Number.isFinite)) return null
  return powerPerPointW * points * housingCircuitFactor(fs) * housingCircuitFactor(fu)
}

/**
 * Carga simultánea que la hoja 1 del ELEC-3 pide para cada circuito, en %.
 * Es el producto de los coeficientes de simultaneidad y de uso; un factor no
 * publicado vale 1, así que esos circuitos salen al 100 %.
 *
 * @param {{ fs: number | null, fu: number | null }} circuit
 * @returns {number}
 */
export function housingCircuitSimultaneityPercent({ fs, fu }) {
  return housingCircuitFactor(fs) * housingCircuitFactor(fu) * 100
}

/** Intensidad de cálculo (Ib) de un circuito a la tensión de la tabla 1. */
export function housingCircuitIb(forecastW) {
  return forecastW == null || !Number.isFinite(forecastW) ? null : forecastW / HOUSING_CIRCUIT_VOLTAGE
}

/**
 * Grade of a dwelling from its power step. An unknown power is treated as
 * basic, the minimum the instruction provides.
 *
 * @param {number} powerW
 * @returns {'basic' | 'elevated'}
 */
export function housingGradeFor(powerW) {
  return powerW >= 9200 ? 'elevated' : 'basic'
}

/**
 * Appliances of C4 and the three possible pairings for a two-circuit split.
 * ITC-BT-25 table 1 note (8) recommends two or three independent circuits but
 * does not prescribe which two appliances share one, so the project decides.
 */
export const C4_APPLIANCES = [
  { key: 'lavadora', name: 'Lavadora' },
  { key: 'lavavajillas', name: 'Lavavajillas' },
  { key: 'termo', name: 'Termo eléctrico' },
]

/** @type {Array<{ key: string, keys: string[], name: string }>} */
export const C4_PAIRS = [
  { key: 'lavadora-lavavajillas', keys: ['lavadora', 'lavavajillas'], name: 'Lavadora y lavavajillas' },
  { key: 'lavadora-termo', keys: ['lavadora', 'termo'], name: 'Lavadora y termo' },
  { key: 'lavavajillas-termo', keys: ['lavavajillas', 'termo'], name: 'Lavavajillas y termo' },
]

export const C4_MODES = [1, 2, 3]

/**
 * C4 split as stored by the project. Invalid values fall back to the single
 * published circuit, so an old project or a bad import never changes the grade.
 *
 * @param {Record<string, any> | null | undefined} [options]
 */
export function resolveC4Split({ c4Mode = 1, c4Pair } = {}) {
  const mode = C4_MODES.includes(c4Mode) ? c4Mode : 1
  const pair = C4_PAIRS.find(entry => entry.key === c4Pair)?.key ?? C4_PAIRS[0].key
  return { c4Mode: mode, c4Pair: pair }
}

/**
 * Independent C4 circuits. Note (8) fixes a 16 A breaker per circuit and
 * removes the fuses at the sockets; it does not publish a section, so the
 * branch uses 2,5 mm² (ITC-BT-19 for 16 A, and note (6) for individual C4
 * outlets) and the drop check still applies through `housingCircuitSizing`.
 */
export function c4Branches(c4Mode, c4Pair) {
  const { c4Mode: mode, c4Pair: pairKey } = resolveC4Split({ c4Mode, c4Pair })
  const published = CIRCUITS.C4
  // El modo dividido ya explica la nota (8) en el control de configuración:
  // repetirla en cada rama llenaría la tabla de texto sin aportar información.
  const branchBase = { ...published }
  delete branchBase.note
  const build = (id, name, maxPoints) => ({
    ...branchBase,
    id,
    name,
    socket: 'Base 16 A 2p+T',
    breakerA: 16,
    section: 2.5,
    tube: 20,
    maxPoints,
    baseId: 'C4',
  })
  if (mode === 1) return [published]
  if (mode === 3) return C4_APPLIANCES.map((appliance, index) => build(`C4.${index + 1}`, appliance.name, 1))
  const pair = C4_PAIRS.find(entry => entry.key === pairKey)
  const single = C4_APPLIANCES.find(appliance => !pair.keys.includes(appliance.key))
  return [build('C4.1', pair.name, 2), build('C4.2', single.name, 1)]
}

/**
 * Length declared for a circuit. A C4 branch with no own length inherits the
 * one typed on C4, so switching modes never discards the project's measurement.
 *
 * @param {Record<string, number> | null | undefined} lengths
 * @param {HousingCircuit} circuit
 * @returns {number}
 */
export function housingCircuitLength(lengths, circuit) {
  const source = lengths ?? {}
  const own = source[circuit.id]
  if (typeof own === 'number' && Number.isFinite(own)) return own
  const base = circuit.baseId == null ? undefined : source[circuit.baseId]
  return typeof base === 'number' && Number.isFinite(base) ? base : 0
}

/**
 * C4 points distributed across its branches. Splitting a circuit never adds
 * points: the three outlets of table 2 are the same three, now on 2 or 3
 * breakers. The simultaneity factors stay those of C4.
 *
 * @returns {Record<string, number>} circuit id → points
 */
export function c4BranchPoints(totalPoints, c4Mode, c4Pair) {
  const branches = c4Branches(c4Mode, c4Pair)
  if (branches.length === 1) return { C4: Math.max(0, Math.round(totalPoints)) }
  // Primero una toma por rama: con dos puntos disponibles, C4.1 y C4.2 reciben
  // uno cada una en vez de llenar C4.1 hasta su máximo y dejar C4.2 en cero.
  const result = Object.fromEntries(branches.map(branch => [branch.id, 0]))
  let remaining = Math.max(0, Math.round(totalPoints))
  for (const branch of branches) {
    if (remaining <= 0) break
    if (branch.maxPoints >= 1) {
      result[branch.id] += 1
      remaining -= 1
    }
  }
  // El resto completa hasta el máximo de cada rama (C4.1 es la pareja, admite 2).
  for (const branch of branches) {
    const extra = Math.min(Math.max(0, branch.maxPoints - result[branch.id]), remaining)
    if (extra > 0) {
      result[branch.id] += extra
      remaining -= extra
    }
  }
  return result
}

/**
 * C12, the additional circuit of C3, C4 or C5, ITC-BT-25 tabla 1.
 *
 * Without a declared base it is the row the grade still lists and nothing else:
 * no characteristics of its own and no forecast power, exactly as before the
 * dwelling could declare what it expands (S1). With a declared base it takes the
 * per-point power, the socket base, the PIA, the section and the tube of that
 * circuit, and its rótulo names it (S2, S4).
 *
 * It never takes the cap of points —table 1 does not publish a maximum for the
 * additional circuit— nor fs and fu, which the table leaves blank for C12: the
 * coefficient applied is 1, as `housingCircuitForecastW` already documents. Its
 * length is its own: the additional circuit is a different run, so no measurement
 * is inherited from the base.
 *
 * @param {'C3' | 'C4' | 'C5' | null} [baseId]
 * @returns {HousingCircuit}
 */
function c12Circuit(baseId = null) {
  const base = baseId == null ? null : CIRCUITS[baseId]
  if (base == null) {
    return { ...CIRCUITS.C3, id: 'C12', ...HOUSING_DERIVED_CIRCUITS.C12, powerPerPointW: null, fs: null, fu: null, socket: '—', breakerA: null, maxPoints: null, section: null, tube: null }
  }
  return {
    ...base,
    id: 'C12',
    base: baseId,
    name: `Adicional de ${baseId} · ${base.name}`,
    note: HOUSING_DERIVED_CIRCUITS.C12.note,
    fs: null,
    fu: null,
    maxPoints: null,
  }
}

/**
 * The roster with C12 bound to the base the dwelling declares.
 *
 * Pure and idempotent: without a declaration it returns the very list it got, so
 * a document assembled from rows someone else resolved still honours the
 * declaration without rebuilding the whole roster (S2, S4).
 *
 * @param {HousingCircuit[]} circuits
 * @param {unknown} [c12Base]
 * @returns {HousingCircuit[]}
 */
export function withC12Base(circuits, c12Base) {
  const baseId = resolveC12Base(c12Base)
  if (baseId == null) return circuits
  return circuits.map(circuit => circuit.id === 'C12' ? c12Circuit(baseId) : circuit)
}

/**
 * Circuits of a dwelling with the characteristics of its grade.
 *
 * @param {number} powerW
 * @param {{ hasIrve?: boolean, c4Mode?: number, c4Pair?: string, c12Base?: unknown, disabledCircuits?: string[] }} [options]
 * @returns {HousingCircuit[]}
 */
export function housingCircuitsFor(powerW, { hasIrve = false, c4Mode = 1, c4Pair, c12Base, disabledCircuits = [] } = {}) {
  const elevated = housingGradeFor(powerW) === 'elevated'
  const rows = (elevated ? ELEVATED_CIRCUIT_IDS : BASIC_CIRCUIT_IDS).flatMap(id => {
    if (id === 'C4') return c4Branches(c4Mode, c4Pair)
    if (id === 'C6' || id === 'C7') {
      const { base, name } = HOUSING_DERIVED_CIRCUITS[id]
      return { ...CIRCUITS[base], id, name }
    }
    if (id === 'C12') return c12Circuit(resolveC12Base(c12Base))
    return CIRCUITS[id]
  })

  // C13 es un circuito adicional de la electrificación elevada: la básica se
  // queda en sus cinco circuitos obligatorios aunque la vivienda tenga recarga.
  const all = hasIrve && elevated ? [...rows, CIRCUITS.C13] : rows
  // Un circuito desactivado por el proyecto deja de existir para la vivienda:
  // ni se lista ni cuenta (las ramas de C4 siguen a su circuito base).
  if (!Array.isArray(disabledCircuits) || disabledCircuits.length === 0) return all
  return all.filter(circuit => !disabledCircuits.includes(circuit.id)
    && !(circuit.baseId != null && disabledCircuits.includes(circuit.baseId)))
}
