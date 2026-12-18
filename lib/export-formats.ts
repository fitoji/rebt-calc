import { formatPower, formatPowerValue } from './power-units.ts'

/**
 * Human-readable exports of the load forecast.
 *
 * The calculator builds a format-neutral report (project data, totals and
 * tables) and these helpers render it as Markdown or plain text. Keeping the
 * rendering separate from the React component makes it testable without a DOM.
 */

export interface ReportField {
  label: string
  value: string
}

export interface ReportTotal {
  code: string
  label: string
  value: number
}

export interface ReportTable {
  title: string
  columns: string[]
  rows: Array<Array<string | number>>
}

export interface Report {
  title: string
  subtitle: string
  generatedAt: Date | string
  project: ReportField[]
  totals: ReportTotal[]
  sections: ReportTable[]
  lines: ReportTable[]
  powerUnit?: 'W' | 'kW'
}

const FOOTER = 'Documento generado por Electro-cálculos · Valores editables según proyecto.'

function formatDate(value: Date | string): string {
  const date = value instanceof Date ? value : new Date(value)

  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleDateString('es-ES')
}

function cell(value: string | number): string {
  return String(value ?? '').replace(/\|/g, '\\|')
}

export function buildMarkdownReport(report: Report): string {
  const out = [
    `# ${report.title}`,
    '',
    `_${report.subtitle}_`,
    '',
    `Fecha de emisión: ${formatDate(report.generatedAt)}`,
    '',
  ]

  if (report.project.length > 0) {
    out.push('## Datos del proyecto', '')
    for (const field of report.project) out.push(`- **${field.label}:** ${field.value}`)
    out.push('')
  }

  const unit = report.powerUnit ?? 'W'
  out.push('## Potencias previstas', '', `| Código | Concepto | Potencia (${unit}) |`, '| --- | --- | ---: |')
  for (const total of report.totals) out.push(`| ${total.code} | ${cell(total.label)} | ${formatPowerValue(total.value, unit)} |`)
  out.push('')

  for (const table of [...report.sections, ...report.lines]) {
    out.push(`## ${table.title}`, '')
    out.push(`| ${table.columns.map(cell).join(' | ')} |`)
    out.push(`| ${table.columns.map(() => '---').join(' | ')} |`)
    for (const row of table.rows) out.push(`| ${row.map(cell).join(' | ')} |`)
    out.push('')
  }

  out.push('---', '', FOOTER, '')

  return out.join('\n')
}

export function buildPlainTextReport(report: Report): string {
  const out = [
    report.title.toUpperCase(),
    report.subtitle,
    `Fecha de emisión: ${formatDate(report.generatedAt)}`,
    '',
  ]

  if (report.project.length > 0) {
    out.push('DATOS DEL PROYECTO')
    for (const field of report.project) out.push(`  ${field.label}: ${field.value}`)
    out.push('')
  }

  const unit = report.powerUnit ?? 'W'
  out.push('POTENCIAS PREVISTAS')
  for (const total of report.totals) out.push(`  ${total.code} · ${total.label}: ${formatPower(total.value, unit)}`)
  out.push('')

  for (const table of [...report.sections, ...report.lines]) {
    out.push(table.title.toUpperCase())
    out.push(`  ${table.columns.join(' · ')}`)
    for (const row of table.rows) out.push(`  ${row.join(' · ')}`)
    out.push('')
  }

  out.push(FOOTER)

  return out.join('\n')
}
