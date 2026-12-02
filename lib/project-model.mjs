/**
 * Project-wide calculation: one load forecast, one LGA and a list of
 * individual derivations.
 *
 * The LGA is sized from the forecast total (which already carries the
 * building simultaneity). Each derivation is sized from its own installed
 * power, never from the building total. The sum of derivations may exceed the
 * LGA; that is expected and is reported as information, not as an error.
 */

import { sizeLine } from './line-sizing.mjs'
import { lineInputFromState } from './line-state.mjs'
import { igaForHousingPower } from './housing-supply.mjs'
import { issue } from './project-warnings.mjs'

/**
 * Rótulo del aparato que protege la derivación. El REBT sólo llama IGA al de
 * una vivienda (ITC-BT-25 §1.1); en un local, en los servicios generales, en un
 * garaje, en la recarga de vehículos o en una derivación declarada a mano la
 * ITC-BT-19/22 y la ITC-BT-28 hablan de interruptor general.
 *
 * @param {string} [kind]
 * @returns {'IGA' | 'Interruptor general'}
 */
export function deviceLabelFor(kind) {
  return kind === 'dwelling' ? 'IGA' : 'Interruptor general'
}

/**
 * Encabezado de la columna del calibre en la tabla de derivaciones. La tabla
 * mezcla clases, así que sólo puede rotularse IGA cuando todas sus filas son
 * viviendas; en cualquier otro caso usa «Calibre», que vale para todas.
 *
 * @param {Array<{ kind?: string }>} [derivations]
 * @returns {'IGA' | 'Calibre'}
 */
export function diDeviceColumnLabel(derivations = []) {
  return derivations.every(derivation => deviceLabelFor(derivation?.kind) === 'IGA') ? 'IGA' : 'Calibre'
}

/**
 * Calibre recomendado de una derivación, el que el selector del campo muestra
 * mientras el guardado vale 0: el IGA del escalón de potencia en una vivienda
 * (tabla A de la ITC-BT-25) y, en el resto, el que sugiere `Ib ≤ In ≤ Iz`.
 *
 * Una sola regla para la pestaña DI y la card de Cuadros. `null` cuando no hay
 * ni escalón ni sugerencia: el selector sigue funcionando y sólo ofrece la
 * serie normalizada, sin opción recomendada.
 *
 * @param {{ kind?: string, housingIgaA?: number | null, result?: { suggestedProtection?: { rating?: number | null } | null } | null } | null | undefined} derivation
 * @returns {number | null}
 */
export function recommendedProtectionFor(derivation) {
  const positive = value => (typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null)
  if (derivation?.kind === 'dwelling') {
    const step = positive(derivation.housingIgaA)
    if (step != null) return step
  }
  return positive(derivation?.result?.suggestedProtection?.rating)
}

function createDerivation({ id, kind, label, sourceKey, system, powerW, housingAreaM2, housingDeclaredGrade, defaults }) {
  // The housing power step fixes its IGA; a local or a garage has no step.
  const housingIga = kind === 'dwelling' ? igaForHousingPower(powerW) : null

  return {
    id,
    kind,
    label,
    sourceKey,
    system,
    powerW,
    voltageV: system === 'three-phase' ? 400 : 230,
    cosPhi: defaults.cosPhi,
    lengthM: defaults.lengthM,
    maxDropPercent: defaults.maxDropPercent,
    method: defaults.method,
    insulation: defaults.insulation,
    circuits: 1,
    protectionA: 0,
    neutralSection: defaults.neutralSection,
    peSection: defaults.peSection,
    controlSection: defaults.controlSection,
    tubeDiameter: defaults.tubeDiameter,
    installation: defaults.installation,
    layout: defaults.layout,
    layers: defaults.layers,
    tubes: defaults.tubes,
    ...(housingIga == null ? {} : { housingIgaA: housingIga }),
    ...(kind !== 'dwelling' || housingAreaM2 == null ? {} : { housingAreaM2 }),
    ...(kind !== 'dwelling' || housingDeclaredGrade == null ? {} : { housingDeclaredGrade }),
  }
}

/**
 * Build one derivation per consumer from the load forecast.
 *
 * @param {object} load load forecast inputs (housing, locals, garages, ...)
 * @param {object} loadResult output of the load memo (p2, p5, localPowers, ...)
 * @param {object} defaults line inputs used for every generated derivation (usually the current DI state)
 */
export function buildDerivations(load, loadResult, defaults) {
  const derivations = []
  let dwellingNumber = 0

  for (const [rowIndex, row] of (load.housing ?? []).entries()) {
    const units = Math.max(0, Math.round(row.homes))
    for (let unit = 0; unit < units; unit += 1) {
      dwellingNumber += 1
      derivations.push(createDerivation({
        id: `dwelling-${rowIndex}-${unit}`,
        kind: 'dwelling',
        label: `Vivienda ${dwellingNumber}`,
        sourceKey: `housing:${rowIndex}`,
        system: 'single-phase',
        powerW: row.power,
        housingAreaM2: row.area,
        housingDeclaredGrade: row.level,
        defaults,
      }))
    }
  }

  // Igual que las líneas automáticas: una fila que no aporta potencia no se
  // convierte en una DI de 0 W. La fila sigue en la previsión; solo no se
  // dimensiona una derivación sin carga.
  for (const [index, row] of (load.locals ?? []).entries()) {
    const powerW = loadResult.localPowers?.[index] ?? 0
    if (powerW <= 0) continue
    derivations.push(createDerivation({
      id: `local-${index}`,
      kind: 'local',
      label: row.name,
      sourceKey: `local:${index}`,
      system: row.type === 'Industria' ? 'three-phase' : 'single-phase',
      powerW,
      defaults,
    }))
  }

  // Servicios generales e IRVE solo generan DI cuando aportan potencia: una
  // línea de 0 W no se dimensiona y solo ensucia la lista de derivaciones.
  // buildDerivations se re-ejecuta al generar desde la previsión, así que la
  // línea aparece en cuanto el bloque deja de estar en cero.
  if ((loadResult.p2 ?? 0) > 0) {
    derivations.push(createDerivation({
      id: 'common-services',
      kind: 'common-services',
      label: 'Servicios generales',
      sourceKey: 'common-services',
      system: 'three-phase',
      powerW: loadResult.p2,
      defaults,
    }))
  }

  for (const [index, row] of (load.garages ?? []).entries()) {
    const powerW = loadResult.garagePowers?.[index] ?? 0
    if (powerW <= 0) continue
    derivations.push(createDerivation({
      id: `garage-${index}`,
      kind: 'garage',
      label: row.name,
      sourceKey: `garage:${index}`,
      system: 'single-phase',
      powerW,
      defaults,
    }))
  }

  if ((loadResult.p5 ?? 0) > 0) {
    derivations.push(createDerivation({
      id: 'irve',
      kind: 'irve',
      label: 'Recarga de vehículos eléctricos',
      sourceKey: 'irve',
      system: 'three-phase',
      powerW: loadResult.p5,
      defaults,
    }))
  }

  return derivations
}

/**
 * @param {{ loadTotal: number, lga: object, lgaPowerMode?: 'auto' | 'manual', derivations?: object[], hasLga?: boolean }} project
 */
export function calculateProject({ loadTotal, lga, lgaPowerMode = 'auto', derivations = [], hasLga = true }) {
  const lgaState = {
    ...lga,
    powerW: lgaPowerMode === 'manual' ? lga.powerW : loadTotal,
  }
  const lgaResult = sizeLine(lineInputFromState(lgaState, 'three-phase', 'lga'))
  const calculatedDerivations = derivations.map(derivation => ({
    ...derivation,
    result: sizeLine(lineInputFromState(derivation, derivation.system, 'di')),
  }))

  return {
    lga: { ...lgaState, result: lgaResult },
    derivations: calculatedDerivations,
    summary: buildProjectSummary({ loadTotal, lgaResult, derivations: calculatedDerivations, hasLga }),
  }
}

function sourceIndex(sourceKey, prefix) {
  if (!sourceKey?.startsWith(`${prefix}:`)) return null
  const index = Number(sourceKey.slice(prefix.length + 1))
  return Number.isInteger(index) ? index : null
}

/**
 * Refresh the generated powers when the load forecast changes.
 * Custom derivations are left untouched.
 */
export function syncDerivationPowers(derivations, load, loadResult) {
  let changed = false
  const next = derivations.map(derivation => {
    let powerW = derivation.powerW
    let system = derivation.system
    let voltageV = derivation.voltageV
    let housingIgaA = derivation.housingIgaA
    let housingAreaM2 = derivation.housingAreaM2
    let housingDeclaredGrade = derivation.housingDeclaredGrade

    if (derivation.sourceKey?.startsWith('housing:')) {
      const index = sourceIndex(derivation.sourceKey, 'housing')
      const row = load.housing?.[index]
      if (row) {
        powerW = row.power
        housingIgaA = igaForHousingPower(row.power) ?? housingIgaA
        housingAreaM2 = row.area
        housingDeclaredGrade = row.level
      }
    } else if (derivation.sourceKey?.startsWith('local:')) {
      const index = sourceIndex(derivation.sourceKey, 'local')
      const row = load.locals?.[index]
      if (row) {
        system = row.type === 'Industria' ? 'three-phase' : 'single-phase'
        voltageV = system === 'three-phase' ? 400 : 230
      }
      if (index != null) powerW = loadResult.localPowers?.[index] ?? powerW
    } else if (derivation.sourceKey === 'common-services') {
      powerW = loadResult.p2 ?? powerW
    } else if (derivation.sourceKey?.startsWith('garage:')) {
      const index = sourceIndex(derivation.sourceKey, 'garage')
      if (index != null) powerW = loadResult.garagePowers?.[index] ?? powerW
    } else if (derivation.sourceKey === 'irve') {
      powerW = loadResult.p5 ?? powerW
    }

    if (powerW === derivation.powerW && system === derivation.system && voltageV === derivation.voltageV && housingIgaA === derivation.housingIgaA && housingAreaM2 === derivation.housingAreaM2 && housingDeclaredGrade === derivation.housingDeclaredGrade) return derivation
    changed = true
    return { ...derivation, powerW, system, voltageV, ...(housingIgaA == null ? {} : { housingIgaA }), ...(housingAreaM2 == null ? {} : { housingAreaM2 }), ...(housingDeclaredGrade == null ? {} : { housingDeclaredGrade }) }
  })

  return changed ? next : derivations
}

export function buildProjectSummary({ loadTotal, lgaResult, derivations, hasLga = true }) {
  const derivationPower = derivations.reduce((sum, derivation) => sum + Math.max(0, derivation.powerW), 0)
  const largestProtection = derivations.reduce(
    (max, derivation) => Math.max(max, derivation.result?.protection ?? 0),
    0,
  )
  const warnings = []
  const issues = []
  const warn = (code, message, source, subject) => {
    warnings.push(message)
    issues.push(issue({ code, message, source, targetTab: 'di', ...(subject == null ? {} : { subject }) }))
  }

  if (derivations.length === 0) {
    warn('NO_DERIVATIONS', 'No hay derivaciones individuales generadas.', 'ITC-BT-15')
  }
  // Sin línea general (único usuario) no hay LGA que coordinar: avisar de su
  // protección sería un aviso sobre una línea que la instalación no tiene.
  if (hasLga && lgaResult?.protection != null && largestProtection > lgaResult.protection) {
    warn('LGA_DI_SELECTIVITY', `La protección de la LGA (${lgaResult.protection} A) es menor que la protección de la DI mayor (${largestProtection} A).`, 'ITC-BT-14 / 15')
  }
  // La DI de una vivienda la protege su IGA (ITC-BT-25), que sale del escalón de
  // potencia: si se declara otro calibre, Cuadros y DI dejan de coordinar. Con 0
  // el IGA es automático y con una potencia fuera de los escalones no hay IGA
  // con el que comparar, así que ninguno de los dos casos avisa.
  for (const derivation of derivations) {
    if (derivation.kind !== 'dwelling') continue
    const declared = derivation.protectionA ?? 0
    const igaA = derivation.housingIgaA ?? null
    if (declared <= 0 || igaA == null || declared === igaA) continue
    warn('DI_IGA_MISMATCH', `El IGA declarado de ${derivation.label} (${declared} A) no coincide con el escalón de potencia (${igaA} A).`, 'ITC-BT-25', derivation.label)
  }

  return {
    loadTotal,
    lgaSection: lgaResult?.effectiveSection ?? lgaResult?.finalSection ?? null,
    derivationCount: derivations.length,
    derivationPower,
    warnings,
    issues,
  }
}

/**
 * Campos que el usuario edita sobre una derivación y que una regeneración no
 * debe pisar. La potencia, el sistema y la superficie siguen a la previsión:
 * esos los refresca `syncDerivationPowers`.
 *
 * `administrative` entra aquí aunque no sea un campo de la línea: son los datos
 * declarados de la vivienda (titular, número, piso, puerta, superficie del local
 * y resistencia de tierra) y no se derivan de la previsión, así que regenerar
 * no puede borrarlos. Antes faltaba y cada regeneración los descartaba.
 */
const USER_EDITED_DERIVATION_FIELDS = [
  'lengthM', 'maxDropPercent', 'method', 'insulation', 'circuits', 'protectionA',
  'neutralSection', 'peSection', 'controlSection', 'tubeDiameter', 'installation',
  'layout', 'layers', 'tubes', 'sectionOverride', 'gammaOverride', 'cosPhi', 'interior', 'interiorCircuits',
  'administrative',
]

/**
 * Regenerar las derivaciones desde la previsión no puede borrar el trabajo ya
 * hecho: una derivación que sigue existiendo conserva lo que el usuario editó
 * —su cuadro, sus circuitos, su longitud, su sección— y solo toma de la
 * previsión lo que es derivado. Las que ya no existen salen, las nuevas entran.
 *
 * @param {object[]} [previousDerivations]
 * @param {object[]} [nextDerivations]
 * @returns {object[]}
 */
export function mergeDerivations(previousDerivations = [], nextDerivations = []) {
  const byId = new Map(previousDerivations.map(derivation => [derivation.id, derivation]))
  return nextDerivations.map(fresh => {
    const previous = byId.get(fresh.id)
    if (!previous) return fresh
    const kept = {}
    for (const field of USER_EDITED_DERIVATION_FIELDS) {
      if (previous[field] !== undefined) kept[field] = previous[field]
    }
    return { ...fresh, ...kept }
  })
}
