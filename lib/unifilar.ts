/**
 * Datos y geometría del esquema unifilar.
 *
 * El dibujo no inventa nada: cada columna lee el resultado que ya calculó el
 * motor de líneas (sección, protección In, cable, caída) y el cuadro que ya
 * resolvió la instalación interior (diferenciales). Este módulo concentra las
 * reglas que no dependen del DOM para poder probarlas sin navegador.
 *
 * Vocabulario:
 *   - `In` es la protección de la línea (Ib ≤ In ≤ Iz). En una vivienda es su
 *     IGA: el declarado o, con 0, el del escalón de potencia, que además fija
 *     la potencia máxima admisible y se dibuja aparte cuando no coincide con In
 *     (ITC-BT-25 §2.1).
 *   - `IΔn` es la sensibilidad del diferencial, no su corriente asignada: 30 mA
 *     por la ITC-BT-24, y uno por cada cinco circuitos en vivienda.
 */

import { DIFFERENTIAL_SENSITIVITY_MA, evaluateInterior, resolveInterior } from './interior-installation.ts'
import type { InteriorInputs } from './interior-installation.ts'
import { housingCircuitsFor, resolveC4Split } from './housing-circuits.ts'
import { normalizeDifferentials } from './differentials.ts'
import type { DifferentialDevice } from './differentials.ts'
import { igaForDerivation } from './housing-supply.ts'

export type UnifilarKind = 'dwelling' | 'local' | 'common-services' | 'garage' | 'irve' | 'custom'

export interface UnifilarKindStyle {
  label: string
  line: string
  ink: string
}

export interface UnifilarDerivationInput {
  id?: string
  kind?: string
  powerW?: number
  protectionA?: number | null
  housingIgaA?: number | null
  interior?: Partial<InteriorInputs> | null
}

interface InteriorWithDifferentials extends InteriorInputs {
  differentials?: unknown
}

export interface UnifilarNode {
  id: string
  role: string
  selectable: boolean
  index: number | null
  derivationId?: string
  box: { x: number; y: number; width: number; height: number }
}

export interface UnifilarScene {
  singleUser: boolean
  width: number
  height: number
  bus: { x1: number; y1: number; x2: number; y2: number }
  nodes: UnifilarNode[]
}

/**
 * Cómo se rotula y colorea cada tipo de derivación.
 *
 * `line` pinta el trazo del conductor y del símbolo; `ink` escribe el texto.
 * Van separados porque no piden lo mismo: un trazo de 2 px se lee con el color
 * categórico, pero un rótulo de 9 px necesita la variante oscura del mismo tono
 * para llegar a AA sobre el papel.
 */
export const UNIFILAR_KINDS: Record<UnifilarKind, UnifilarKindStyle> = {
  dwelling: { label: 'Vivienda', line: 'var(--kind-dwelling)', ink: 'var(--kind-dwelling-ink)' },
  local: { label: 'Local', line: 'var(--kind-local)', ink: 'var(--kind-local-ink)' },
  'common-services': { label: 'Servicios generales', line: 'var(--kind-common)', ink: 'var(--kind-common-ink)' },
  garage: { label: 'Garaje', line: 'var(--kind-garage)', ink: 'var(--kind-garage-ink)' },
  irve: { label: 'Recarga VE', line: 'var(--kind-irve)', ink: 'var(--kind-irve-ink)' },
  custom: { label: 'Manual', line: 'var(--kind-custom)', ink: 'var(--kind-custom-ink)' },
}

export function kindFor(kind: string | null | undefined): UnifilarKindStyle {
  return (kind == null ? undefined : UNIFILAR_KINDS[kind as UnifilarKind]) ?? UNIFILAR_KINDS.custom
}

export function kindLabel(kind: string | null | undefined): string {
  return kindFor(kind).label
}

/** Color del trazo: conductor, aparato y punto de la leyenda. */
export function kindColor(kind: string | null | undefined): string {
  return kindFor(kind).line
}

/** Color del rótulo, elegido para contrastar sobre el papel. */
export function kindInk(kind: string | null | undefined): string {
  return kindFor(kind).ink
}

/** `RZ1-K` o `ES07Z1-K`: la designación que se rotula junto al conductor. */
export function shortCable(cable: unknown): string {
  const text = String(cable ?? '')
  if (text.includes('RZ1')) return 'RZ1-K'
  if (text.includes('ES07')) return 'ES07Z1-K'
  return text.trim() || '—'
}

/** Polos del aparato: fase + neutro, o tres fases + neutro. */
export function polesFor(system: string): string {
  return system === 'three-phase' ? '4P' : '2P'
}

/**
 * La etiqueta de la carga entra en una caja de 94 px a 10 px de cuerpo: más de
 * 16 caracteres se sale del hueco y pisa la columna siguiente. El nombre
 * completo queda en el `<title>` del símbolo.
 */
export function truncateLabel(label: unknown, max = 16): string {
  const text = String(label ?? '').trim()
  if (text.length <= max) return text
  return `${text.slice(0, Math.max(1, max - 1)).trimEnd()}…`
}

/**
 * Diferenciales que pide el cuadro del abonado. La vivienda los cuenta por sus
 * circuitos; cualquier otro suministro lleva la protección de 30 mA que exige la
 * ITC-BT-24 para contactos indirectos.
 */
export function differentialsFor(derivation: UnifilarDerivationInput | null | undefined): { differentials: number; sensitivityMa: number } {
  if (derivation?.kind === 'dwelling') {
    const interior = resolveInterior(derivation.powerW ?? 0, derivation.interior)
    const evaluation = evaluateInterior({
      igaA: igaForDerivation(derivation),
      powerW: derivation.powerW ?? 0,
      ...interior,
    })
    return { differentials: evaluation.differentials, sensitivityMa: evaluation.sensitivityMa }
  }

  return { differentials: 1, sensitivityMa: DIFFERENTIAL_SENSITIVITY_MA }
}

/**
 * Differential devices of a dwelling, with their wave type and circuit groups.
 * The count stays in `differentialsFor` so existing consumers keep working;
 * the diagram uses this array to identify every declared device.
 */
export function differentialDevicesFor(derivation: UnifilarDerivationInput | null | undefined): DifferentialDevice[] {
  if (derivation?.kind !== 'dwelling') {
    return normalizeDifferentials({ circuitIds: [], minimum: 1 }).devices
  }
  const interior = resolveInterior(derivation.powerW ?? 0, derivation.interior)
  const evaluation = evaluateInterior({
    igaA: igaForDerivation(derivation),
    powerW: derivation.powerW ?? 0,
    ...interior,
  })
  const { c4Mode, c4Pair } = resolveC4Split(interior)
  return normalizeDifferentials({
    differentials: (interior as InteriorWithDifferentials).differentials,
    differentialType: interior.differentialType,
    circuitIds: housingCircuitsFor(derivation.powerW ?? 0, { c4Mode, c4Pair, disabledCircuits: interior.disabledCircuits ?? [] }).map(circuit => circuit.id),
    minimum: evaluation.differentials,
  }).devices
}

/**
 * Geometría de la lámina. Una columna por derivación sobre un embarrado único;
 * la lámina crece a lo ancho y se desplaza, nunca se comprime hasta ser ilegible.
 */
export const UNIFILAR_LAYOUT = Object.freeze({
  colWidth: 150,
  lgaX: 95,
  firstColumn: 225,
  busY: 188,
  height: 470,
  minWidth: 760,
  rightPadding: 44,
})

/** x de la columna `index` (0 = primera derivación). */
export function columnX(index: number): number {
  return UNIFILAR_LAYOUT.firstColumn + Math.max(0, Math.trunc(index)) * UNIFILAR_LAYOUT.colWidth
}

/** Ancho total de la lámina para `count` derivaciones. */
export function diagramWidth(count: number): number {
  const columns = Math.max(0, Math.trunc(count))
  return Math.max(
    UNIFILAR_LAYOUT.firstColumn + columns * UNIFILAR_LAYOUT.colWidth + UNIFILAR_LAYOUT.rightPadding,
    UNIFILAR_LAYOUT.minWidth,
  )
}

/** x donde termina el embarrado: la última toma, o un muñón si no hay ninguna. */
export function busEndX(count: number): number {
  const columns = Math.max(0, Math.trunc(count))
  if (columns === 0) return UNIFILAR_LAYOUT.lgaX + 18
  return columnX(columns - 1) + 12
}

/**
 * Alturas de los cuatro escalones de una columna de derivación.
 *
 * Vivían dentro de `DerivationColumn`; suben acá para que el dibujo, el detalle
 * del elemento seleccionado y —más adelante— las marcas de incumplimiento y el
 * export lean la misma geometría.
 */
export function derivationSlots(derivation: UnifilarDerivationInput = {}): { meterY: number; inY: number; rcdY: number; loadY: number; devices: number } {
  const meterY = UNIFILAR_LAYOUT.busY + 40
  const inY = meterY + 44
  const rcdY = inY + 40
  let devices = 1
  try {
    devices = Math.max(1, differentialDevicesFor(derivation).length)
  } catch {
    // Una derivación sin datos de cuadro dibuja un diferencial: el proyecto
    // sigue siendo válido aunque falte el interior.
    devices = 1
  }
  const loadY = rcdY + (devices > 1 ? 58 : 48)
  return { meterY, inY, rcdY, loadY, devices }
}

/**
 * Escena de la lámina: qué se dibuja, dónde, y qué se puede seleccionar.
 *
 * Es dato derivado, no entrada del proyecto: sale de la LGA y de las
 * derivaciones ya dimensionadas y no guarda nada. Las cajas son rectángulos en
 * coordenadas de la lámina (`x`, `y` son la esquina superior izquierda) y cada
 * símbolo queda centrado en el conductor de su columna.
 *
 * Un nodo es seleccionable cuando inspeccionarlo tiene sentido para el técnico:
 * la acometida con su LGA, la protección de cada derivación y su receptor. El
 * contador, el diferencial y el embarrado se declaran igual —el export y las
 * marcas los necesitan— pero no se seleccionan.
 */
export function buildUnifilarScene({ derivations = [], installationType = 'centralized' }: {
  lga?: unknown
  derivations?: readonly UnifilarDerivationInput[]
  installationType?: 'centralized' | 'partial' | 'single-user'
} = {}): UnifilarScene {
  const singleUser = installationType === 'single-user'
  const list = Array.isArray(derivations) ? derivations : []
  const count = list.length
  const half = 14

  /** Un símbolo cuadrado centrado en el conductor. */
  const symbolBox = (x: number, y: number, size: number = half * 2): { x: number; y: number; width: number; height: number } => ({ x: x - size / 2, y: y - size / 2, width: size, height: size })

  const nodes: UnifilarNode[] = [
    {
      id: 'origin',
      role: 'origin',
      selectable: true,
      index: null,
      box: { x: UNIFILAR_LAYOUT.lgaX - 34, y: 30, width: 68, height: UNIFILAR_LAYOUT.busY - 30 },
    },
    {
      id: 'bus',
      role: 'bus',
      selectable: false,
      index: null,
      box: {
        x: UNIFILAR_LAYOUT.lgaX - 2,
        y: UNIFILAR_LAYOUT.busY - 6,
        width: Math.max(4, busEndX(count) - UNIFILAR_LAYOUT.lgaX + 4),
        height: 12,
      },
    },
  ]

  list.forEach((derivation, index) => {
    const x = columnX(index)
    const slots = derivationSlots(derivation)
    const derivationId = String(derivation?.id ?? index)

    if (!singleUser) {
      nodes.push({ id: `meter:${derivationId}`, role: 'meter', selectable: false, index, derivationId, box: symbolBox(x, slots.meterY) })
    }
    nodes.push({ id: `protection:${derivationId}`, role: 'protection', selectable: true, index, derivationId, box: symbolBox(x, slots.inY) })
    nodes.push({
      id: `rcd:${derivationId}`,
      role: 'rcd',
      selectable: false,
      index,
      derivationId,
      box: symbolBox(x, slots.rcdY, Math.max(half * 2, (slots.devices - 1) * 48 + half * 2)),
    })
    nodes.push({
      id: `load:${derivationId}`,
      role: 'load',
      selectable: true,
      index,
      derivationId,
      box: { x: x - 40, y: slots.loadY - half, width: 80, height: half * 2 },
    })
  })

  return {
    singleUser,
    width: diagramWidth(count),
    height: UNIFILAR_LAYOUT.height,
    bus: { x1: UNIFILAR_LAYOUT.lgaX, y1: UNIFILAR_LAYOUT.busY, x2: busEndX(count), y2: UNIFILAR_LAYOUT.busY },
    nodes,
  }
}

/**
 * Zoom de la lámina.
 *
 * La lámina no se encoge por debajo del tamaño natural: a 100 % ya se lee y el
 * desplazamiento horizontal existe para lo que no entra. El zoom sirve para
 * inspeccionar un cuadro grande, así que solo amplía.
 */
export const UNIFILAR_ZOOM = Object.freeze({ min: 1, max: 3, step: 0.25 })

/**
 * Nivel de zoom siguiente, redondeado al escalón para no arrastrar el error del
 * punto flotante (1,5 + 0,25 × 3 no da exactamente 2,25).
 *
 * @param {number} current nivel actual
 * @param {number} delta escalones a sumar (negativo aleja)
 * @returns {number}
 */
export function stepZoom(current: number, delta = 1): number {
  const { min, max, step } = UNIFILAR_ZOOM
  const base = Number.isFinite(current) ? current : min
  const steps = Number.isFinite(delta) ? Math.trunc(delta) : 0
  const next = Math.round((base + steps * step) / step) * step
  return Math.min(max, Math.max(min, Number(next.toFixed(2))))
}

/** Tokens que el dibujo usa en línea y que un SVG suelto tiene que llevar escritos. */
const SVG_BASE_TOKENS = ['--paper', '--ink', '--ink-subtle', '--ink-muted', '--ink-faint', '--brand', '--danger']

/**
 * Nombres de las variables CSS que la lámina pinta en línea.
 *
 * Un `<svg>` exportado no hereda la hoja de estilos de la aplicación, así que
 * `fill: var(--ink)` se resolvería a nada. El export escribe el valor resuelto
 * de cada token en el propio archivo; esta lista es la única fuente de cuáles
 * hacen falta, y sale de los tipos de derivación para no quedar corta cuando se
 * agregue uno.
 *
 * @returns {string[]}
 */
export function unifilarSvgTokenNames(): string[] {
  const fromKinds = Object.values(UNIFILAR_KINDS).flatMap(kind => [kind.line, kind.ink])
    .map(value => String(value).replace(/^var\(/, '').replace(/\)$/, ''))
  return [...new Set([...SVG_BASE_TOKENS, ...fromKinds])]
}

/**
 * Bloque `<style>` con los tokens resueltos, para anteponer al SVG exportado.
 *
 * @param {Record<string, string | undefined | null>} values valor de cada token
 * @returns {string} bloque listo para insertar, o cadena vacía si no hay valores
 */
export function svgStyleBlock(values: Record<string, string | null | undefined> | null | undefined): string {
  const declarations = Object.entries(values ?? {})
    .filter(([name, value]) => /^--[\w-]+$/.test(name) && typeof value === 'string' && value.trim() !== '')
    .map(([name, value]) => `${name}:${String(value).replace(/[<>{};]/g, '').trim()}`)
    .join(';')
  return declarations === '' ? '' : `<style>:root,svg{${declarations}}</style>`
}

/**
 * Cuántos avisos lleva cada nodo de la escena.
 *
 * El motor de líneas emite cada aviso con el `elementId` de la línea que lo
 * causó —`'origin'` para la LGA y el id de la derivación para cada DI—, así que
 * la lámina puede marcar el nodo culpable sin adivinar por el texto. Un aviso
 * de una derivación marca sus dos nodos inspeccionables, protección y receptor:
 * el técnico llega al problema por cualquiera de los dos.
 *
 * Un aviso sin `elementId`, o de un elemento que no está en la escena, no se
 * pinta: mejor una marca de menos que una en el sitio equivocado.
 *
 * @param {{ nodes: Array<{ id: string, role: string, derivationId?: string }> }} scene
 * @param {Array<{ elementId?: string }>} issues
 * @returns {Record<string, number>} cantidad de avisos por id de nodo
 */
export function unifilarIssueCounts(
  scene: { nodes?: ReadonlyArray<{ id: string; role?: string; derivationId?: string }> } | null | undefined,
  issues: ReadonlyArray<{ elementId?: string } | null | undefined> = [],
): Record<string, number> {
  const counts: Record<string, number> = {}
  const ids = new Set((scene?.nodes ?? []).map(node => node.id))

  const bump = (id: string) => {
    if (!ids.has(id)) return
    counts[id] = (counts[id] ?? 0) + 1
  }

  for (const item of Array.isArray(issues) ? issues : []) {
    const elementId = item?.elementId
    if (typeof elementId !== 'string' || elementId === '') continue
    if (elementId === 'origin') bump('origin')
    else {
      bump(`protection:${elementId}`)
      bump(`load:${elementId}`)
    }
  }

  return counts
}
