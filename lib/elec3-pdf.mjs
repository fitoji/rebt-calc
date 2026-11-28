/**
 * La memoria ELEC-3 en PDF, a partir del mismo documento que pinta la vista.
 *
 * No rearma datos: recibe el documento ya construido (`lib/elec3.mjs`) y el
 * diccionario de rótulos (`lib/elec3-i18n.mjs`), y sólo lo dispone en A4
 * horizontal. Lo que la app no calcula se imprime con un guion, igual que en
 * pantalla: la memoria nunca estima una celda.
 */
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'

const INK = [17, 17, 17]
const BAND = [8, 47, 73]
const FAINT = [110, 110, 110]
const LINE = [200, 200, 200]

const number = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 2 })

function cell(value) {
  if (value === null || value === undefined || value === '') return '—'
  return typeof value === 'number' ? number.format(value) : String(value)
}

/**
 * @param {{ document: object, text: object, dwellingLabel?: string | null }} input
 * @returns {import('jspdf').jsPDF}
 */
export function buildElec3Pdf({ document, text, dwellingLabel }) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'landscape' })
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const label = dwellingLabel?.trim() || null

  doc.setFillColor(...BAND)
  doc.rect(0, 0, pageWidth, 20, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(15)
  doc.text(text.heading, 12, 9)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.text(`${text.modelTitle}${label ? ` · ${label}` : ''}`, 12, 15)
  doc.text(`NÚM. ${cell(document.num ?? null)}`, pageWidth - 12, 15, { align: 'right' })

  doc.setTextColor(...INK)
  doc.setFontSize(8)
  doc.text(`Obra: ${cell(document.obra)}`, 12, 26)
  doc.text(`Fecha: ${cell(document.data)}`, 70, 26)
  doc.text(`Potencia total: ${document.totalKw == null ? '—' : `${cell(document.totalKw)} kW`}`, 110, 26)

  const columns = text.columns
  const head = [['TRAM', ...Object.keys(columns).filter(key => key !== 'nom').map(key => columns[key])]]
  const keys = Object.keys(columns).filter(key => key !== 'nom')
  const body = document.files.map(row => [
    String(row.nom ?? '—'),
    ...keys.map(key => cell(row[key])),
  ])

  autoTable(doc, {
    startY: 30,
    head,
    body,
    theme: 'grid',
    styles: { fontSize: 6, cellPadding: 1, textColor: INK, lineColor: LINE, lineWidth: 0.1 },
    headStyles: { fillColor: BAND, textColor: [255, 255, 255], fontSize: 5.6, halign: 'center' },
    columnStyles: { 0: { cellWidth: 44, fontStyle: 'bold' } },
    margin: { left: 12, right: 12 },
  })

  let y = doc.lastAutoTable?.finalY ?? 60
  if (document.circuitsBeyondModel > 0) {
    doc.setFontSize(7)
    doc.setTextColor(...FAINT)
    doc.text(`${document.circuitsBeyondModel} circuitos no caben en las doce filas del modelo.`, 12, y + 4)
    y += 8
  }
  if (document.ip != null) {
    doc.setFontSize(7)
    doc.setTextColor(...FAINT)
    doc.text(`${text.ip} ${cell(document.ip)}`, 12, y + 4)
    y += 8
  }

  doc.setFontSize(7)
  doc.setTextColor(...FAINT)
  doc.text('Las celdas con guion quedan pendientes: la memoria no las estima.', 12, pageHeight - 8)

  const administrative = document.administrative
  if (administrative != null) {
    doc.addPage('a4', 'portrait')
    const width = doc.internal.pageSize.getWidth()
    doc.setFillColor(...BAND)
    doc.rect(0, 0, width, 18, 'F')
    doc.setTextColor(255, 255, 255)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(13)
    doc.text(text.sheet2.heading, 12, 11)

    const fields = text.sheet2.fields
    const rows = [
      [fields.titular, cell(administrative.titular)],
      [fields.us, cell(administrative.uso)],
      [fields.carrer, cell(administrative.emplazamiento?.calle)],
      [fields.numero, cell(administrative.emplazamiento?.numero)],
      [fields.pis, cell(administrative.emplazamiento?.piso)],
      [fields.porta, cell(administrative.emplazamiento?.puerta)],
      [fields.localitat, cell(administrative.emplazamiento?.localidad)],
      [fields.codiPostal, cell(administrative.emplazamiento?.codigoPostal)],
      [fields.modalitat, cell(administrative.instalacion)],
      [fields.distribuidora, cell(administrative.distribuidora)],
      [fields.terra, cell(administrative.resistenciaTierraOhm)],
      [fields.superficie, cell(administrative.superficieLocalM2)],
      [fields.seccioDi, cell(administrative.seccionDi)],
      [fields.potenciaMax, cell(administrative.potenciaMaximaAdmisibleKw)],
      [fields.tensio, cell(administrative.tensionV)],
      [fields.potenciaInstalar, cell(administrative.potenciaInstalarKw)],
      [fields.iga, cell(administrative.igaA)],
    ]

    autoTable(doc, {
      startY: 24,
      body: rows,
      theme: 'grid',
      styles: { fontSize: 7.6, cellPadding: 1.6, textColor: INK, lineColor: LINE, lineWidth: 0.1, overflow: 'linebreak' },
      columnStyles: { 0: { cellWidth: 88, fontStyle: 'bold' } },
      margin: { left: 12, right: 12 },
    })

    const differential = administrative.diferenciales ?? []
    if (differential.length > 0) {
      autoTable(doc, {
        startY: (doc.lastAutoTable?.finalY ?? 60) + 6,
        head: [[
          text.sheet2.differential.circuito,
          text.sheet2.differential.nombre,
          text.sheet2.differential.inA,
          text.sheet2.differential.sensibilidadMa,
        ]],
        body: differential.map(row => [cell(row.circuito), cell(row.nombre), cell(row.inA), cell(row.sensibilidadMa)]),
        theme: 'grid',
        styles: { fontSize: 7.5, cellPadding: 1.4, textColor: INK, lineColor: LINE, lineWidth: 0.1 },
        headStyles: { fillColor: BAND, textColor: [255, 255, 255] },
        margin: { left: 12, right: 12 },
      })
    }

    doc.setFontSize(7)
    doc.setTextColor(...FAINT)
    doc.text(text.sheet2.differentialCaption, 12, (doc.lastAutoTable?.finalY ?? 60) + 8, { maxWidth: width - 24 })
  }

  return doc
}
