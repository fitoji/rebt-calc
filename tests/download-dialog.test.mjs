import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dialog = readFileSync(path.join(root, 'components/download-dialog.tsx'), 'utf8')
const calc = readFileSync(path.join(root, 'components/load-calculator.tsx'), 'utf8')

test('S3: el diálogo de descargas es un Dialog controlado con su contrato accesible', () => {
  assert.match(dialog, /export function DownloadDialog\(\{/)
  assert.match(dialog, /<Dialog open=\{open\} onOpenChange=\{onOpenChange\}>/)
  assert.match(dialog, /<DialogContent id="download-dialog" showCloseButton=\{false\}/)
  assert.match(dialog, /<DialogTitle id="download-title"[^>]*>Descargar datos<\/DialogTitle>/)
  assert.match(dialog, /<DialogDescription id="download-description"[^>]*>Los cuatro formatos incluyen los mismos datos del proyecto, el desglose P1–P5 y el dimensionado de LGA y DI\.<\/DialogDescription>/)
  assert.match(dialog, /<DialogClose render=\{<Button type="button" variant="ghost" size="icon-sm" aria-label="Cerrar descarga de datos" \/>\}/)
})

test('los cuatro formatos conservan orden, pistas, iconos y handlers', () => {
  const labels = [...dialog.matchAll(/<DownloadOption label="([^"]+)"/g)].map(match => match[1])
  assert.deepEqual(labels, ['PDF', 'JSON', 'Markdown', 'Texto simple'])

  for (const call of [
    /icon=\{FileText\} onClick=\{onDownloadReport\}/,
    /icon=\{FileJson\} onClick=\{onDownloadJson\}/,
    /icon=\{FileCode2\} onClick=\{onDownloadMarkdown\}/,
    /icon=\{FileType\} onClick=\{onDownloadText\}/,
  ]) {
    assert.match(dialog, call)
  }

  assert.ok(dialog.includes('hint={`${documentKind === \'PROYECTO\' ? \'Proyecto\' : \'Memoria técnica de diseño\'} paginado, listo para firmar`}'), 'el PDF sigue al veredicto del documento')
  assert.ok(dialog.includes('hint="Datos crudos del proyecto y los cálculos, para volver a cargarlos con «Cargar proyecto»"'))
  assert.ok(dialog.includes('hint="Texto estructurado con tablas, para pegar en un issue o un README"'))
  assert.ok(dialog.includes('hint="Notas de obra sin formato, se abre en cualquier editor"'))
})

test('DownloadOption conserva el botón multilínea de ancho completo', () => {
  assert.match(dialog, /<Button type="button" variant="outline" className="h-auto w-full justify-start gap-3 whitespace-normal rounded-control px-4 py-3 text-left font-semibold" onClick=\{onClick\}>/)
  assert.match(dialog, /<span>\{label\}<\/span><span className="whitespace-normal text-xs font-normal text-ink-faint">\{hint\}<\/span>/)
})

test('el diálogo no guarda estado ni toca el almacenamiento', () => {
  assert.doesNotMatch(dialog, /useState|localStorage|calculator-storage/, 'sólo presenta las salidas que recibe')
})

test('la calculadora monta el diálogo fuera del rail y conserva su estado controlado', () => {
  const railFnAt = calc.indexOf('function LoadCalculatorRail(')
  const railFnEnd = calc.indexOf('\nfunction ', railFnAt + 10)
  const rail = calc.slice(railFnAt, railFnEnd < 0 ? undefined : railFnEnd)
  const tabsAt = calc.indexOf('<Tabs ')
  const tabsEnd = calc.indexOf('</Tabs>', tabsAt)
  const mountAt = calc.indexOf('<DownloadDialog')

  assert.ok(mountAt > 0, 'el diálogo se monta una vez en la calculadora')
  assert.equal((calc.match(/<DownloadDialog/g) ?? []).length, 1, 'un solo montaje')
  assert.ok(mountAt < railFnAt, 'el montaje no vive en la función del rail')
  assert.ok(mountAt < tabsAt || mountAt > tabsEnd, 'el montaje no se desmonta al cambiar de pestaña')
  assert.doesNotMatch(rail, /<DownloadDialog/, 'el rail ya no monta el diálogo')

  const tag = calc.slice(mountAt, calc.indexOf('/>', mountAt))
  assert.match(tag, /open=\{showDownload\}/)
  assert.match(tag, /onOpenChange=\{setShowDownload\}/)
  assert.match(tag, /documentKind=\{DOCUMENT_KIND\}/)
  for (const [handler, prop] of [
    ['downloadReport', 'onDownloadReport'],
    ['downloadJson', 'onDownloadJson'],
    ['downloadMarkdown', 'onDownloadMarkdown'],
    ['downloadText', 'onDownloadText'],
  ]) {
    assert.match(tag, new RegExp(`${prop}=\\{${handler}\\}`))
  }
})
