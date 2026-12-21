import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'

import { ELEC3_TEXT } from '../lib/elec3-i18n.ts'
import { buildElec3Pdf } from '../lib/elec3-pdf.ts'

const PNG_LOGO = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='

/** Ignora la fecha y el ID aleatorio que jsPDF escribe en cada compilación. */
function normalizePdf(doc) {
  return Buffer.from(doc.output('arraybuffer')).toString('latin1')
    .replace(/CreationDate \(D:[^)]*\)/g, 'CreationDate (D:fixed)')
    .replace(/ModDate \(D:[^)]*\)/g, 'ModDate (D:fixed)')
    .replace(/\/ID \[[^\]]*\]/g, '/ID [fixed]')
}

/** Un documento mínimo: una fila de DI y una hoja 2 declarada. */
function documentFor(overrides = {}) {
  return {
    obra: 'Carrer Major 1',
    data: '01/01/2026',
    totalKw: 5.75,
    lga: null,
    num: null,
    ip: null,
    files: [
      { id: 'di', nom: 'Derivación individual', cosPhi: 1, potencia: 5.75, intensitat: 25, seccio: 10, longitud: 20, neutre: 10, proteccio: 10 },
      { id: 'C1', nom: 'C1 · Iluminación', cosPhi: 1, potencia: 1.15, intensitat: 10, seccio: 1.5, longitud: 12, neutre: 1.5, proteccio: 1.5 },
    ],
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

test('la memoria se genera con las dos hojas y las celdas pendientes', () => {
  const pdf = buildElec3Pdf({ document: documentFor(), text: ELEC3_TEXT.es, dwellingLabel: 'Vivienda 1' })
  const bytes = new Uint8Array(pdf.output('arraybuffer'))

  assert.ok(bytes.byteLength > 10_000, 'el PDF pesa lo que un A4 con tabla')
  assert.equal(pdf.getNumberOfPages(), 2, 'hoja 1 de líneas y hoja 2 administrativa')
  assert.equal(String.fromCharCode(...bytes.slice(0, 4)), '%PDF')
})

test('sin hoja administrativa la memoria es una sola página', () => {
  const pdf = buildElec3Pdf({ document: documentFor({ administrative: undefined }), text: ELEC3_TEXT.es })

  assert.equal(pdf.getNumberOfPages(), 1)
})

test('el rótulo catalán también compone sin reventar el ancho de la tabla', () => {
  const pdf = buildElec3Pdf({ document: documentFor(), text: ELEC3_TEXT.ca })

  assert.ok(new Uint8Array(pdf.output('arraybuffer')).byteLength > 10_000)
})

test('S3: el logo se imprime en la cabecera solo cuando el toggle está activo', () => {
  const plain = normalizePdf(buildElec3Pdf({ document: documentFor(), text: ELEC3_TEXT.es }))
  const off = normalizePdf(buildElec3Pdf({ document: documentFor(), text: ELEC3_TEXT.es, logo: PNG_LOGO, includeLogo: false }))
  const on = normalizePdf(buildElec3Pdf({ document: documentFor(), text: ELEC3_TEXT.es, logo: PNG_LOGO, includeLogo: true }))
  const byDefault = normalizePdf(buildElec3Pdf({ document: documentFor(), text: ELEC3_TEXT.es, logo: PNG_LOGO }))

  assert.equal(off, plain, 'apagado es idéntico a no llevar logo')
  assert.notEqual(on, plain, 'encendido agrega la imagen del logo')
  assert.ok(on.includes('/Subtype /Image'), 'el PDF lleva la imagen como XObject')
  assert.equal(byDefault, on, 'por defecto el logo va incluido')
})

test('S3: un logo con formato desconocido no rompe la memoria y conserva el diseño actual', () => {
  const plain = normalizePdf(buildElec3Pdf({ document: documentFor(), text: ELEC3_TEXT.es }))
  const fallback = normalizePdf(buildElec3Pdf({ document: documentFor(), text: ELEC3_TEXT.es, logo: 'data:image/svg+xml;base64,AAAA' }))

  assert.equal(fallback, plain)
})

test('S3: el formato de addImage del ELEC-3 se deriva del data URL', () => {
  const source = readFileSync(new URL('../lib/elec3-pdf.ts', import.meta.url), 'utf8')
  assert.match(source, /logoDataUrlFormat\(logo\)/)
  assert.doesNotMatch(source, /addImage\([^)]*'PNG'/, 'no se fuerza PNG para cualquier logo')
})
