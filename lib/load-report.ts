/**
 * Informe neutro de previsión de cargas: cabecera, totales P1–P5 y las trece
 * tablas que alimentan Markdown, texto y, por separado, el PDF.
 *
 * Módulo puro: recibe los datos ya calculados y no lee estado, DOM ni React.
 * El componente sólo arma la entrada y delega el formato en este módulo.
 */
import type { CalculationSettings } from './calculation-settings.ts'
import type { Report } from './export-formats.ts'
import { fmt, fmtDec } from './number-format.ts'
import type { LineSizingResult } from './line-sizing.ts'
import { formatPower, formatPowerValue, type PowerUnit } from './power-units.ts'
import { previewGaragePower, previewLightingPower, previewLocalPower, type LightingLamp, type LightingRowId } from './load-previews.ts'
import { housingCircuitReportRows, housingPointReportRows, housingRoomReportRows, type ReportDwelling } from './load-report-rows.ts'
import { CIRCUIT_USE_LABELS, evaluateBoard, sizeInteriorCircuit } from './interior-circuits.ts'
import type { CircuitSupply, InteriorCircuit } from './interior-circuits.ts'
import { evaluateInterior, resolveInterior } from './interior-installation.ts'
import { igaForDerivation } from './housing-supply.ts'
import { POINT_CIRCUITS } from './housing-points.ts'
import { ASSEMBLY_LABELS, CABINET_LABELS, FLOOR_LABELS, PLACEMENT_LABELS, type MeterCenter, type MeterCenterEvaluation } from './meter-center.ts'
import { SINGLE_USER_SOURCE } from './normative-tables.ts'
import { LGA_INSULATION } from './line-state.ts'

export interface LoadReportProjectInfo {
  companyName: string
  companyAddress: string
  phone: string
  email: string
  workAddress: string
}

export interface LoadReportResult {
  p1: number
  p2: number
  p3: number
  p4: number
  p5: number
  total: number
  homes: number
  average: number
  cs: number
  plazas: number
  motorIncrement: number
  lightingPower: number
}

export interface LoadReportHousingRow {
  level: string
  power: number
  homes: number
  area: number
}

export interface LoadReportElevatorRow {
  name: string
  ita: string
  power: number
  unit: 'W' | 'CV'
}

export interface LoadReportMotorRow {
  name: string
  power: number
  unit: 'W' | 'CV'
}

export interface LoadReportOtherLoadRow {
  name: string
  power: number
}

export interface LoadReportLightingRow {
  id: LightingRowId
  area: number
  lamp: LightingLamp
  power: number
}

export interface LoadReportLocalRow {
  name: string
  type: string
  area: number
  real: number
}

export interface LoadReportGarageRow {
  name: string
  ventilation: string
  area: number
  plazas: number
}

export interface LoadReportLine {
  powerW: number
  peSection: number
  controlSection: number
  tubeDiameter: number
  method: string
  insulation: string
}

export interface LoadReportDwelling extends ReportDwelling {
  housingIgaA?: number
  protectionA?: number
}

export interface LoadReportCircuitSupply extends CircuitSupply {
  circuits: InteriorCircuit[]
}

export interface LoadReportInputs {
  projectInfo: LoadReportProjectInfo
  result: LoadReportResult
  powerUnit: PowerUnit
  settings: CalculationSettings
  housing: readonly LoadReportHousingRow[]
  elevators: readonly LoadReportElevatorRow[]
  motors: readonly LoadReportMotorRow[]
  otherLoads: readonly LoadReportOtherLoadRow[]
  lighting: readonly LoadReportLightingRow[]
  locals: readonly LoadReportLocalRow[]
  garages: readonly LoadReportGarageRow[]
  parking: number
  irveOption: number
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
  interiorDwellings: readonly LoadReportDwelling[]
  circuitSupplies: readonly LoadReportCircuitSupply[]
}

export const LIGHTING_LABELS: Record<LightingRowId, string> = {
  portal: 'Portal y espacios comunes',
  stair: 'Caja de escalera',
  known: 'Potencia instalada conocida',
}

export const IRVE_OPTION_LABELS: string[] = ['Todas las plazas · sin SPL', 'Todas las plazas · con SPL', 'Mínimo 10 % de plazas']

export const INSTALLATION_LABELS: Record<string, string> = {
  centralized: 'Contadores totalmente centralizados',
  partial: 'Contadores en más de un lugar',
  'single-user': 'Usuario único o dos usuarios, sin LGA',
}

/** Informe completo de la previsión: títulos, columnas, filas y totales. */
export function buildLoadReport(inputs: LoadReportInputs): Report {
  const {
    projectInfo, result, powerUnit, settings, housing, elevators, motors, otherLoads, lighting, locals, garages, parking,
    irveOption, meterCenter, effectiveMeterCenter, suggestedMeters, meterEvaluation, installationType, lga, lgaResult,
    lgaNeutral, lgaProtective, diReportState, diReportResult, diReportLabel, interiorDwellings, circuitSupplies,
  } = inputs
  const power = (watts: number) => formatPower(watts, powerUnit)
  const powerValue = (watts: number) => formatPowerValue(watts, powerUnit)

  return {
    title: 'Informe de previsión de cargas',
    subtitle: 'ITC-BT-10 · REBT',
    generatedAt: new Date(),
    project: [
      { label: 'Empresa', value: projectInfo.companyName || '—' },
      { label: 'Dirección de empresa', value: projectInfo.companyAddress || '—' },
      { label: 'Teléfono', value: projectInfo.phone || '—' },
      { label: 'Correo electrónico', value: projectInfo.email || '—' },
      { label: 'Dirección de obra', value: projectInfo.workAddress || '—' },
    ],
    totals: [
      { code: 'P1', label: 'Viviendas', value: result.p1 },
      { code: 'P2', label: 'Servicios generales', value: result.p2 },
      { code: 'P3', label: 'Locales, oficinas e industrias', value: result.p3 },
      { code: 'P4', label: 'Garajes', value: result.p4 },
      { code: 'P5', label: 'IRVE', value: result.p5 },
      { code: 'TOTAL', label: 'Potencia total prevista', value: result.total },
    ],
    sections: [
      {
        title: '1. Viviendas',
        columns: ['Vivienda', 'Electrificación', `Potencia (${powerUnit})`, 'Superficie (m²/viv.)', 'Unidades', `Subtotal (${powerUnit})`],
        rows: housing.map((row, index) => [`Vivienda ${index + 1}`, row.level, powerValue(row.power), fmt(row.area || 0), row.homes, powerValue(row.power * row.homes)]),
      },
      {
        title: '2. Servicios generales',
        columns: ['Descripción', 'Tipo', 'Potencia'],
        rows: [
          ...elevators.map(row => [row.name, row.ita, `${power(row.unit === 'CV' ? row.power * settings.cvToWatts : row.power)}`]),
          ...motors.map(row => [row.name, 'Motor', `${power(row.unit === 'CV' ? row.power * settings.cvToWatts : row.power)}`]),
          ['Incremento del motor mayor', `×${fmtDec(settings.motorCoefficient)}`, `${power(result.motorIncrement)}`],
          ...otherLoads.map(row => [row.name, 'Otra carga', `${power(row.power)}`]),
          ...lighting.filter(row => previewLightingPower(row, settings) > 0).map(row => [LIGHTING_LABELS[row.id], row.lamp, `${power(previewLightingPower(row, settings))}`]),
          ['Subtotal alumbrado', '—', `${power(result.lightingPower)}`],
        ],
      },
      {
        title: '3. Locales y oficinas',
        columns: ['Descripción', 'Tipo', 'Superficie', 'Previsión'],
        rows: locals.map(row => [row.name, row.type, `${row.area} m²`, `${power(previewLocalPower(row, settings))}`]),
      },
      {
        title: '4. Garajes',
        columns: ['Descripción', 'Ventilación', 'Superficie', 'Previsión'],
        rows: garages.map(row => [row.name, row.ventilation, `${row.area} m²`, `${power(previewGaragePower(row, settings))}`]),
      },
      {
        title: '5. IRVE',
        columns: ['Concepto', 'Valor'],
        rows: [
          ['Plazas de aparcamiento', fmt(parking)],
          ['Opción de cálculo', IRVE_OPTION_LABELS[irveOption - 1]],
          ['Plazas consideradas', fmt(result.plazas)],
          ['Factor de simultaneidad', fmtDec(irveOption === 2 ? 0.3 : 1)],
          ['P5', `${power(result.p5)}`],
        ],
      },
      {
        title: '6. Centralización de contadores (ITC-BT-16)',
        columns: ['Concepto', 'Valor'],
        rows: [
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
        ],
      },
    ],
    powerUnit,
    lines: [
      {
        title: '7. LGA · ITC-BT-14',
        columns: ['Concepto', 'Valor'],
        rows: [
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
          ['Protección (In)', lgaResult.protection == null ? '—' : `${fmt(lgaResult.protection)} A`],
          ['Caída resultante con Ib', lgaResult.dropPercent == null ? '—' : `${fmt(lgaResult.dropPercent, 2)} %`],
          ...(lgaResult.dropPercentIn == null ? [] : [['Caída resultante con In', `${fmt(lgaResult.dropPercentIn, 2)} %`]]),
          ['Método · aislamiento', `${lga.method} · ${LGA_INSULATION}`],
        ],
      },
      {
        title: '8. DI · ITC-BT-15',
        columns: ['Concepto', 'Valor'],
        rows: [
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
          ['Protección (PE)', `${fmt(diReportState.peSection)} mm²`],
          ['Caída resultante con Ib', diReportResult.dropPercent == null ? '—' : `${fmt(diReportResult.dropPercent, 2)} %`],
          ...(diReportResult.dropPercentIn == null ? [] : [['Caída resultante con In', `${fmt(diReportResult.dropPercentIn, 2)} %`]]),
          ['Método · aislamiento', `${diReportState.method} · ${diReportState.insulation}`],
        ],
      },
      {
        title: '9. Instalaciones interiores · ITC-BT-25',
        columns: ['Vivienda', 'IGA', 'P máx.', 'P contratada', 'ICP', 'Diferenciales', 'Sobretensiones'],
        rows: interiorDwellings.length === 0
          ? [['—', 'Sin viviendas generadas', '', '', '', '', '']]
          : interiorDwellings.map(dwelling => {
            const interior = resolveInterior(dwelling.powerW, dwelling.interior)
            const evaluation = evaluateInterior({ igaA: igaForDerivation(dwelling), powerW: dwelling.powerW, ...interior })
            return [
              dwelling.label,
              evaluation.igaA == null ? '—' : `${evaluation.igaA} A`,
              evaluation.maxPowerW == null ? '—' : power(evaluation.maxPowerW),
              interior.contractedPowerW > 0 ? power(interior.contractedPowerW) : '—',
              evaluation.icpCurrentA == null ? '—' : evaluation.icpRatingA == null ? `${fmtDec(evaluation.icpCurrentA)} A · fuera de serie` : `${fmtDec(evaluation.icpRatingA)} A`,
              `${evaluation.differentials} × ${evaluation.sensitivityMa} mA`,
              interior.hasSurge ? 'Sí' : 'No',
            ]
          }),
      },
      {
        title: '10. Cuadros interiores de locales y servicios generales · ITC-BT-19',
        columns: ['Suministro', 'P suministro', 'Interruptor general', 'Circuito', 'Uso', 'Potencia', 'Longitud', 'Sección', 'Protección', 'Caída'],
        rows: circuitSupplies.flatMap(supply => {
          const board = evaluateBoard(supply.circuits, supply)
          return supply.circuits.map(circuit => {
            const result = sizeInteriorCircuit(circuit, supply)
            return [
              supply.label,
              power(supply.powerW),
              board.supplySwitchA == null ? '—' : `${fmt(board.supplySwitchA)} A`,
              circuit.description,
              CIRCUIT_USE_LABELS[circuit.use],
              power(circuit.powerW),
              `${fmt(circuit.lengthM, 1)} m`,
              result.finalSection == null ? '—' : `${fmt(result.finalSection, 1)} mm²`,
              result.protection == null ? '—' : `${fmt(result.protection)} A`,
              result.dropPercent == null ? '—' : `${fmt(result.dropPercent, 2)} %`,
            ]
          })
        }).concat(circuitSupplies.every(supply => supply.circuits.length === 0) ? [['—', '', '', 'Sin circuitos definidos', '', '', '', '', '', '']] : []),
      },
      {
        title: '11. Circuitos de vivienda · ITC-BT-25',
        columns: ['Vivienda', 'Circuito', 'PIA', 'Sección', 'Longitud', 'Caída'],
        rows: interiorDwellings.length === 0 ? [['—', 'Sin viviendas generadas', '', '', '', '']] : housingCircuitReportRows(interiorDwellings, parking),
      },
      {
        title: '12. Estancias de vivienda · ITC-BT-25 §4',
        columns: ['Vivienda', 'Estancia', 'Superficie', 'Longitud'],
        rows: housingRoomReportRows(interiorDwellings).length === 0 ? [['—', 'Sin estancias cargadas', '', '']] : housingRoomReportRows(interiorDwellings),
      },
      {
        title: '13. Puntos por vivienda · mínimos y declarados · ITC-BT-25 §4',
        columns: ['Vivienda', ...POINT_CIRCUITS, 'Total'],
        rows: housingPointReportRows(interiorDwellings, parking).length === 0 ? [['—', ...POINT_CIRCUITS.map(() => ''), '']] : housingPointReportRows(interiorDwellings, parking),
      },
    ],
  }
}
