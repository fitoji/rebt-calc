/**
 * La memoria ELEC-3 en `.xlsx` (planilla de cálculo OOXML), a partir del mismo
 * documento que pinta la vista, que escribe el `.doc` y que exporta el PDF.
 *
 * No rearma datos ni recalcula: recibe el `Elec3Document` ya construido y el
 * diccionario de rótulos, y lo dispone en dos hojas con las mismas columnas y
 * los mismos rótulos que el impreso `G146NSIN-157-00`. Lo que la app no conoce
 * se escribe con un guion, igual que en las otras dos descargas.
 *
 * Las celdas que son pura aritmética viajan como **fórmula viva**, referenciando
 * celdas de este mismo libro: el momento eléctrico (`potencia × longitud`), la
 * caída total de cada circuito (su parcial más la de la derivación individual) y
 * la potencia máxima admisible de la hoja 2 (`IGA × 230 / 1000`). Las celdas que
 * son consulta de tabla o decisión normativa —sección, calibre del PIA, carga
 * simultánea, canalizaciones, aislamiento, neutro y protección— se escriben como
 * valor: una fórmula ahí produciría un libro que no coincide con la memoria
 * firmable.
 *
 * Toda fórmula lleva además cacheado el número que imprime el documento, y sólo
 * se escribe cuando su resultado coincide con él: una fórmula nunca cambia el
 * número. Cuando no coincide —un documento heredado o escrito a mano— la celda
 * guarda el valor.
 */
import * as XLSX from 'xlsx'

import { ELEC3_COLUMNS, ELEC3_HEADER_GROUPS } from './elec3.mjs'
import { sheet2DifferentialRows, sheet2Rows } from './elec3-doc.mjs'

/** El pendiente del impreso: el guion que nunca se escribe como número. */
const PENDING = '—'

/** Los nombres de las dos hojas, como los rotula el impreso. */
const SHEET_NAMES = { lines: 'ELEC-3', administrative: 'ELEC-3 hoja 2' }

/** Fila 1-based en la que arrancan las líneas: la 1 es el título y las 2 y 3 las cabeceras. */
const FIRST_DATA_ROW = 4

/** La tensión de la fórmula de la potencia máxima admisible, en V. */
const HOUSING_VOLTAGE = 230

/** Anchos de la hoja 2: los rótulos y los valores, y las cuatro columnas del diferencial. */
const SHEET2_WIDTHS = [420, 320, 130, 150]

/** Ancho de carácter de una columna, desde el ancho en píxeles del modelo. */
function characterWidth(pixelWidth) {
  return Math.round((pixelWidth / 7) * 100) / 100
}

/**
 * El formato de un número, como lo imprime el documento: entero sin decimales,
 * y hasta dos decimales cuando los tiene. Excel lo pinta con el separador de su
 * configuración regional, igual que el impreso en castellano.
 */
function numberFormat(value) {
  return Number.isInteger(value) ? '#,##0' : '#,##0.##'
}

/**
 * Una celda con el valor del documento: el número tal cual —numérico, con su
 * formato—, el texto recortado, o el guion cuando no hay dato. Nunca un cero
 * inventado.
 * @param {unknown} value
 */
function valueCell(value) {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return { t: 'n', v: value, z: numberFormat(value) }
  }
  if (value === null || value === undefined) return { t: 's', v: PENDING }
  const trimmed = String(value).trim()
  return trimmed === '' ? { t: 's', v: PENDING } : { t: 's', v: trimmed }
}

/** Dos números que el impreso pinta iguales: la comparación es a su precisión. */
function sameNumber(a, b) {
  return Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(a), Math.abs(b))
}

/**
 * Una celda que es aritmética. Si la fórmula reproduce el número que imprime el
 * documento, viaja como fórmula con ese valor cacheado; si no, viaja el valor y
 * la fórmula no se escribe.
 *
 * @param {string} formula fórmula de esta hoja, sin el «=»
 * @param {number | null} computed resultado de la aritmética, si sus operandos existen
 * @param {number | null} printed el número que imprime el documento
 */
function arithmeticCell(formula, computed, printed) {
  if (printed == null || computed == null || !sameNumber(printed, computed)) return valueCell(printed)
  return { t: 'n', v: printed, f: formula, z: numberFormat(printed) }
}

/** La dirección absoluta de una celda, con la fila 1-based. */
function address(row, column) {
  return XLSX.utils.encode_cell({ r: row - 1, c: column })
}

/** Un número de la fila, si lo trae. */
function number(value) {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

/**
 * La hoja 1: el título, las dos filas de cabecera con sus grupos y una fila por
 * línea del documento, en el orden y con los anchos de `ELEC3_COLUMNS`.
 *
 * @param {{ files: Array<Record<string, any>> }} document
 * @param {Record<string, any>} text
 * @param {string | null} label
 */
function linesSheet(document, text, label) {
  const width = ELEC3_COLUMNS.length
  /** @type {Record<string, any>} */
  const sheet = {}
  /** @type {Array<{ s: { r: number, c: number }, e: { r: number, c: number } }>} */
  const merges = []

  sheet[address(1, 0)] = { t: 's', v: `${text.modelTitle}${label ? ` · ${label}` : ''}` }
  merges.push({ s: { r: 0, c: 0 }, e: { r: 0, c: width - 1 } })

  // Las dos cabeceras del impreso: la primera con los grupos —uno por columna, y
  // los que agrupan varias con una fusión—, la segunda con los rótulos de las
  // columnas agrupadas.
  let column = 0
  for (const group of ELEC3_HEADER_GROUPS) {
    const spans = group.keys.length
    sheet[address(2, column)] = { t: 's', v: String(text.groups[group.key]) }
    if (spans > 1) {
      merges.push({ s: { r: 1, c: column }, e: { r: 1, c: column + spans - 1 } })
      group.keys.forEach((key, offset) => {
        sheet[address(3, column + offset)] = { t: 's', v: String(text.columns[key] ?? key) }
      })
    }
    column += spans
  }

  const indexOf = key => ELEC3_COLUMNS.findIndex(column => column.key === key)
  const potencia = indexOf('potencia')
  const longitud = indexOf('longitud')
  const moment = indexOf('moment')
  const parcial = indexOf('caigudaParcial')
  const total = indexOf('caigudaTotal')
  // La fila de la derivación individual es el tramo aguas arriba de los circuitos.
  const diRow = FIRST_DATA_ROW

  document.files.forEach((row, index) => {
    const line = FIRST_DATA_ROW + index
    ELEC3_COLUMNS.forEach((column, position) => {
      if (column.key === 'moment') {
        const operands = number(row.potencia) == null || number(row.longitud) == null ? null : row.potencia * row.longitud
        sheet[address(line, position)] = arithmeticCell(`${address(line, potencia)}*${address(line, longitud)}`, operands, number(row.moment))
        return
      }
      if (column.key === 'caigudaTotal' && index > 0) {
        const diDrop = number(document.files[0]?.caigudaParcial)
        const operands = number(row.caigudaParcial) == null || diDrop == null ? null : row.caigudaParcial + diDrop
        sheet[address(line, position)] = arithmeticCell(`${address(line, parcial)}+${address(diRow, parcial)}`, operands, number(row.caigudaTotal))
        return
      }
      sheet[address(line, position)] = valueCell(row[column.key])
    })
  })

  // La última columna y la última fila escritas: la tabla completa del modelo,
  // aunque alguna fila acabe con celdas pendientes.
  sheet['!ref'] = `A1:${address(FIRST_DATA_ROW + document.files.length - 1, width - 1)}`
  sheet['!merges'] = merges
  sheet['!cols'] = ELEC3_COLUMNS.map(column => ({ wch: characterWidth(column.width) }))
  return sheet
}

/**
 * La hoja 2: la cabecera, las filas etiqueta-valor de los datos administrativos y
 * las tres filas de interruptor diferencial, en el orden del impreso. Las filas
 * salen de `sheet2Rows`, la misma fuente que el `.doc`.
 *
 * @param {Record<string, any> | null | undefined} administrative
 * @param {Record<string, any>} text
 */
function administrativeSheet(administrative, text) {
  /** @type {Record<string, any>} */
  const sheet = {}

  sheet[address(1, 0)] = { t: 's', v: String(text.sheet2.heading) }
  sheet[address(2, 0)] = { t: 's', v: String(text.sheet2.formCode) }

  const rows = sheet2Rows(administrative, text)
  const rowOf = label => FIRST_DATA_ROW + rows.findIndex(([candidate]) => candidate === label)
  const powerRow = rowOf(text.sheet2.fields.potenciaMax)
  const igaRow = rowOf(text.sheet2.fields.iga)

  rows.forEach(([label, value], index) => {
    const line = FIRST_DATA_ROW + index
    sheet[address(line, 0)] = { t: 's', v: String(label) }
    if (line === powerRow) {
      const iga = number(administrative?.igaA)
      const operands = iga == null ? null : (iga * HOUSING_VOLTAGE) / 1000
      sheet[address(line, 1)] = arithmeticCell(
        `${address(igaRow, 1)}*${HOUSING_VOLTAGE}/1000`,
        operands,
        number(administrative?.potenciaMaximaAdmisibleKw),
      )
      return
    }
    sheet[address(line, 1)] = valueCell(value)
  })

  const differentialHeader = FIRST_DATA_ROW + rows.length + 1
  const differentialLabels = [
    text.sheet2.differential.circuito,
    text.sheet2.differential.nombre,
    text.sheet2.differential.inA,
    text.sheet2.differential.sensibilidadMa,
  ]
  differentialLabels.forEach((label, position) => {
    sheet[address(differentialHeader, position)] = { t: 's', v: String(label) }
  })

  const differentials = sheet2DifferentialRows(administrative)
  differentials.forEach((row, index) => {
    const line = differentialHeader + 1 + index
    ;['circuito', 'nombre', 'inA', 'sensibilidadMa'].forEach((key, position) => {
      sheet[address(line, position)] = valueCell(row?.[key])
    })
  })

  sheet['!ref'] = `A1:${address(differentialHeader + differentials.length, 3)}`
  sheet['!cols'] = SHEET2_WIDTHS.map(width => ({ wch: characterWidth(width) }))
  return sheet
}

/**
 * Los bytes del `.xlsx` de una vivienda: la hoja 1 con la tabla de líneas y la
 * hoja 2 con los datos administrativos, las dos del impreso.
 *
 * @param {{ document: Record<string, any>, text: Record<string, any>, dwellingLabel?: string | null }} input
 * @returns {Uint8Array}
 */
export function buildElec3Xlsx({ document, text, dwellingLabel }) {
  if (document == null) throw new Error('La planilla necesita el documento de la vivienda.')

  const rawLabel = typeof dwellingLabel === 'string' ? dwellingLabel.trim() : ''
  const label = rawLabel === '' ? null : rawLabel

  const workbook = {
    SheetNames: [SHEET_NAMES.lines, SHEET_NAMES.administrative],
    Sheets: {
      [SHEET_NAMES.lines]: linesSheet(document, text, label),
      [SHEET_NAMES.administrative]: administrativeSheet(document.administrative, text),
    },
  }

  return new Uint8Array(XLSX.write(workbook, { type: 'array', bookType: 'xlsx' }))
}

/**
 * El nombre del archivo descargado. Sin vivienda se queda en «ELEC-3.xlsx»; con
 * vivienda, la nombra como el `.doc` y el PDF de la misma memoria.
 * @param {string | null | undefined} label
 */
export function elec3XlsxFileName(label) {
  const trimmed = typeof label === 'string' ? label.trim() : ''
  return trimmed === '' ? 'ELEC-3.xlsx' : `ELEC-3 ${trimmed}.xlsx`
}
