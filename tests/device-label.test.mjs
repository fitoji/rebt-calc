import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { deviceLabelFor, diDeviceColumnLabel } from '../lib/project-model.ts'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = file => readFileSync(path.join(root, file), 'utf8')

/* S1 · el REBT sólo llama IGA a la derivación de una vivienda (ITC-BT-25 §1.1). */

test('S1: la derivación de vivienda se rotula IGA y el resto, interruptor general', () => {
  assert.equal(deviceLabelFor('dwelling'), 'IGA', 'la ITC-BT-25 §1.1 llama IGA al calibre de la vivienda')
  for (const kind of ['local', 'common-services', 'garage', 'irve', 'custom']) {
    assert.equal(deviceLabelFor(kind), 'Interruptor general', `${kind} no es una vivienda: allí el aparato es el interruptor general`)
  }
})

test('S1: una clase desconocida no se inventa un IGA', () => {
  assert.equal(deviceLabelFor('unknown-kind'), 'Interruptor general', 'sin clase conocida no se rotula IGA')
  assert.equal(deviceLabelFor(undefined), 'Interruptor general', 'sin clase tampoco')
})

test('S1: el encabezado de la tabla dice IGA sólo cuando todas sus filas son viviendas', () => {
  assert.equal(diDeviceColumnLabel([{ kind: 'dwelling' }, { kind: 'dwelling' }]), 'IGA', 'una tabla de viviendas se rotula IGA')
  assert.equal(diDeviceColumnLabel([{ kind: 'dwelling' }, { kind: 'local' }]), 'Calibre', 'una tabla mixta no puede llamar IGA a todas sus filas')
  assert.equal(diDeviceColumnLabel([{ kind: 'local' }]), 'Calibre', 'una tabla sólo de locales tampoco')
  assert.equal(diDeviceColumnLabel([{ kind: 'custom' }]), 'Calibre', 'ni una derivación manual declarada a mano')
  assert.equal(diDeviceColumnLabel([]), 'IGA', 'sin filas el encabezado no promete nada que luego no cumpla')
})

/* S1 · el cableado: los rótulos salen de los helpers, nunca de un literal.   */

test('S1: la página 9 de la memoria rotula su columna con el helper y la tabla de DI ya no la tiene', () => {
  const calc = read('components/load-calculator.tsx')
  const pdf = read('lib/load-report-pdf.ts')

  assert.doesNotMatch(
    calc,
    /<TableHead className="pb-2">\{diDeviceColumnLabel\(calculatedDerivations\)\}<\/TableHead>/,
    'la card de derivaciones no lleva columna de calibre (L8): se edita en la card individual',
  )
  assert.match(
    pdf,
    /'Tipo', 'Elemento', 'Sistema', 'Potencia', 'Longitud', 'Método', 'Sección', diDeviceColumnLabel\(calculatedDerivations\), 'Caída'/,
    'la página 9 de la memoria usa el mismo helper',
  )
})

test('S1: las filas de la tabla de DI ya no editan el calibre de su derivación', () => {
  const calc = read('components/load-calculator.tsx')

  assert.doesNotMatch(
    calc,
    /aria-label=\{`\$\{deviceLabelFor\(derivation\.kind\)\} · \$\{derivation\.label\}`\}/,
    'la fila ya no edita el calibre: su campo vive en la card de la derivación',
  )
  assert.doesNotMatch(calc, /aria-label=\{`IGA · \$\{derivation\.label\}`\}/, 'tampoco queda el rótulo fijo')
})

test('S1: la card individual de la DI recibe el rótulo de la derivación elegida', () => {
  const calc = read('components/load-calculator.tsx')
  const modules = read('components/line-modules.tsx')

  assert.match(
    calc,
    /deviceLabel=\{selectedDerivation == null \? 'IGA' : deviceLabelFor\(selectedDerivation\.kind\)\}/,
    'la DI base, sin derivación elegida, sigue diciendo IGA; las demás siguen su clase',
  )
  assert.match(modules, /deviceLabel = 'IGA'/, 'el panel acepta el rótulo y lo deja en IGA por defecto')
  assert.match(
    modules,
    /<ProtectionSelect\n\s*id="di-protection"/,
    'el campo del calibre usa el rótulo que recibe en el selector',
  )
  assert.match(modules, /text=\{deviceLabel\}/, 'el rótulo del campo sigue siendo el de la clase de la derivación')
  assert.match(
    modules,
    /id="lga-protection" label="Protección de la línea \(In\) · 0 = automática"/,
    'la LGA conserva su rótulo intacto',
  )
})

test('S1: la card de resumen no promete un IGA cuando el proyecto tiene locales', () => {
  const calc = read('components/load-calculator.tsx')
  const summary = read('components/project-summary.tsx')

  assert.match(
    calc,
    /deviceLabel=\{diDeviceColumnLabel\(calculatedDerivations\)\}/,
    'el resumen recibe el rótulo de la tabla entera, no sólo de las filas que imprime',
  )
  assert.match(summary, /deviceLabel: string/, 'el resumen declara el rótulo entre sus datos')
  assert.match(
    summary,
    /<TableHead className="pb-2 text-right">\{deviceLabel\}<\/TableHead>/,
    'la columna del resumen imprime el rótulo que recibe',
  )
  assert.doesNotMatch(summary, /<TableHead className="pb-2 text-right">IGA<\/TableHead>/, 'ya no queda el literal IGA en el resumen')
})

test('S1: la guía nombra el IGA de la vivienda y el interruptor general fuera de ella', () => {
  const help = read('components/help-doc.tsx')

  assert.match(help, /ITC-BT-25 §1\.1/, 'la guía cita de dónde sale el nombre de IGA')
  assert.match(
    help,
    /en un local, en los servicios generales, en un garaje, en la recarga de vehículos o en una derivación manual ese calibre es el <strong>interruptor general<\/strong>/,
    'y llama interruptor general al calibre del resto de derivaciones',
  )
  assert.match(help, /La lista de derivaciones no lo repite; el informe impreso y la card de resumen sí lo imprimen/, 'la guía dice dónde vive el calibre y dónde no se repite')
})
