import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = p => readFileSync(path.join(root, p), 'utf8')
const calc = read('components/load-calculator.tsx')

const railUseAt = calc.indexOf('<LoadCalculatorRail')
const railFnAt = calc.indexOf('function LoadCalculatorRail(')
const railFnEnd = calc.indexOf('\nfunction ', railFnAt + 10)
const railSource = calc.slice(railFnAt, railFnEnd < 0 ? undefined : railFnEnd)
const lastPanelEnd = calc.lastIndexOf('</TabsContent>')
const tabsAt = calc.indexOf('<Tabs ')
const tabsEnd = calc.indexOf('</Tabs>', tabsAt)

// El problema que motiva el cambio: las acciones de proyecto viven dentro del
// panel de Previsión y desaparecen al cambiar de pestaña.
test('el rail de proyecto vive fuera de los paneles y dentro de las tabs', () => {
  assert.ok(railUseAt > 0, 'the project rail exists')
  assert.ok(lastPanelEnd > 0, 'the tab panels exist')
  assert.ok(
    railUseAt > lastPanelEnd,
    'the rail must sit after the last TabsContent so it persists on every tab',
  )
  assert.ok(tabsAt < railUseAt && railUseAt < tabsEnd, 'the rail stays inside the Tabs container')
  assert.match(calc, /<aside id="project-rail"/, 'the rail keeps its landmark')
})

// Tras mover las acciones de proyecto a la pestaña Proyectos, el rail conserva
// sólo la configuración y las referencias.
test('el rail conserva Configuración y Referencias, ya sin Proyecto ni Salida', () => {
  const rail = railSource
  for (const group of ['Configuración', 'Referencias']) {
    assert.match(
      rail,
      new RegExp(`<RailGroup title="${group}"`),
      `the rail groups actions under «${group}»`,
    )
  }
  for (const group of ['Proyecto', 'Salida']) {
    assert.doesNotMatch(
      rail,
      new RegExp(`<RailGroup title="${group}"`),
      `the rail no longer groups actions under «${group}»`,
    )
  }
})

test('las acciones de proyecto y descarga ya no se montan en el rail', () => {
  const rail = railSource
  for (const action of ['Cargar proyecto', 'Cargar ejemplo', 'Descargar datos', 'Limpiar']) {
    assert.ok(!rail.includes(action), `«${action}» salió del rail`)
  }
  assert.doesNotMatch(rail, /<DownloadDialog/, 'el diálogo de descargas tampoco vive en el rail')
  assert.doesNotMatch(rail, /projectLoad/, 'el mensaje de carga vive en la pestaña Proyectos')
  assert.doesNotMatch(rail, /projectFileInput|loadProjectFile|setShowDownload/)
})

// La memoria ELEC-3 dejó de ser una acción del rail: se abre desde la card
// «Instalaciones interiores», con la vivienda que el usuario elige ahí.
test('el diálogo ELEC-3 ya no vive en el rail', () => {
  const rail = railSource
  assert.doesNotMatch(rail, /Elec3PreviewDialog/, 'the rail no longer mounts the ELEC-3 dialog')
  assert.doesNotMatch(rail, /Ver ELEC-3/, 'and no longer offers its button')
  assert.match(calc, /<Elec3PreviewDialog open=\{elec3DwellingId != null\}/, 'the dialog is mounted once, outside the rail')
})

// Lo destructivo ya no vive en el rail: se movió al pie de la pestaña Proyectos.
test('Limpiar ya no vive en el rail', () => {
  assert.doesNotMatch(railSource, /aria-label="Limpiar datos del proyecto y memoria técnica"/)
})

// El rail alto no debe cortar sus últimas acciones en pantallas bajas.
test('el rail tiene scroll propio cuando no entra en la altura visible', () => {
  const railTag = railSource
  assert.match(railTag, /xl:sticky/)
  assert.match(railTag, /xl:max-h-\[var\(--rail-sticky-max\)\]/)
  assert.match(railTag, /xl:overflow-y-auto/)
})

// El rail es una columna flex con altura máxima: sin shrink-0 sus tarjetas se
// comprimen hasta desaparecer. El panel de resultado llegó a medir 0 px.
test('el rail no comprime sus tarjetas: cada hijo conserva su altura', () => {
  const railTag = railSource
  assert.match(railTag, /\[\&\>\*\]:shrink-0/, 'rail children keep their intrinsic height')
  assert.match(railTag, /xl:max-h-\[var\(--rail-sticky-max\)\]/, 'and the rail scrolls instead')
})

// Regla pedida: el desglose P1–P5 aparece a medida que se agregan cargas en
// cada sección; un bloque sin carga no ocupa una fila en cero.
test('el desglose P1–P5 solo lista los bloques con carga', () => {
  const rail = railSource

  assert.match(rail, /'P1', 'Viviendas', result\.p1, result\.homes > 0/, 'P1 follows the dwellings')
  assert.match(rail, /'P2', 'Servicios generales', result\.p2, result\.p2 > 0/, 'P2 follows its own power')
  assert.match(rail, /'P3', 'Locales y oficinas', result\.p3, result\.p3 > 0/, 'P3 follows its own power')
  assert.match(rail, /'P4', 'Garajes', result\.p4, result\.p4 > 0/, 'P4 follows its own power')
  assert.match(rail, /'P5', 'IRVE', result\.p5, result\.p5 > 0/, 'P5 follows its own power')
  assert.match(rail, /\.filter\(row => Boolean\(row\[3\]\)\)/, 'rows without load are hidden')
})
