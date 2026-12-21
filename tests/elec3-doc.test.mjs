import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'

import { readDocContent } from 'doc-codec'

import { ELEC3_TEXT } from '../lib/elec3-i18n.ts'
import { buildElec3Doc, elec3DocFileName } from '../lib/elec3-doc.ts'

const PNG_LOGO = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
const PNG_BASE64 = PNG_LOGO.slice(PNG_LOGO.indexOf(',') + 1)

/** Un documento mínimo: la DI, un circuito y la hoja 2 declarada. */
function documentFor(overrides = {}) {
  return {
    obra: 'Carrer Major 1',
    data: '01/01/2026',
    totalKw: 5.75,
    lga: null,
    num: null,
    ip: null,
    files: [
      { id: 'di', nom: 'Derivación individual', cosPhi: 1, potencia: 5.75, simultaneitat: 100, intensitat: 25, seccio: 10, longitud: 20, moment: 115, caigudaParcial: 0.9, caigudaTotal: null, conductor: 'ES07Z1-K', tensio: '450/750 V', tubEncastrat: 32, neutre: 10, proteccio: 10 },
      { id: 'C1', nom: 'C1 · Iluminación', cosPhi: 1, potencia: 1.15, simultaneitat: null, intensitat: 10, seccio: 1.5, longitud: 12, moment: 13.8, caigudaParcial: 0.5, caigudaTotal: 1.4, conductor: null, tensio: null, tubEncastrat: 16, neutre: 1.5, proteccio: 1.5 },
    ],
    circuitsBeyondModel: 0,
    administrative: {
      titular: 'Titular de prueba',
      uso: 'Vivienda',
      emplazamiento: { calle: 'Carrer Major', numero: '1', piso: '2', puerta: '1', localidad: 'Barcelona', codigoPostal: '08001' },
      instalacion: 'Nueva',
      distribuidora: null,
      resistenciaTierraOhm: 20,
      superficieLocalM2: 90,
      seccionDi: 10,
      potenciaMaximaAdmisibleKw: 5.75,
      tensionV: 230,
      potenciaInstalarKw: 5.75,
      igaA: 25,
      diferenciales: [{ circuito: 'C1', nombre: 'Tipo A', inA: null, sensibilidadMa: 30 }],
    },
    ...overrides,
  }
}

/** Todo el texto del documento leído, en orden, para buscar dentro. */
function allText(blocks) {
  return blocks.map(block => {
    if (block.kind === 'paragraph') return block.runs.map(run => run.text).join('')
    if (block.kind === 'table') {
      return block.rows.map(row => row.cells.map(cell => allText(cell.blocks ?? [])).join(' ')).join(' ')
    }
    return ''
  }).join('\n')
}

test('la descarga es un .doc real con la cabecera OLE/CFB', () => {
  const bytes = buildElec3Doc({ document: documentFor(), text: ELEC3_TEXT.es, dwellingLabel: 'Vivienda 1' })

  assert.ok(bytes instanceof Uint8Array, 'devuelve bytes')
  assert.deepEqual([...bytes.slice(0, 8)], [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1], 'cabecera de un .doc Word 97-2003')
  assert.ok(bytes.byteLength > 10_000, 'un documento con tabla y dos hojas no son cuatro bytes')
})

test('respeta el tamaño de página y los márgenes del impreso oficial', () => {
  const doc = readDocContent(buildElec3Doc({ document: documentFor(), text: ELEC3_TEXT.es }))
  const section = doc.sections[0]

  assert.equal(doc.sections.length, 1, 'una sola sección, como el original')
  assert.ok(Math.abs(section.pageSize.widthPt - 841.9) < 1, 'A4 horizontal')
  assert.ok(Math.abs(section.pageSize.heightPt - 595.3) < 1, 'A4 horizontal')
  assert.ok(Math.abs(section.margins.topPt - 63.8) < 1, 'margen superior del original')
  assert.ok(Math.abs(section.margins.leftPt - 36) < 1, 'margen izquierdo del original')
})

test('la hoja 1 lleva las 19 columnas, las dos filas de cabecera y una fila por línea', () => {
  const doc = readDocContent(buildElec3Doc({ document: documentFor(), text: ELEC3_TEXT.es }))
  const table = doc.sections[0].blocks.find(block => block.kind === 'table')

  assert.ok(table, 'la hoja 1 tiene su tabla')
  assert.equal(table.columns.length, 19, 'las 19 columnas del modelo')
  assert.equal(table.rows.length, 2 + 2, 'dos filas de cabecera y una fila por línea')
  assert.deepEqual(table.rows[0].cells.map(cell => cell.colSpan ?? 1).slice(8, 16), [2, 1, 2, 1, 4, 1, 1, 1], 'los grupos de columnas conservan su ancho')
})

test('los valores del proyecto quedan completados y lo desconocido es un guion', () => {
  const text = allText(readDocContent(buildElec3Doc({ document: documentFor(), text: ELEC3_TEXT.es })).sections[0].blocks)

  assert.match(text, /Carrer Major 1/, 'la obra del documento')
  assert.match(text, /Derivación individual/, 'la fila de la DI')
  assert.match(text, /C1 · Iluminación/, 'el circuito de la vivienda')
  assert.match(text, /5,75/, 'la potencia en formato es-ES')
  assert.match(text, /0,9/, 'la caída parcial')
  assert.match(text, /—/, 'las celdas sin dato se imprimen con guion')
  assert.doesNotMatch(text, /\b0\b(?!,)/, 'nunca se inventa un cero')
})

test('la hoja 2 lleva los datos administrativos y las tres filas de diferencial', () => {
  const blocks = readDocContent(buildElec3Doc({ document: documentFor(), text: ELEC3_TEXT.es })).sections[0].blocks
  const text = allText(blocks)

  assert.ok(blocks.some(block => block.kind === 'pageBreak'), 'la hoja 2 arranca en una página nueva')
  assert.match(text, /TITULAR/, 'el rótulo del titular')
  assert.match(text, /Titular de prueba/, 'el titular declarado')
  assert.match(text, /Barcelona/, 'la localidad')
  assert.match(text, /30/, 'la sensibilidad del diferencial')
  assert.match(text, /NOTA \(1\)/, 'la nota del impreso')
})

test('los rótulos catalanes también componen el documento', () => {
  const text = allText(readDocContent(buildElec3Doc({ document: documentFor(), text: ELEC3_TEXT.ca })).sections[0].blocks)

  assert.match(text, /Càrrega simultàn\. \(%\)/, 'las columnas salen del diccionario catalán')
  assert.match(text, /MEMÒRIA TÈCNICA/, 'la cabecera catalana')
})

test('el nombre del archivo acompaña a la vivienda', () => {
  assert.equal(elec3DocFileName('Vivienda 1'), 'ELEC-3 Vivienda 1.doc')
  assert.equal(elec3DocFileName(null), 'ELEC-3.doc')
  assert.equal(elec3DocFileName('  '), 'ELEC-3.doc')
})

test('el botón «Descargar .doc» vive en el diálogo junto al PDF', () => {
  const preview = readFileSync(new URL('../components/elec3-preview.tsx', import.meta.url), 'utf8')

  assert.match(preview, /Descargar \.doc/, 'el botón se rotula en el diálogo')
  assert.match(preview, /await import\('@\/lib\/elec3-doc\.ts'\)/, 'el escritor se carga al pulsar')
  assert.match(preview, /application\/msword/, 'el Blob declara el tipo de Word')
  assert.match(preview, /link\.download = elec3DocFileName\(label\)/, 'el archivo toma el nombre de la vivienda')
})

test('S3: el logo viaja al Word solo con el toggle activo y en PNG o JPEG', () => {
  const withLogo = readDocContent(buildElec3Doc({ document: documentFor(), text: ELEC3_TEXT.es, logo: PNG_LOGO, includeLogo: true }))
  const image = withLogo.sections[0].blocks.find(block => block.kind === 'image')

  assert.ok(image, 'el documento lleva el logo como imagen inline')
  assert.equal(image.format, 'png')
  assert.equal(image.base64, PNG_BASE64)

  const off = readDocContent(buildElec3Doc({ document: documentFor(), text: ELEC3_TEXT.es, logo: PNG_LOGO, includeLogo: false }))
  assert.equal(off.sections[0].blocks.some(block => block.kind === 'image'), false, 'apagado no lleva imagen')

  const none = readDocContent(buildElec3Doc({ document: documentFor(), text: ELEC3_TEXT.es }))
  assert.equal(none.sections[0].blocks.some(block => block.kind === 'image'), false, 'sin logo no lleva imagen')
})

test('S3: un logo WebP no rompe el Word: doc-codec solo escribe PNG y JPEG', () => {
  const doc = readDocContent(buildElec3Doc({ document: documentFor(), text: ELEC3_TEXT.es, logo: 'data:image/webp;base64,AAAA' }))
  assert.equal(doc.sections[0].blocks.some(block => block.kind === 'image'), false)
})

test('S3: el visor pasa el logo y el toggle a las dos exportaciones de ELEC-3', () => {
  const preview = readFileSync(new URL('../components/elec3-preview.tsx', import.meta.url), 'utf8')

  assert.match(preview, /buildElec3Pdf\(\{ document, text, dwellingLabel: label, logo, includeLogo \}\)/)
  assert.match(preview, /buildElec3Doc\(\{ document, text, dwellingLabel: label, logo, includeLogo \}\)/)
})
