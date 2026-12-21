/**
 * La memoria ELEC-3 en `.doc` (Word 97-2003 binario), a partir del mismo
 * documento que pinta la vista y que exporta `buildElec3Pdf`.
 *
 * No rearma datos ni recalcula: recibe el `Elec3Document` ya construido y el
 * diccionario de rótulos, y lo dispone en el formato del impreso oficial
 * `G146NSIN-157-00`: una sola sección A4 horizontal con los márgenes del
 * original, la tabla de la hoja 1 con sus 19 columnas y la hoja 2 con los datos
 * administrativos. Lo que la app no conoce se imprime con un guion, igual que en
 * pantalla: la memoria nunca estima una celda.
 *
 * El archivo lo escribe `doc-codec`, un escritor puro JavaScript del formato
 * binario (OLE/CFB + MS-DOC); no es un `.docx` renombrado ni un PDF.
 */
import { writeDocContent } from 'doc-codec'
import type { WritableDocContent } from 'doc-codec'

import { ELEC3_COLUMNS, ELEC3_HEADER_GROUPS, PENDING_CELLS } from './elec3.ts'
import type { Elec3Row } from './elec3.ts'
import type { Elec3Text } from './elec3-i18n.ts'
import { logoDataUrlFormat } from './logo-file.ts'

export type Elec3DocRow = Record<string, string | number | null | undefined>

export interface Elec3DocDifferential {
  circuito?: string | null
  nombre?: string | null
  inA?: number | null
  sensibilidadMa?: number | null
}

export interface Elec3DocEmplazamiento {
  calle?: string | null
  numero?: string | null
  piso?: string | null
  puerta?: string | null
  localidad?: string | null
  codigoPostal?: string | null
}

export interface Elec3DocAdministrative {
  titular?: string | null
  uso?: string | null
  emplazamiento?: Elec3DocEmplazamiento | null
  instalacion?: string | null
  distribuidora?: string | null
  resistenciaTierraOhm?: number | null
  superficieLocalM2?: number | null
  seccionDi?: number | null
  potenciaMaximaAdmisibleKw?: number | null
  tensionV?: number | null
  potenciaInstalarKw?: number | null
  igaA?: number | null
  diferenciales?: Elec3DocDifferential[]
}

export interface Elec3DocDocument {
  obra?: string | null
  data?: string | null
  totalKw?: number | null
  num?: string | null
  ip?: string | null
  files: Elec3DocRow[]
  circuitsBeyondModel?: number
  administrative?: Elec3DocAdministrative | null
}

export interface Elec3DocInput {
  document: Elec3DocDocument | null
  text: Elec3Text
  dwellingLabel?: string | null
  /** Logo de la empresa instaladora como data URL. */
  logo?: string | null
  /** Por defecto el logo va incluido; el toggle del diálogo lo apaga. */
  includeLogo?: boolean
}

/** Un tramo de texto con el formato que entiende el escritor. */
export interface DocRun {
  text: string
  sizePt?: number
  bold?: boolean
  color?: { r: number; g: number; b: number }
}

export interface DocParagraph {
  kind: 'paragraph'
  runs: DocRun[]
  spacingAfterPt?: number
  spacingBeforePt?: number
}

export interface DocBorderSide {
  color: { r: number; g: number; b: number }
  widthPt: number
  style: string
}

export interface DocBorders {
  top: DocBorderSide
  right: DocBorderSide
  bottom: DocBorderSide
  left: DocBorderSide
}

export interface DocCell {
  blocks: DocParagraph[]
  borders?: DocBorders
  colSpan?: number
}

export interface DocTableRow {
  cells: DocCell[]
}

export interface DocTable {
  kind: 'table'
  columns: Array<{ widthPt: number }>
  rows: DocTableRow[]
}

export interface DocImage {
  kind: 'image'
  format: 'png' | 'jpeg'
  base64: string
  widthPt: number
  heightPt: number
  altText?: string
}

export type DocBlock = DocParagraph | DocTable | DocImage | { kind: 'pageBreak' }

/** Valor de una fila etiqueta-valor de la hoja 2. */
export type Sheet2Value = string | number | null | undefined

type TextGroupKey = keyof Elec3Text['groups']
type TextColumnKey = keyof Elec3Text['columns']

/** A4 horizontal y márgenes medidos sobre `public/MemoriaTecnicaELEC3.doc`. */
const PAGE_SIZE = { widthPt: 841.9, heightPt: 595.3 }
const MARGINS = { topPt: 63.8, rightPt: 36, bottomPt: 36, leftPt: 36 }

/** Ancho útil de la caja de texto, en puntos: 841,9 menos los dos márgenes. */
const CONTENT_WIDTH = PAGE_SIZE.widthPt - MARGINS.leftPt - MARGINS.rightPt

const FAINT = { r: 110, g: 110, b: 110 }
// Negro de la paleta fija: con un color exacto fuera de paleta el formato suma
// bytes por celda y la fila de 19 columnas ya no entra en un registro de 512.
const LINE = { color: { r: 0, g: 0, b: 0 }, widthPt: 0.5, style: 'solid' }
const CELL_BORDERS = { top: LINE, right: LINE, bottom: LINE, left: LINE }

/** Filas de interruptor diferencial del impreso. */
const MODEL_DIFFERENTIAL_ROWS = 3

/**
 * Peso relativo de cada columna de la hoja 1, en el orden del modelo. El ancho
 * final se reparte hasta llenar el ancho útil; la columna TRAM es la más ancha,
 * como en el impreso.
 */
const COLUMN_WEIGHTS: Partial<Record<keyof Elec3Row, number>> = {
  nom: 3.2,
  simultaneitat: 1.5,
  potencia: 1.4,
  cosPhi: 1.0,
  intensitat: 1.3,
  seccio: 1.7,
  longitud: 1.0,
  moment: 1.9,
  caigudaParcial: 1.6,
  caigudaTotal: 1.4,
  conductor: 1.5,
  tensio: 1.7,
  senseTub: 1.5,
  tubEncastrat: 1.3,
  tubSenseEncastrar: 1.4,
  enterratProfunditat: 1.6,
  aillament: 1.4,
  neutre: 1.3,
  proteccio: 1.3,
}

const number = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 2 })

/** Tamaño máximo del logo en la cabecera del Word, en puntos. */
const WORD_LOGO_MAX_WIDTH_PT = 120
const WORD_LOGO_MAX_HEIGHT_PT = 48

function base64Bytes(base64: string): Uint8Array | null {
  try {
    const binary = atob(base64)
    const bytes = new Uint8Array(binary.length)
    for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index)
    return bytes
  } catch {
    return null
  }
}

function pngSize(bytes: Uint8Array): { width: number; height: number } | null {
  const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
  if (bytes.length < 24 || !signature.every((value, index) => bytes[index] === value)) return null
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  return { width: view.getUint32(16), height: view.getUint32(20) }
}

function jpegSize(bytes: Uint8Array): { width: number; height: number } | null {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null
  let offset = 2
  while (offset + 3 < bytes.length) {
    if (bytes[offset] !== 0xff) {
      offset += 1
      continue
    }
    const marker = bytes[offset + 1]
    if (marker === 0xff) {
      offset += 1
      continue
    }
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      offset += 2
      continue
    }
    if (offset + 4 > bytes.length) break
    const length = (bytes[offset + 2] << 8) | bytes[offset + 3]
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      if (offset + 9 > bytes.length) return null
      const height = (bytes[offset + 5] << 8) | bytes[offset + 6]
      const width = (bytes[offset + 7] << 8) | bytes[offset + 8]
      return { width, height }
    }
    if (length < 2) return null
    offset += 2 + length
  }
  return null
}

/**
 * El logo como imagen inline del `.doc`. doc-codec solo escribe PNG y JPEG
 * (WebP queda fuera del Word; el PDF y la vista sí lo admiten). Si el data URL
 * no se puede decodificar, el documento sigue sin logo en vez de fallar.
 */
function logoImageBlock(logo: string | null | undefined, includeLogo: boolean | undefined): DocImage | null {
  if (includeLogo === false || typeof logo !== 'string' || logo.trim() === '') return null
  const format = logoDataUrlFormat(logo)
  if (format !== 'PNG' && format !== 'JPEG') return null
  const match = /^data:image\/[^;]+;base64,(.+)$/i.exec(logo.trim())
  if (!match) return null
  const base64 = match[1].replace(/\s+/g, '')
  const bytes = base64Bytes(base64)
  if (bytes == null || bytes.length === 0) return null
  const size = format === 'PNG' ? pngSize(bytes) : jpegSize(bytes)
  let widthPt = WORD_LOGO_MAX_WIDTH_PT
  let heightPt = WORD_LOGO_MAX_HEIGHT_PT
  if (size && size.width > 0 && size.height > 0) {
    const ratio = Math.min(WORD_LOGO_MAX_WIDTH_PT / size.width, WORD_LOGO_MAX_HEIGHT_PT / size.height)
    widthPt = Math.max(1, size.width * ratio)
    heightPt = Math.max(1, size.height * ratio)
  }
  return {
    kind: 'image',
    format: format === 'PNG' ? 'png' : 'jpeg',
    base64,
    widthPt,
    heightPt,
    altText: 'Logo de la empresa instaladora',
  }
}

/**
 * El texto de una celda: el número con el formato del proyecto, el texto tal
 * cual, o un guion cuando no hay dato. Nunca se inventa un cero.
 */
function cellText(value: unknown): string {
  if (value === null || value === undefined) return '—'
  if (typeof value === 'number') return Number.isFinite(value) ? number.format(value) : '—'
  const trimmed = String(value).trim()
  return trimmed === '' ? '—' : trimmed
}

function run(text: string, options: Omit<DocRun, 'text'> = {}): DocRun {
  return { text, ...options }
}

function paragraph(runs: DocRun[], options: Omit<DocParagraph, 'kind' | 'runs'> = {}): DocParagraph {
  return { kind: 'paragraph', runs, ...options }
}

function cell(blocks: DocParagraph[], extra: Omit<DocCell, 'blocks' | 'borders'> = {}): DocCell {
  return { blocks, borders: CELL_BORDERS, ...extra }
}

/** Un ancho por columna, proporcional a su peso y al ancho útil. */
function columnWidths(): Array<{ widthPt: number }> {
  const total = ELEC3_COLUMNS.reduce((sum, column) => sum + (COLUMN_WEIGHTS[column.key] ?? 1), 0)
  return ELEC3_COLUMNS.map(column => ({ widthPt: Math.round(((COLUMN_WEIGHTS[column.key] ?? 1) / total) * CONTENT_WIDTH * 10) / 10 }))
}

/**
 * Las dos filas de cabecera del impreso. La primera lleva los grupos; los que
 * agrupan más de una columna usan `colSpan`. El escritor del formato no
 * escribe fusiones verticales, así que cada columna suelta recibe su rótulo en
 * la primera fila y una celda vacía en la segunda.
 */
function headerRows(text: Elec3Text): DocTableRow[] {
  // Cada fila cubre las 19 columnas de la rejilla: los grupos que abarcan más
  // de una columna llevan su ancla con `colSpan` y las celdas cubiertas vacías.
  const groups = ELEC3_HEADER_GROUPS.flatMap(group => (
    group.keys.length > 1
      ? [
          cell([paragraph([run(text.groups[group.key as TextGroupKey], { bold: true, sizePt: 6.5 })])], { colSpan: group.keys.length }),
          ...Array.from({ length: group.keys.length - 1 }, () => cell([])),
        ]
      : [cell([paragraph([run(text.groups[group.key as TextGroupKey], { bold: true, sizePt: 6.5 })])])]
  ))
  const subheaders = ELEC3_HEADER_GROUPS.flatMap(group => (
    group.keys.length > 1
      ? group.keys.map(key => cell([paragraph([run(text.columns[key as TextColumnKey], { bold: true, sizePt: 6 })])]))
      : [cell([])]
  ))
  return [
    { cells: groups },
    { cells: subheaders },
  ]
}

/**
 * La tabla de la hoja 1: una fila por derivación o circuito, con las 19 celdas
 * del modelo en su orden.
 */
function sheet1Table(document: Elec3DocDocument, text: Elec3Text): DocTable {
  const rows = document.files.map(row => ({
    cells: ELEC3_COLUMNS.map(column => cell([
      paragraph([run(cellText(row[column.key]), { sizePt: 7, ...(column.key === 'nom' ? { bold: true } : {}) })]),
    ])),
  }))
  return {
    kind: 'table',
    columns: columnWidths(),
    rows: [...headerRows(text), ...rows],
  }
}

/**
 * La hoja 1 completa del impreso: cabecera, tabla, observaciones y pie.
 */
function sheet1(document: Elec3DocDocument, text: Elec3Text, label: string | null): DocBlock[] {
  const blocks: DocBlock[] = [
    paragraph([run(text.modelTitle, { sizePt: 10, bold: true })], { spacingAfterPt: 2 }),
    paragraph([run(`${text.heading}${label ? ` · ${label}` : ''}`, { sizePt: 15, bold: true })], { spacingAfterPt: 6 }),
  ]

  const meta = [
    `Obra: ${cellText(document.obra)}`,
    `Fecha: ${cellText(document.data)}`,
    `Potencia total: ${document.totalKw == null ? '—' : `${cellText(document.totalKw)} kW`}`,
    `${text.num} ${cellText(document.num)}`,
  ]
  blocks.push(paragraph([run(meta.join('   ·   '), { sizePt: 9 })], { spacingAfterPt: 8 }))

  blocks.push(sheet1Table(document, text))

  blocks.push(paragraph([run(text.observacions, { sizePt: 8.5, bold: true })], { spacingBeforePt: 8 }))
  blocks.push(paragraph([run(`${text.ip} ${cellText(document.ip)}`, { sizePt: 8.5 })]))

  // Las celdas pendientes se listan igual que en la vista: el documento no
  // estima ninguna y lo dice.
  const pending = document.files.length === 0
    ? []
    : PENDING_CELLS.filter(item => document.files.every(row => row[item.key] == null))
  if (document.files.length > 0) {
    blocks.push(paragraph([
      run(
        pending.length === 0
          ? text.noPending
          : text.pending.replace('{labels}', pending.map(item => item.label).join(', ')),
        { sizePt: 7.5, color: FAINT },
      ),
    ]))
  }

  const beyond = document.circuitsBeyondModel ?? 0
  if (beyond > 0) {
    blocks.push(paragraph([
      run(beyond === 1 ? text.beyondOne : text.beyondMany.replace('{count}', String(beyond)), { sizePt: 7.5, color: FAINT }),
    ]))
  }
  blocks.push(paragraph([run(text.footer, { sizePt: 7, color: FAINT })], { spacingBeforePt: 6 }))
  return blocks
}

/**
 * Las filas etiqueta-valor de la hoja 2, en el orden del impreso. Es la única
 * fuente de esa hoja: la consumen este `.doc`, el `.xlsx` y, por su orden, la
 * vista del diálogo. Lo que la app no declara viaja como `null` y se imprime
 * con guion.
 */
export function sheet2Rows(administrative: Elec3DocAdministrative | null | undefined, text: Elec3Text): Array<[string, Sheet2Value]> {
  const fields = text.sheet2.fields
  const emplazamiento: Elec3DocEmplazamiento = administrative?.emplazamiento ?? {}

  return [
    [fields.titular, administrative?.titular],
    [fields.us, administrative?.uso],
    [fields.carrer, emplazamiento.calle],
    [fields.numero, emplazamiento.numero],
    [fields.pis, emplazamiento.piso],
    [fields.porta, emplazamiento.puerta],
    [fields.localitat, emplazamiento.localidad],
    [fields.codiPostal, emplazamiento.codigoPostal],
    [fields.modalitat, administrative?.instalacion],
    [fields.distribuidora, administrative?.distribuidora],
    [fields.terra, administrative?.resistenciaTierraOhm],
    [fields.superficie, administrative?.superficieLocalM2],
    [fields.seccioDi, administrative?.seccionDi],
    [fields.potenciaMax, administrative?.potenciaMaximaAdmisibleKw],
    [fields.tensio, administrative?.tensionV],
    [fields.potenciaInstalar, administrative?.potenciaInstalarKw],
    [fields.iga, administrative?.igaA],
  ]
}

/**
 * Las tres filas de interruptor diferencial del impreso, en su orden. Las que la
 * app no declara llegan a `null`: la hoja las imprime pendientes, no las omite.
 */
export function sheet2DifferentialRows(administrative: Elec3DocAdministrative | null | undefined): Array<Elec3DocDifferential | null> {
  return Array.from(
    { length: MODEL_DIFFERENTIAL_ROWS },
    (_, index) => administrative?.diferenciales?.[index] ?? null,
  )
}

/**
 * La hoja 2: los datos administrativos y las tres filas de diferencial, en el
 * orden del impreso. Lo que la app no declara sale con guion.
 */
function sheet2(administrative: Elec3DocAdministrative | null | undefined, text: Elec3Text): DocBlock[] {
  const sheet = text.sheet2
  const differentials = sheet2DifferentialRows(administrative)

  const rows = sheet2Rows(administrative, text).map(([label, value]) => ({
    cells: [
      cell([paragraph([run(String(label), { sizePt: 8, bold: true })])]),
      cell([paragraph([run(cellText(value), { sizePt: 8 })])]),
    ],
  }))

  const differentialHeader = {
    cells: [
      sheet.differential.circuito,
      sheet.differential.nombre,
      sheet.differential.inA,
      sheet.differential.sensibilidadMa,
    ].map(label => cell([paragraph([run(String(label), { sizePt: 7.5, bold: true })])])),
  }
  const differentialRows = differentials.map(row => ({
    cells: [
      cell([paragraph([run(cellText(row?.circuito), { sizePt: 7.5 })])]),
      cell([paragraph([run(cellText(row?.nombre), { sizePt: 7.5 })])]),
      cell([paragraph([run(cellText(row?.inA), { sizePt: 7.5 })])]),
      cell([paragraph([run(cellText(row?.sensibilidadMa), { sizePt: 7.5 })])]),
    ],
  }))

  return [
    paragraph([run(sheet.heading, { sizePt: 13, bold: true })], { spacingAfterPt: 2 }),
    paragraph([run(sheet.formCode, { sizePt: 8, color: FAINT })], { spacingAfterPt: 8 }),
    { kind: 'table', columns: [{ widthPt: 240 }, { widthPt: CONTENT_WIDTH - 240 }], rows },
    { kind: 'table', columns: [{ widthPt: 240 }, { widthPt: 250 }, { widthPt: 110 }, { widthPt: CONTENT_WIDTH - 600 }], rows: [differentialHeader, ...differentialRows] },
    paragraph([run(sheet.differentialCaption, { sizePt: 7, color: FAINT })], { spacingBeforePt: 6 }),
    paragraph([run(sheet.nota, { sizePt: 7, color: FAINT })], { spacingBeforePt: 6 }),
  ]
}

/**
 * Los bytes del `.doc` de una vivienda: la hoja 1, un salto de página y la hoja
 * 2, dentro de una sola sección A4 horizontal como el impreso.
 */
export function buildElec3Doc({ document, text, dwellingLabel, logo, includeLogo }: Elec3DocInput): Uint8Array {
  if (document == null) throw new Error('La memoria necesita el documento de la vivienda.')

  const rawLabel = typeof dwellingLabel === 'string' ? dwellingLabel.trim() : ''
  const label = rawLabel === '' ? null : rawLabel
  const logoBlock = logoImageBlock(logo, includeLogo)

  const blocks: DocBlock[] = [
    ...(logoBlock ? [logoBlock] : []),
    ...sheet1(document, text, label),
    { kind: 'pageBreak' },
    ...sheet2(document.administrative, text),
  ]

  return writeDocContent({
    kind: 'wordprocessing',
    metadata: { title: `ELEC-3${label ? ` · ${label}` : ''}` },
    sections: [{
      pageSize: PAGE_SIZE,
      margins: MARGINS,
      blocks,
    }],
  } as unknown as WritableDocContent)
}

/**
 * El nombre del archivo descargado. Sin vivienda se queda en «ELEC-3.doc»; con
 * vivienda, la nombra como el PDF de la misma memoria.
 */
export function elec3DocFileName(label: string | null | undefined): string {
  const trimmed = typeof label === 'string' ? label.trim() : ''
  return trimmed === '' ? 'ELEC-3.doc' : `ELEC-3 ${trimmed}.doc`
}
