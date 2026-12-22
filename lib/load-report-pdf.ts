/**
 * Composición del PDF de la memoria técnica de previsión de cargas.
 *
 * Recibe los datos ya calculados y devuelve un jsPDF listo para guardar; el
 * nombre del archivo y la descarga quedan en el componente. Los colores salen
 * de `pdf-theme.ts` porque jsPDF no puede leer las variables CSS.
 */
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import { PDF_COLORS } from './pdf-theme.ts'
import { fmt, fmtDec } from './number-format.ts'
import { formatPower, type PowerUnit } from './power-units.ts'
import { previewLightingPower, previewLocalPower } from './load-previews.ts'
import { INSTALLATION_LABELS, LIGHTING_LABELS } from './load-report.ts'
import type {
  LoadReportCircuitSupply,
  LoadReportDwelling,
  LoadReportElevatorRow,
  LoadReportGarageRow,
  LoadReportLine,
  LoadReportLightingRow,
  LoadReportLocalRow,
  LoadReportMotorRow,
  LoadReportOtherLoadRow,
  LoadReportProjectInfo,
  LoadReportResult,
} from './load-report.ts'
import { housingCircuitReportRows, housingPointReportRows, housingRoomReportRows } from './load-report-rows.ts'
import { CIRCUIT_USE_LABELS, evaluateBoard, sizeInteriorCircuit } from './interior-circuits.ts'
import { evaluateInterior, resolveInterior } from './interior-installation.ts'
import { explainDwelling } from './dwelling-explanation.ts'
import { igaForDerivation } from './housing-supply.ts'
import { POINT_CIRCUITS } from './housing-points.ts'
import { diDeviceColumnLabel, type DerivationKind } from './project-model.ts'
import { ASSEMBLY_LABELS, CABINET_LABELS, FLOOR_LABELS, PLACEMENT_LABELS, type MeterCenter, type MeterCenterEvaluation } from './meter-center.ts'
import { SINGLE_USER_SOURCE } from './normative-tables.ts'
import { LGA_INSULATION } from './line-state.ts'
import { logoDataUrlFormat } from './logo-file.ts'
import type { CalculationSettings } from './calculation-settings.ts'
import type { LineSizingResult } from './line-sizing.ts'
import type { InteriorConductor } from './interior-conductors.ts'

export type DocumentKindLabel = 'PROYECTO' | 'MEMORIA TÉCNICA'

export interface LoadReportPdfProjectInfo extends LoadReportProjectInfo {
  logo: string
}

export interface LoadReportDerivation {
  kind: DerivationKind
  label: string
  system: 'single-phase' | 'three-phase'
  powerW: number
  lengthM: number
  method: string
  result: LineSizingResult
}

export interface PdfExplanationStep {
  id: string
  title: string
  kind: 'table' | 'formula' | 'selection' | 'text' | 'list'
  rows?: Array<{ label?: string; value?: string; section?: number; reason?: string }>
  formula?: string
  substitution?: string
  result?: string
  note?: string
  criterion?: string
  text?: string
  items?: string[]
}

export interface LoadReportPdfInputs {
  projectInfo: LoadReportPdfProjectInfo
  result: LoadReportResult
  powerUnit: PowerUnit
  settings: CalculationSettings
  elevators: readonly LoadReportElevatorRow[]
  motors: readonly LoadReportMotorRow[]
  otherLoads: readonly LoadReportOtherLoadRow[]
  lighting: readonly LoadReportLightingRow[]
  locals: readonly LoadReportLocalRow[]
  garages: readonly LoadReportGarageRow[]
  parking: number
  meterCenter: MeterCenter
  effectiveMeterCenter: MeterCenter
  suggestedMeters: number
  meterEvaluation: MeterCenterEvaluation
  installationType: 'single-user' | 'centralized' | 'partial'
  lga: LoadReportLine
  lgaResult: LineSizingResult
  lgaNeutral: number
  lgaProtective: number
  diReportState: LoadReportLine
  diReportResult: LineSizingResult
  diReportLabel: string | null
  loadExplanation: { steps: PdfExplanationStep[] }
  meterExplanation: { steps: PdfExplanationStep[] }
  lgaExplanation: { steps: PdfExplanationStep[] }
  diExplanation: { steps: PdfExplanationStep[] }
  calculatedDerivations: readonly LoadReportDerivation[]
  interiorDwellings: readonly LoadReportDwelling[]
  circuitSupplies: readonly LoadReportCircuitSupply[]
  interiorConductor: InteriorConductor
  documentKind: DocumentKindLabel
}

export const DERIVATION_LABELS: Record<DerivationKind, string> = { dwelling: 'Vivienda', local: 'Local', 'common-services': 'Servicios generales', garage: 'Garaje', irve: 'IRVE', custom: 'Manual' }

/** Arma la memoria en PDF con todas sus páginas y devuelve el documento listo. */
export function buildLoadReportPdf(inputs: LoadReportPdfInputs): jsPDF {
  const {
    projectInfo, result, powerUnit, settings, elevators, motors, otherLoads, lighting, locals, garages, parking,
    meterCenter, effectiveMeterCenter, suggestedMeters, meterEvaluation, installationType, lga, lgaResult,
    lgaNeutral, lgaProtective, diReportState, diReportResult, diReportLabel, loadExplanation, meterExplanation,
    lgaExplanation, diExplanation, calculatedDerivations, interiorDwellings, circuitSupplies, interiorConductor,
  } = inputs
  const DOCUMENT_KIND = inputs.documentKind
  const power = (watts: number) => formatPower(watts, powerUnit)
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const addHeader = () => {
    doc.setFillColor(...PDF_COLORS.headerBand)
    doc.rect(0, 0, pageWidth, 24, 'F')
    doc.setTextColor(...PDF_COLORS.onBand)
    if (projectInfo.logo) {
      try { doc.addImage(projectInfo.logo, logoDataUrlFormat(projectInfo.logo) ?? 'PNG', pageWidth - 38, 4, 20, 16) } catch { /* logo incompatible: continue without it */ }
    }
    doc.setFontSize(16)
    doc.setFont('helvetica', 'bold')
    doc.text(projectInfo.companyName || 'ELECTRO-CÁLCULOS', 15, 11)
    doc.setFontSize(8)
    doc.setFont('helvetica', 'normal')
    doc.text(`${DOCUMENT_KIND} · PREVISIÓN DE CARGAS`, 15, 17)
    doc.text('ITC-BT-10 · REBT', projectInfo.logo ? pageWidth - 43 : pageWidth - 15, 14, { align: 'right' })
  }
  const addFooter = (page: number) => {
    doc.setDrawColor(...PDF_COLORS.line)
    doc.line(15, pageHeight - 15, pageWidth - 15, pageHeight - 15)
    doc.setTextColor(...PDF_COLORS.inkFaint)
    doc.setFontSize(8)
    doc.text('Documento generado por Electro-cálculos · Valores editables según proyecto', 15, pageHeight - 9)
    doc.text(`Página ${page}`, pageWidth - 15, pageHeight - 9, { align: 'right' })
  }
  const section = (title: string, y: number) => {
    doc.setTextColor(...PDF_COLORS.title)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(12)
    doc.text(title, 15, y)
    return y + 5
  }

  addHeader()
  doc.setTextColor(...PDF_COLORS.ink)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(20)
  doc.text('Informe de previsión de cargas', 15, 42)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.setTextColor(...PDF_COLORS.inkMuted)
  doc.text(`Fecha de emisión: ${new Date().toLocaleDateString('es-ES')}`, 15, 50)
  doc.text(projectInfo.companyAddress ? `Empresa: ${projectInfo.companyAddress}` : 'Cálculo basado en los datos introducidos y parámetros configurables.', 15, 57)
  if (projectInfo.workAddress) doc.text(`Dirección de obra: ${projectInfo.workAddress}`, 15, 63)
  if (projectInfo.phone || projectInfo.email) doc.text([projectInfo.phone, projectInfo.email].filter(Boolean).join(' · '), pageWidth - 15, 57, { align: 'right' })
  doc.setFillColor(...PDF_COLORS.brandSoft)
  doc.roundedRect(15, 66, pageWidth - 30, 25, 3, 3, 'F')
  doc.setTextColor(...PDF_COLORS.title)
  doc.setFontSize(10)
  doc.text('POTENCIA TOTAL PREVISTA', 22, 76)
  doc.setFontSize(18)
  doc.setFont('helvetica', 'bold')
  doc.text(`${power(result.total)}`, 22, 85)

  let y = section('1. Resumen de resultados', 106)
  autoTable(doc, { startY: y, head: [['Código', 'Concepto', 'Potencia prevista']], body: [['P1', 'Viviendas', `${power(result.p1)}`], ['P2', 'Servicios generales', `${power(result.p2)}`], ['P3', 'Locales y oficinas', `${power(result.p3)}`], ['P4', 'Garajes', `${power(result.p4)}`], ['P5', 'IRVE', `${power(result.p5)}`], ['', 'TOTAL', `${power(result.total)}`]], theme: 'grid', headStyles: { fillColor: [8, 47, 73] }, styles: { fontSize: 9 }, margin: { left: 15, right: 15 } })
  y = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 145
  y += 15
  y = section('2. Datos de cálculo', y)
  autoTable(doc, { startY: y, head: [['Parámetro', 'Valor']], body: [['Total viviendas', `${result.homes} uds.`], ['Potencia media vivienda', `${power(result.average)}`], ['Coeficiente simultaneidad', `${result.cs}`], ['Plazas consideradas IRVE', `${result.plazas}`]], theme: 'striped', headStyles: { fillColor: [8, 47, 73] }, styles: { fontSize: 9 }, margin: { left: 15, right: 15 } })

  const addDetailPage = (title: string, head: string[], body: string[][]) => {
    doc.addPage()
    addHeader()
    let top = section(title, 38)
    autoTable(doc, { startY: top, head: [head], body, theme: 'grid', headStyles: { fillColor: [8, 47, 73] }, styles: { fontSize: 8 }, margin: { left: 15, right: 15 } })
  }
  const addExplanationPage = (title: string, explanation: { steps: PdfExplanationStep[] }) => {
    doc.addPage()
    addHeader()
    const top = section(title, 38)
    const body: string[][] = []
    for (const step of explanation.steps) {
      if (step.id === 'inputs') continue
      if (step.kind === 'table') {
        body.push([step.title, ''])
        for (const row of step.rows ?? []) body.push([row.label ?? '', row.value ?? ''])
      } else if (step.kind === 'formula') {
        body.push([`${step.title} · Fórmula`, step.formula ?? ''])
        if (step.substitution) body.push([`${step.title} · Sustitución`, step.substitution])
        if (step.result) body.push([`${step.title} · Resultado`, step.result])
        if (step.note) body.push([`${step.title} · Nota`, step.note])
      } else if (step.kind === 'selection') {
        body.push([`${step.title} · Resultado`, step.result ?? ''])
        if (step.criterion) body.push([`${step.title} · Criterio`, step.criterion])
        for (const row of step.rows ?? []) {
          body.push([`${step.title} · ${row.section == null ? '—' : `${fmt(row.section, 1)} mm²`}`, row.reason ?? ''])
        }
      } else if (step.kind === 'text') {
        body.push([step.title, step.text ?? ''])
      } else if (step.kind === 'list') {
        body.push([step.title, (step.items ?? []).join(' ')])
      }
    }
    autoTable(doc, { startY: top, head: [['Concepto', 'Desarrollo']], body, theme: 'grid', headStyles: { fillColor: [8, 47, 73] }, styles: { fontSize: 8 }, margin: { left: 15, right: 15 } })
  }
  addExplanationPage('2.1 Desarrollo del cálculo · Previsión de cargas', loadExplanation as { steps: PdfExplanationStep[] })
  addDetailPage('3. Servicios generales', ['Descripción', 'Tipo', 'Potencia'], [...elevators.map(row => [row.name, row.ita, `${power(row.unit === 'CV' ? row.power * settings.cvToWatts : row.power)}`]), ...motors.map(row => [row.name, 'Motor', `${power(row.unit === 'CV' ? row.power * settings.cvToWatts : row.power)}`]), ['Incremento del motor mayor', `×${fmtDec(settings.motorCoefficient)}`, `${power(result.motorIncrement)}`], ...otherLoads.map(row => [row.name, 'Otra carga', `${power(row.power)}`]), ...lighting.filter(row => previewLightingPower(row, settings) > 0).map(row => [LIGHTING_LABELS[row.id], row.lamp, `${power(previewLightingPower(row, settings))}`]), ['Subtotal alumbrado', `×${fmtDec(settings.dischargeLampCoefficient)} lámparas de descarga`, `${power(result.lightingPower)}`]])
  addDetailPage('4. Locales y oficinas', ['Descripción', 'Tipo', 'Superficie', 'Previsión'], locals.map(row => [row.name, row.type, `${row.area} m²`, `${power(previewLocalPower(row, settings))}`]))
  addDetailPage('5. Garajes', ['Descripción', 'Ventilación', 'Plazas', 'Superficie', 'Previsión'], garages.map(row => [row.name, row.ventilation, fmt(row.plazas || 0), `${row.area} m²`, `${power(Math.max(row.area * (row.ventilation === 'Forzada' ? settings.forcedGaragePowerPerM2 : settings.naturalGaragePowerPerM2), row.area ? settings.minimumSupplyPower : 0))}`]))
  addDetailPage('6. Centralización de contadores · ITC-BT-16', ['Concepto', 'Valor'], [
    ['Forma de colocación', PLACEMENT_LABELS[meterCenter.placement]],
    ['Contadores', fmt(effectiveMeterCenter.meters ?? suggestedMeters)],
    ['Concentraciones', fmt(meterCenter.concentrations)],
    ['Conjunto de medida', ASSEMBLY_LABELS[meterCenter.assembly]],
    ...(meterCenter.assembly === 'armario' ? [['Tipo de armario', CABINET_LABELS[meterCenter.cabinet]]] : []),
    ['Tipo de local', meterCenter.exterior ? 'Exterior · IP43 · IK09' : 'Interior · IP40 · IK09'],
    ['Planta', FLOOR_LABELS[meterCenter.floor]],
    ['Plantas del edificio', fmt(meterCenter.buildingFloors)],
    ['Interruptor general de maniobra', meterEvaluation.mainSwitch.required ? (meterEvaluation.mainSwitch.outOfRange ? 'Fuera de la tabla (más de 150 kW)' : `${fmt(meterCenter.mainSwitchA)} A`) : 'No obligatorio (hasta 2 usuarios)'],
    ['Unidades funcionales', [meterCenter.hasMando ? 'Mando' : null, meterCenter.hasTelecom ? 'Telecomunicaciones' : null].filter(Boolean).join(' · ') || 'Ninguna adicional'],
    ['Supuesto de enlace', INSTALLATION_LABELS[installationType]],
    ...(installationType === 'single-user' ? [['Fuente del supuesto de enlace', SINGLE_USER_SOURCE.didactic]] : []),
  ])
  addExplanationPage('6.1 Desarrollo del cálculo · Contadores', meterExplanation as { steps: PdfExplanationStep[] })
  addDetailPage('7. Línea General de Alimentación · ITC-BT-14', ['Concepto', 'Valor'], [
    ['Potencia prevista', `${power(lga.powerW)}`],
    ['Intensidad de cálculo (Ib)', `${fmt(lgaResult.ratedCurrent, 2)} A`],
    ['Intensidad máxima admisible (Iz)', lgaResult.correctedCurrent == null ? '—' : `${fmt(lgaResult.correctedCurrent, 1)} A`],
    ['Sección por caída de tensión', `${fmt(lgaResult.sectionByDrop, 2)} mm²`],
    ['Momento eléctrico (M)', `${fmt(lgaResult.momentKwM, 2)} kW·m`],
    ['Conductividad (γ)', `${fmt(lgaResult.gamma)} m/(Ω·mm²)`],
    ...(lgaResult.sectionOverride == null ? [] : [['Sección automática de cálculo', lgaResult.autoSection == null ? 'Sin sección admisible' : `${fmt(lgaResult.autoSection)} mm²`]]),
    ['Sección adoptada', (lgaResult.effectiveSection ?? lgaResult.finalSection) == null ? 'Sin sección admisible' : `${fmt(lgaResult.effectiveSection ?? lgaResult.finalSection)} mm²`],
    ['Conductores de Fase (R, S, T)', (lgaResult.effectiveSection ?? lgaResult.finalSection) == null ? '—' : `3 x ${fmt(lgaResult.effectiveSection ?? lgaResult.finalSection)} mm² Cu (${lgaResult.cableType})`],
    ['Conductor Neutro (N)', `1 x ${fmt(lgaNeutral)} mm² Cu (${lgaResult.cableType})`],
    ['Conductor de Protección (PE)', `1 x ${fmt(lgaProtective)} mm² Cu (${lgaResult.cableType})`],
    ['Tubo protector empotrado', `${fmt(lga.tubeDiameter)} mm de diámetro exterior${lgaResult.minimumTube == null ? ' mínimo' : ` · mínimo ${fmt(lgaResult.minimumTube)} mm`}`],
    ['Iz de tabla', lgaResult.tableCurrent == null ? '—' : `${fmt(lgaResult.tableCurrent)} A`],
    ['Factor de agrupamiento', fmt(lgaResult.groupingFactor, 2)],
    ['Iz corregida', lgaResult.correctedCurrent == null ? '—' : `${fmt(lgaResult.correctedCurrent, 1)} A`],
    ['Caída resultante con Ib', lgaResult.dropPercent == null ? '—' : `${fmt(lgaResult.dropPercent, 2)} %`],
    ...(lgaResult.dropPercentIn == null ? [] : [['Caída resultante con In', `${fmt(lgaResult.dropPercentIn, 2)} %`]]),
    ['Protección (In)', lgaResult.protection == null ? '—' : `${fmt(lgaResult.protection)} A`],
    ['Método · aislamiento', `${lga.method} · ${LGA_INSULATION}`],
    ['Observaciones', lgaResult.problems.length > 0 ? lgaResult.problems.join(' ') : 'Cumple los criterios aplicados'],
  ])
  addExplanationPage('7.1 Desarrollo del cálculo · LGA', lgaExplanation as { steps: PdfExplanationStep[] })
  addDetailPage(diReportLabel == null ? '8. Derivación Individual · ITC-BT-15' : `8. Derivación Individual · ${diReportLabel} · ITC-BT-15`, ['Concepto', 'Valor'], [
    ['Derivación explicada', diReportLabel ?? 'Derivación individual base (sin derivaciones generadas)'],
    ['Potencia prevista', `${power(diReportState.powerW)}`],
    ['Intensidad de cálculo (Ib)', `${fmt(diReportResult.ratedCurrent, 2)} A`],
    ['Sección por caída de tensión', `${fmt(diReportResult.sectionByDrop, 2)} mm²`],
    ['Momento eléctrico (M)', `${fmt(diReportResult.momentKwM, 2)} kW·m`],
    ['Conductividad (γ)', `${fmt(diReportResult.gamma)} m/(Ω·mm²)`],
    ['Sección adoptada', (diReportResult.effectiveSection ?? diReportResult.finalSection) == null ? 'Sin sección admisible' : `${fmt(diReportResult.effectiveSection ?? diReportResult.finalSection)} mm²`],
    ['Conductores de alimentación (fase + neutro)', (diReportResult.effectiveSection ?? diReportResult.finalSection) == null ? '—' : `${fmt(diReportResult.effectiveSection ?? diReportResult.finalSection)} mm² Cu (${diReportResult.cableType})`],
    ['Conductor de protección (tierra / PE)', `1 x ${fmt(diReportState.peSection)} mm² Cu (tipo ES07Z1-K, verde-amarillo)`],
    ['Hilo de mando (tarificación)', `1 x ${fmt(diReportState.controlSection)} mm² Cu (tipo ES07Z1-K, color rojo)`],
    ['Canalización y tubo protector', `Tubo protector empotrado de diámetro exterior Ø ${fmt(diReportState.tubeDiameter)} mm`],
    ['Iz de tabla', diReportResult.tableCurrent == null ? '—' : `${fmt(diReportResult.tableCurrent)} A`],
    ['Factor de agrupamiento', fmt(diReportResult.groupingFactor, 2)],
    ['Iz corregida', diReportResult.correctedCurrent == null ? '—' : `${fmt(diReportResult.correctedCurrent, 1)} A`],
    ['Caída resultante con Ib', diReportResult.dropPercent == null ? '—' : `${fmt(diReportResult.dropPercent, 2)} %`],
    ...(diReportResult.dropPercentIn == null ? [] : [['Caída resultante con In', `${fmt(diReportResult.dropPercentIn, 2)} %`]]),
    ...(diReportResult.housingIga == null ? [] : [['IGA (tabla A) · potencia máxima', `${fmt(diReportResult.housingIga)} A · ${power(diReportResult.maxAdmissiblePowerW ?? 0)}`]]),
    ['Protección (In)', diReportResult.protection == null ? '—' : `${fmt(diReportResult.protection)} A`],
    ['Método · aislamiento', `${diReportState.method} · ${diReportState.insulation}`],
    ['Observaciones', diReportResult.problems.length > 0 ? diReportResult.problems.join(' ') : 'Cumple los criterios aplicados'],
  ])
  addExplanationPage(diReportLabel == null ? '8.1 Desarrollo del cálculo · DI' : `8.1 Desarrollo del cálculo · ${diReportLabel}`, diExplanation as { steps: PdfExplanationStep[] })
  addDetailPage('9. Derivaciones individuales · resumen', ['Tipo', 'Elemento', 'Sistema', 'Potencia', 'Longitud', 'Método', 'Sección', diDeviceColumnLabel(calculatedDerivations), 'Caída'], calculatedDerivations.length === 0 ? [['—', 'Sin derivaciones generadas', '', '', '', '', '', '', '']] : calculatedDerivations.map(derivation => [DERIVATION_LABELS[derivation.kind], derivation.label, derivation.system === 'three-phase' ? 'Trifásica' : 'Monofásica', `${power(derivation.powerW)}`, `${fmt(derivation.lengthM, 2)} m`, derivation.method, (derivation.result.effectiveSection ?? derivation.result.finalSection) == null ? '—' : `${fmt(derivation.result.effectiveSection ?? derivation.result.finalSection)} mm²`, derivation.result.protection == null ? '—' : `${fmt(derivation.result.protection)} A`, derivation.result.dropPercent == null ? '—' : `${fmt(derivation.result.dropPercent, 2)} %`]))
  addDetailPage('10. Instalaciones interiores · ITC-BT-25', ['Vivienda', 'IGA', 'P máx.', 'P contratada', 'ICP', 'Diferenciales', 'Sobretensiones'], interiorDwellings.map(dwelling => {
    const interior = resolveInterior(dwelling.powerW, dwelling.interior)
    const evaluation = evaluateInterior({ igaA: igaForDerivation(dwelling), powerW: dwelling.powerW, ...interior })
    return [dwelling.label, evaluation.igaA == null ? '—' : `${evaluation.igaA} A`, evaluation.maxPowerW == null ? '—' : power(evaluation.maxPowerW), interior.contractedPowerW > 0 ? power(interior.contractedPowerW) : '—', evaluation.icpCurrentA == null ? '—' : evaluation.icpRatingA == null ? `${fmtDec(evaluation.icpCurrentA)} A · fuera de serie` : `${fmtDec(evaluation.icpRatingA)} A`, `${evaluation.differentials} × ${evaluation.sensitivityMa} mA`, interior.hasSurge ? 'Sí' : 'No']
  }))
  for (const dwelling of interiorDwellings) {
    const explained = explainDwelling(dwelling, { hasIrve: parking > 0, powerUnit, conductorType: interiorConductor })
    addExplanationPage(`10.1 Desarrollo del cálculo · ${dwelling.label}`, explained.interior as { steps: PdfExplanationStep[] })
  }
  addDetailPage('11. Cuadros interiores de locales y servicios generales · ITC-BT-19', ['Suministro', 'P suministro', 'Interruptor general', 'Circuito', 'Uso', 'Potencia', 'Longitud', 'Sección', 'Protección', 'Caída'], circuitSupplies.flatMap(supply => {
    const board = evaluateBoard(supply.circuits, supply)
    return supply.circuits.map(circuit => {
      const result = sizeInteriorCircuit(circuit, supply)
      return [supply.label, power(supply.powerW), board.supplySwitchA == null ? '—' : `${fmt(board.supplySwitchA)} A`, circuit.description, CIRCUIT_USE_LABELS[circuit.use], power(circuit.powerW), `${fmt(circuit.lengthM, 1)} m`, result.finalSection == null ? '—' : `${fmt(result.finalSection, 1)} mm²`, result.protection == null ? '—' : `${fmt(result.protection)} A`, result.dropPercent == null ? '—' : `${fmt(result.dropPercent, 2)} %`]
    })
  }).concat(circuitSupplies.every(supply => supply.circuits.length === 0) ? [['—', '', '', 'Sin circuitos definidos', '', '', '', '', '', '']] : []))
  addDetailPage('12. Circuitos de vivienda · ITC-BT-25', ['Vivienda', 'Circuito', 'PIA', 'Sección', 'Longitud', 'Caída'], interiorDwellings.length === 0 ? [['—', 'Sin viviendas generadas', '', '', '', '']] : housingCircuitReportRows(interiorDwellings, parking))
  addDetailPage('13. Estancias de vivienda · ITC-BT-25 §4', ['Vivienda', 'Estancia', 'Superficie', 'Longitud'], housingRoomReportRows(interiorDwellings).length === 0 ? [['—', 'Sin estancias cargadas', '', '']] : housingRoomReportRows(interiorDwellings))
  addDetailPage('14. Puntos por vivienda · mínimos y declarados · ITC-BT-25 §4', ['Vivienda', ...POINT_CIRCUITS, 'Total'], housingPointReportRows(interiorDwellings, parking).length === 0 ? [['—', ...POINT_CIRCUITS.map(() => ''), '']] : housingPointReportRows(interiorDwellings, parking))
  for (const dwelling of interiorDwellings) {
    const explained = explainDwelling(dwelling, { hasIrve: parking > 0, powerUnit, conductorType: interiorConductor })
    addExplanationPage(`14.1 Desarrollo del cálculo · ${dwelling.label}`, explained.points as { steps: PdfExplanationStep[] })
  }
  for (let page = 1; page <= doc.getNumberOfPages(); page += 1) { doc.setPage(page); addFooter(page) }
  return doc
}
