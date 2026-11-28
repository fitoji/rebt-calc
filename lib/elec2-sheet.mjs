/**
 * Disposición del modelo ELEC-2 (esquema unifilar) a partir del documento ELEC-3
 * de una vivienda.
 *
 * El impreso no se redibuja acá: este módulo solo calcula qué se escribe en cada
 * hueco de la plantilla `public/elec2_esquema_unifilar_v3.svg` y en qué coordenada
 * del mismo `viewBox`. La plantilla sigue siendo el archivo que se mantiene a
 * mano; si cambia, cambian estas constantes y nada más.
 *
 * Geometría tomada del propio SVG:
 *  - doce columnas de circuito, de `C — D` a `Y — Z`;
 *  - las bandas verticales las delimitan los corchetes del margen izquierdo;
 *  - dos tiros de diferencial (`x = 517` y `x = 1150`) y el tronco en `x = 833,7`.
 *
 * Regla del proyecto: lo que la app no calcula se deja en `null` y la hoja lo
 * imprime pendiente. Nunca se estima.
 */

/** Coordenadas x de las doce columnas de circuito de la plantilla, en orden. */
export const ELEC2_CIRCUIT_X = [224.0, 334.7, 445.5, 556.2, 666.9, 777.6, 888.4, 999.1, 1109.8, 1220.5, 1331.3, 1442.0]

/** Tronco vertical: la alimentación baja del cuadro de protecciones al IGA. */
export const ELEC2_TRUNK_X = 833.7

/** Los dos tiros que la plantilla ya dibuja para las ramas de diferencial. */
const TEMPLATE_RISERS = [517, 1150]

/**
 * Bandas verticales del impreso, delimitadas por los corchetes del margen.
 * `line` es la coordenada donde se escribe el valor.
 */
export const ELEC2_BANDS = {
  potencia: { top: 67, bottom: 204, line: 150 },
  receptores: { top: 216, bottom: 557, line: 300 },
  seccions: { top: 570, bottom: 838, line: 690 },
  pia: { top: 848, bottom: 1009, line: 940 },
  diferencials: { top: 1023, bottom: 1207, line: 1130 },
  iga: { top: 1266, bottom: 1439 },
  icp: { top: 1459, bottom: 1587 },
  comptadors: { top: 1603, bottom: 1731 },
}

const number = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 2 })

/** Un número con el formato del impreso, o `null` si la hoja no lo tiene. */
function fmt(value) {
  return typeof value === 'number' && Number.isFinite(value) ? number.format(value) : null
}

/**
 * La sección como la escribe la guía y los ELEC-2 rellenos: dos conductores (fase
 * y neutro) por su sección, más la del conductor de protección, con la T final.
 * `2x2,5+2,5T`.
 */
function sectionText(row) {
  const fase = fmt(row?.seccio)
  if (fase == null) return null
  const tierra = fmt(row?.proteccio) ?? '—'
  return `2x${fase}+${tierra}T`
}

/**
 * Las ramas de diferencial, una por dispositivo. Con uno solo se usa el tronco
 * central; con dos, los tiros que la plantilla ya trae dibujados. A partir de
 * tres se reparten en el ancho del cuadro.
 *
 * @param {number} count
 * @returns {number[]} coordenadas x de cada rama
 */
export function branchXs(count) {
  if (count <= 0) return []
  if (count === 1) return [ELEC2_TRUNK_X]
  if (count === 2) return TEMPLATE_RISERS
  const min = 320
  const max = 1340
  return Array.from({ length: count }, (_, index) => Math.round(min + (max - min) * (index / (count - 1))))
}

/**
 * El rótulo de un diferencial: calibre y sensibilidad. El calibre queda pendiente
 * cuando la app no elige la denominación comercial.
 *
 * @param {{ inA?: number | null, sensibilidadMa?: number | null }} differential
 */
function differentialLabel(differential) {
  const sensitivity = fmt(differential?.sensibilidadMa)
  if (sensitivity == null) return null
  const rating = fmt(differential?.inA)
  return rating == null ? `—/${sensitivity}` : `${rating}/${sensitivity}`
}

/**
 * Arma la hoja ELEC-2 desde el documento ELEC-3 de una vivienda.
 *
 * @param {import('./elec3.mjs').Elec3Document | null} document
 * @returns {{
 *   di: { potenciaKw: number | null, seccion: number | null, intensidadA: number | null, cable: string | null, seccionTexto: string | null },
 *   circuits: Array<{ x: number, potenciaKw: number | null, code: string | null, name: string | null, seccion: string | null, piaA: number | null }>,
 *   igaA: number | null,
 *   icpA: number | null,
 *   surge: { present: boolean, label: string | null },
 *   header: { emplazamiento: string | null, tensionV: number | null, seccionDi: string | null },
 *   differentials: Array<{ x: number, label: string | null, circuits: string | null }>,
 * } | null}
 */
export function buildElec2Sheet(document) {
  if (document == null || !Array.isArray(document.files) || document.files.length === 0) return null

  const [diRow, ...circuitRows] = document.files

  const circuits = ELEC2_CIRCUIT_X.map((x, index) => {
    const row = circuitRows[index] ?? null
    // El modelo guarda el tramo como «C1 · Iluminación»; el impreso escribe el
    // receptor solo en su columna, porque el código va en las letras del margen.
    const [code, ...rest] = String(row?.nom ?? '').split(' · ')
    return {
      x,
      potenciaKw: row?.potencia ?? null,
      code: row?.nom == null ? null : code,
      name: row?.nom == null ? null : rest.join(' · ') || null,
      seccion: sectionText(row),
      piaA: row?.intensitat ?? null,
    }
  })

  const differentials = document.administrative?.diferenciales ?? []
  const xs = branchXs(differentials.length)
  const emplazamiento = document.administrative?.emplazamiento ?? null
  const diSection = diRow?.seccio == null
    ? null
    : `2x${number.format(diRow.seccio)}+${diRow.proteccio == null ? '—' : number.format(diRow.proteccio)}T mm2`

  return {
    di: {
      potenciaKw: diRow?.potencia ?? null,
      seccion: diRow?.seccio ?? null,
      intensidadA: diRow?.intensitat ?? null,
      cable: diRow?.conductor ?? null,
      seccionTexto: diSection,
    },
    circuits,
    igaA: document.administrative?.igaA ?? null,
    icpA: document.elec2?.icpA ?? null,
    surge: {
      present: document.elec2?.surge?.present === true,
      label: document.elec2?.surge?.label ?? null,
    },
    // Lo que el cajetín del impreso pide y la app ya declara.
    header: {
      emplazamiento: [
        document.obra?.trim() || emplazamiento?.calle,
        emplazamiento?.numero,
        [emplazamiento?.piso, emplazamiento?.puerta].filter(Boolean).join(' '),
      ].filter(Boolean).join(', ') || null,
      tensionV: document.administrative?.tensionV ?? null,
      seccionDi: diSection,
    },
    differentials: differentials.map((differential, index) => ({
      x: xs[index],
      label: differentialLabel(differential),
      circuits: differential?.circuito ?? null,
    })),
  }
}
