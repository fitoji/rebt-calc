import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const calc = readFileSync(path.join(root, 'components/load-calculator.tsx'), 'utf8')
const report = readFileSync(path.join(root, 'lib/load-report.ts'), 'utf8')
const pdf = readFileSync(path.join(root, 'lib/load-report-pdf.ts'), 'utf8')

const block = (source, start, end) => source.slice(source.indexOf(start), source.indexOf(end))

test('el informe arma la DI con la derivación seleccionada, no con la plantilla', () => {
  assert.match(calc, /const diReportState = selectedDerivation \?\? di/, 'la fuente del informe sigue a la selección')
  assert.match(calc, /const diReportSystem = selectedDerivation\?\.system \?\? 'single-phase'/, 'el sistema también sigue a la selección')
  assert.match(calc, /const diReportResult = useMemo\(\(\) => computeLine\(diReportState, diReportSystem, 'di'\)/, 'el resultado se recalcula sobre esa fuente')
})

test('el desarrollo didáctico del PDF usa la misma fuente', () => {
  const explanation = block(calc, 'const diExplanation = useMemo', 'const downloadFile')
  assert.match(explanation, /explainLineCalculation\(diReportState, diReportResult/, 'la explicación no vuelve a la DI base')
  assert.doesNotMatch(explanation, /explainLineCalculation\(di, diResult/, 'la plantilla quedó fuera')
})

test('el apartado 8 del informe nombra la derivación explicada', () => {
  assert.match(report, /'Derivación explicada'/, 'el informe declara qué derivación explica')
  assert.match(pdf, /8\.1 Desarrollo del cálculo · \$\{diReportLabel\}/, 'la página 8.1 lleva el rótulo')
  assert.match(pdf, /'8\.1 Desarrollo del cálculo · DI'/, 'sin derivaciones conserva el título histórico')
})

test('el apartado 8 del PDF imprime las cifras de la derivación del informe', () => {
  const page = block(pdf, "addDetailPage(diReportLabel == null ? '8. Derivación Individual", "addExplanationPage(diReportLabel")
  assert.doesNotMatch(page, /diResult\./, 'la tabla no lee el resultado de la DI base')
  assert.doesNotMatch(page, /\bdi\.(powerW|peSection|controlSection|tubeDiameter|method|insulation)/, 'ni sus datos de entrada')
  assert.match(page, /diReportState\.peSection/, 'los conductores salen de la derivación del informe')
  assert.match(page, /diReportResult\.ratedCurrent/, 'la intensidad sale del resultado del informe')
})

test('el apartado 8 del informe Markdown/TXT usa la misma fuente', () => {
  const section = block(report, "title: '8. DI · ITC-BT-15'", "title: '9. Instalaciones interiores")
  assert.doesNotMatch(section, /diResult\./, 'la tabla del informe no lee la DI base')
  assert.match(section, /diReportState\.powerW/, 'la potencia sale de la derivación del informe')
  assert.match(section, /diReportResult\.dropPercent/, 'la caída sale del resultado del informe')
})

test('el JSON exportado sigue publicando la DI base', () => {
  assert.match(calc, /di: \{ inputs: di, result: diResult \}/, 'el contrato de importación no cambia')
})
