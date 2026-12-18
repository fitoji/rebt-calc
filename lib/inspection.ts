import { NORMATIVE_REGISTRY } from './normative-tables.ts'
import type { Documentation } from './project-documentation.ts'

/**
 * Initial inspection of executed installations (ITC-BT-05 §4.1).
 *
 *   a  Instalaciones industriales que precisen proyecto · P instalada > 100 kW
 *   b  Locales de pública concurrencia · sin límite
 *   c  Locales con riesgo de incendio o explosión, de clase I ·
 *      excepto aparcamientos o estacionamientos de menos de 25 plazas
 *   d  Locales mojados · P instalada > 25 kW
 *   e  Piscinas · P instalada > 10 kW
 *   f  Quirófanos y salas de intervención · sin límite
 *   g  Instalaciones de alumbrado exterior · P instalada > 5 kW
 *   h  Estaciones de recarga de vehículo eléctrico que requieran proyecto ·
 *      sin límite
 *
 * The module is pure: it reuses the forecast snapshot and the documentation
 * block that ITC-BT-04 classification already reads, and adds no figures of
 * its own.
 *
 * Los dos criterios que no son una potencia se reciben resueltos, porque no
 * son de esta instrucción:
 *
 * - `irveRequiresProject` es el veredicto de la ITC-BT-04 §3.1 z **para la
 *   recarga**. El grupo h no depende de que el edificio entero necesite
 *   proyecto: una instalación de recarga puede exigirlo dentro de un edificio
 *   que solo necesita memoria técnica, y al revés.
 * - `parkingSpaces` son las plazas del aparcamiento con riesgo de incendio que
 *   la exención del grupo c mide. Con menos de 25 plazas, ese aparcamiento no
 *   se inspecciona; desde 25 sí.
 *
 * Where the instruction says «potencia instalada» for the whole installation
 * (groups a and d) the classifier uses the forecast total P; the wet-locals
 * row has no per-local power in the data model, so the building total is the
 * only power the instruction names. This is an assumption, not a prescription.
 */

/** The registry entry this module is the only consumer of. */
const INSPECTION = NORMATIVE_REGISTRY['inspection.initial']

export type InspectionVerdict = 'inspeccion' | 'sin-inspeccion'
export type InspectionLocalType = 'Comercial/oficina' | 'Industria'

export interface InspectionGroup {
  id: string
  title: string
  applies: boolean
  value: number | string
  limit: string
  requiresInspection: boolean
  source: string
}

export interface InspectionClassification {
  verdict: InspectionVerdict
  decidingGroups: string[]
  groups: InspectionGroup[]
  source: string
}

export interface InspectionInstallation {
  totalW?: number
  localTypes?: InspectionLocalType[]
  irvePowerW?: number
  documentation?: Partial<Documentation> | Record<string, unknown>
  requiresProject?: boolean
  irveRequiresProject?: boolean
  parkingSpaces?: number
}

type InspectionDocumentation = Pick<Documentation, 'outdoorLightingW' | 'poolsW' | 'publicConcurrence' | 'fireRisk' | 'fireRiskParking' | 'operatingRooms' | 'wetLocales'>

/** A non-negative finite number in watts. */
function watts(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0
}

/** Any iterable value as a plain array. */
function list<T>(value: unknown): T[] {
  return Array.isArray(value) ? value as T[] : []
}

/**
 * Classifies an installation under ITC-BT-05 §4.1.
 */
export function classifyInspection({
  totalW = 0,
  localTypes = [],
  irvePowerW = 0,
  documentation,
  requiresProject = false,
  irveRequiresProject = false,
  parkingSpaces = 0,
}: InspectionInstallation = {}): InspectionClassification {
  const rules = INSPECTION.values.groups
  const declared = {
    outdoorLightingW: 0,
    poolsW: 0,
    publicConcurrence: false,
    fireRisk: false,
    fireRiskParking: false,
    operatingRooms: false,
    wetLocales: false,
    ...(documentation ?? {}),
  } as InspectionDocumentation
  const total = watts(totalW)
  const types = list<InspectionLocalType>(localTypes)
  const irvePower = watts(irvePowerW)
  const spaces = typeof parkingSpaces === 'number' && Number.isFinite(parkingSpaces) && parkingSpaces > 0
    ? Math.floor(parkingSpaces)
    : 0

  /** One verdict-table row of the §4.1 list. */
  function row(id: string, { applies, value, requiresInspection }: { applies: boolean, value: number | string, requiresInspection: boolean }): InspectionGroup {
    const rule = rules[id as keyof typeof rules]
    return {
      id,
      title: rule.title,
      applies,
      value,
      limit: rule.limit,
      requiresInspection: applies && requiresInspection,
      source: `${INSPECTION.source} ${id}`,
    }
  }

  const groups = [
    row('a', {
      applies: types.includes('Industria') && requiresProject,
      value: total,
      requiresInspection: total > rules.a.limitW,
    }),
    row('b', { applies: declared.publicConcurrence, value: 'pública concurrencia', requiresInspection: true }),
    // ITC-BT-05 §4.1 c: «Locales con riesgo de incendio o explosión, de clase I,
    // excepto aparcamientos o estacionamientos de menos de 25 plazas». El riesgo
    // de cualquier otro local se inspecciona sin umbral ni excepción.
    row('c', {
      applies: declared.fireRisk || declared.fireRiskParking,
      value: declared.fireRisk
        ? 'riesgo de incendio o explosión'
        : `aparcamiento con riesgo de incendio · ${spaces} plazas`,
      requiresInspection: declared.fireRisk || (declared.fireRiskParking && spaces >= 25),
    }),
    row('d', {
      applies: declared.wetLocales,
      value: total,
      requiresInspection: total > rules.d.limitW,
    }),
    row('e', {
      applies: declared.poolsW > 0,
      value: declared.poolsW,
      requiresInspection: declared.poolsW > rules.e.limitW,
    }),
    row('f', { applies: declared.operatingRooms, value: 'quirófanos y salas de intervención', requiresInspection: true }),
    row('g', {
      applies: declared.outdoorLightingW > 0,
      value: declared.outdoorLightingW,
      requiresInspection: declared.outdoorLightingW > rules.g.limitW,
    }),
    row('h', {
      applies: irvePower > 0 && irveRequiresProject === true,
      value: irvePower,
      requiresInspection: true,
    }),
  ]

  const decidingGroups = groups.filter(group => group.requiresInspection).map(group => group.id)
  return {
    verdict: decidingGroups.length > 0 ? 'inspeccion' : 'sin-inspeccion',
    decidingGroups,
    groups,
    source: INSPECTION.source,
  }
}
