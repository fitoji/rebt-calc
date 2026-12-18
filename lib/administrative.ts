/**
 * La vista administrativa de una instalación para la hoja 2 del ELEC-3.
 *
 * Los datos viven en dos niveles: lo que es del edificio está en `ProjectInfo`
 * (localStorage, viaja en el JSON exportado) y lo que es de cada instalación —
 * número, piso, puerta, superficie del local, resistencia de tierra y el titular
 * cuando difiere — viaja dentro de la derivación, en el snapshot v6.
 *
 * Regla del proyecto (S5): la instalación hereda lo del proyecto y sólo lo
 * overridea cuando difiere. Lo que no está declarado en ninguno de los dos
 * niveles queda pendiente (`null`); nunca se rellena por parecido ni se copia de
 * otra vivienda. Este módulo no decide nada normativo y no importa el motor.
 */

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * Un dato administrativo guardado como texto declarado: se recorta y el vacío
 * cuenta como no declarado. Nunca se propaga la cadena vacía.
 */
function declaredText(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const text = value.trim()
  return text === '' ? null : text
}

/** Una cifra escrita con coma decimal: un solo separador, con dígitos a los lados. */
const DECIMAL_COMMA = /^([+-]?\d+),(\d+)$/

/**
 * Las dos cifras de la hoja se guardan como texto y se convierten acá, en un
 * único lugar: superficie del local y resistencia de tierra.
 *
 * Acepta un número ya convertido (finito) y un texto con punto o con **una sola
 * coma decimal**, que es como lo escribe un usuario español (`12,5` → `12.5`).
 * El texto ambiguo queda pendiente y nunca se adivina: con los dos separadores a
 * la vez (`1.234,5`, `12,5.5`) o con el separador repetido (`12,5,5`), la celda
 * se pinta pendiente. El vacío, lo que no es un número y lo no finito también.
 */
function declaredNumber(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  const text = declaredText(value)
  if (text === null) return null
  // Una sola coma entre dígitos es la coma decimal española. Cualquier otra
  // forma con separador repetido o mezclado no se interpreta.
  const decimal = DECIMAL_COMMA.exec(text)
  const parsed = decimal === null ? Number(text) : Number(`${decimal[1]}.${decimal[2]}`)
  return Number.isFinite(parsed) ? parsed : null
}

/**
 * El `uso` que declara el tipo de derivación (S6). Es una etiqueta del impreso, no
 * un dato normativo: `custom` y lo que no esté en el mapa quedan pendientes en vez
 * de inventarse.
 */
const USE_BY_KIND: Record<string, string> = {
  dwelling: 'Vivienda',
  local: 'Comercial',
  garage: 'Garaje',
  'common-services': 'Servicios generales',
  irve: 'Recarga de vehículo eléctrico',
}

/**
 * El `uso` de la instalación: el texto que declara el proyecto gana y, si no lo
 * hay, sale del tipo de derivación.
 */
function resolvedUse(project: Record<string, unknown>, derivation: unknown): string | null {
  const declared = declaredText(project.uso)
  if (declared !== null) return declared
  const kind = isRecord(derivation) ? derivation.kind : undefined
  if (typeof kind !== 'string') return null
  return USE_BY_KIND[kind] ?? null
}

/**
 * El bloque `administrative` de una derivación. Sin bloque no hay nada declarado
 * por la instalación y todo se hereda del proyecto.
 */
function installationData(derivation: unknown): Record<string, unknown> {
  if (!isRecord(derivation) || !isRecord(derivation.administrative)) return {}
  return derivation.administrative
}

export interface ResolvedAdministrative {
  titular: string | null
  uso: string | null
  emplazamiento: {
    calle: string | null
    numero: string | null
    piso: string | null
    puerta: string | null
    localidad: string | null
    codigoPostal: string | null
  }
  instalacion: string | null
  distribuidora: string | null
  resistenciaTierraOhm: number | null
  superficieLocalM2: number | null
  instalador: {
    nombre: string | null
    nif: string | null
    direccion: string | null
    telefono: string | null
    email: string | null
    carnet: string | null
  }
}

/**
 * Resuelve la vista administrativa de una instalación mezclando los dos niveles:
 * el punto de emplazamiento toma calle, localidad y código postal del edificio, y
 * número, piso y puerta sólo de la vivienda, que no los hereda de nadie.
 *
 * projectInfo: datos del proyecto tal como los devuelve `readProjectInfo`.
 * derivation: la derivación del snapshot, con su bloque `administrative`.
 */
export function resolveAdministrative(projectInfo: unknown, derivation: unknown): ResolvedAdministrative {
  const project: Record<string, unknown> = isRecord(projectInfo) ? projectInfo : {}
  const installation = installationData(derivation)

  return {
    titular: declaredText(installation.titularName) ?? declaredText(project.titularName),
    uso: resolvedUse(project, derivation),
    emplazamiento: {
      calle: declaredText(project.workAddress),
      numero: declaredText(installation.numero),
      piso: declaredText(installation.piso),
      puerta: declaredText(installation.puerta),
      localidad: declaredText(project.addressCity),
      codigoPostal: declaredText(project.addressPostalCode),
    },
    instalacion: declaredText(project.installType),
    distribuidora: declaredText(project.distributorName),
    resistenciaTierraOhm: declaredNumber(installation.resistenciaTierraOhm),
    superficieLocalM2: declaredNumber(installation.superficieLocalM2),
    // La empresa instaladora es una sola para todo el proyecto (S7). El NIF y el
    // carné todavía no están en `PROJECT_INFO_KEYS`: se leen defensivamente y
    // quedan pendientes hasta que el formulario los declare.
    instalador: {
      nombre: declaredText(project.companyName),
      nif: declaredText(project.companyNif),
      direccion: declaredText(project.companyAddress),
      telefono: declaredText(project.phone),
      email: declaredText(project.email),
      carnet: declaredText(project.installerNumber),
    },
  }
}
