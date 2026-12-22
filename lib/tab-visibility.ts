/**
 * Progressive tab disclosure: las pestañas surgen a medida que el proyecto las
 * necesita, en vez de mostrarse todas desde el primer momento.
 *
 * Reglas (pedidas por el usuario, verbatim):
 *  - "al comenzar de 0, quiero que solo se vea prevision de cargas tab"
 *  - "al agregar una vivienda surga la tab de DI"
 *  - "al agregar mas de 2 viviendas surga LGA" — literal: una vivienda
 *    unifamiliar o dos viviendas adosadas no necesitan LGA según el REBT.
 *  - "al completar DI, surga cuadros" — resuelta: al pulsar «Generar desde
 *    previsión», es decir, cuando existen derivaciones.
 *  - "al empezar a editar cuadros surga esquema"
 *
 * El umbral se cuenta en suministros del proyecto, no sólo en viviendas: cada
 * vivienda y cada local es un suministro, y los servicios generales e IRVE
 * suman el suyo (ver countSupplies). Un edificio de locales sin viviendas
 * también abre DI y, con más de dos suministros, LGA.
 *
 * Datos administrativos es la excepción: son del proyecto, no del cálculo (la
 * empresa instaladora y el emplazamiento son los mismos para todo el edificio),
 * así que se muestra desde el primer momento y no depende de ninguna derivación.
 *
 * Puro y sin estado: el componente pasa los datos del proyecto y recibe la
 * lista de pestañas visibles en orden de barra.
 */

// Orden de la barra. Duplicado a propósito del TAB_ORDER tipado del componente;
// tests/tab-visibility.test.mjs pina ambos literales para que no deriven.
// Proyectos abre la barra: es la administración de los proyectos guardados en
// este navegador. Resumen cierra: visión del proyecto sin recorrer cada módulo.
// Datos administrativos va después de los tabs de cálculo.
export const TAB_ORDER = ['proyectos', 'cargas', 'lga', 'di', 'interiores', 'esquema', 'administrativos', 'resumen'] as const

export type TabId = (typeof TAB_ORDER)[number]

export interface TabProjectState {
  /** Número de suministros del proyecto: viviendas, locales, servicios generales e IRVE; puede ser 0. */
  supplies?: number
  /** true tras «Generar desde previsión» (hay derivaciones). */
  hasDerivations?: boolean
  /** true tras la primera edición en Cuadros (ver cuadrosHasEdits). */
  cuadrosStarted?: boolean
}

/** Pestañas visibles, subconjunto de TAB_ORDER en orden. */
export function computeVisibleTabs({ supplies = 0, hasDerivations = false, cuadrosStarted = false }: TabProjectState = {}): TabId[] {
  const visible: Record<TabId, boolean> = {
    // Prototipo: el resumen está siempre disponible, como los datos del proyecto.
    resumen: true,
    cargas: true,
    lga: supplies > 2,
    di: supplies >= 1,
    interiores: hasDerivations,
    esquema: cuadrosStarted,
    // Los datos administrativos no se derivan de ningún cálculo: son del
    // proyecto y están desde el primer momento.
    administrativos: true,
    // La administración de los proyectos guardados está siempre disponible.
    proyectos: true,
  }
  return TAB_ORDER.filter(tab => visible[tab])
}

/**
 * "Empezar a editar cuadros": alguna derivación de vivienda tiene interior
 * (updateDerivationInterior) o alguna de no-vivienda tiene circuitos cargados
 * (updateDerivationCircuits). Seleccionar una vivienda o suministro no edita.
 */
export function cuadrosHasEdits(derivations: unknown): boolean {
  if (!Array.isArray(derivations)) return false
  return derivations.some(derivation => derivation != null && (
    Boolean(derivation.interior)
    || (Array.isArray(derivation.interiorCircuits) && derivation.interiorCircuits.length > 0)
  ))
}

/**
 * Si la pestaña activa quedó oculta (p. ej. al limpiar el proyecto estando en
 * Cuadros), la vista cae a Previsión de cargas; el indicador y el acento de
 * color se calculan por pestaña activa y necesitan un trigger renderizado.
 */
export function resolveActiveTab(activeTab: string, visibleTabs: unknown): string {
  return Array.isArray(visibleTabs) && visibleTabs.includes(activeTab) ? activeTab : 'cargas'
}
