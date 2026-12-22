import assert from 'node:assert/strict'
import test from 'node:test'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { HELP_GROUPS, HELP_SECTIONS } from '../lib/help-sections.ts'
import { HELP_SHOTS } from '../lib/help-shots.ts'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = p => readFileSync(path.join(root, p), 'utf8')

const helpDoc = read('components/help-doc.tsx')
const helpPage = read('app/ayuda/page.tsx')
const siteHeader = read('components/site-header.tsx')
const siteFooter = read('components/site-footer.tsx')
const calculator = read('components/load-calculator.tsx')
const capture = read('scripts/capture-help-shots.mjs')

/** Pixel size straight out of the PNG IHDR chunk. */
function pngSize(file) {
  const buffer = readFileSync(path.join(root, file))
  assert.equal(buffer.readUInt32BE(0), 0x89504e47, `${file} is a PNG`)
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) }
}

test('every section of the index has exactly one document section', () => {
  const rendered = [...helpDoc.matchAll(/<Section id="([a-z0-9-]+)"/g)].map(match => match[1])

  assert.deepEqual(rendered, HELP_SECTIONS.map(section => section.id), 'sections render in index order')
  assert.equal(new Set(rendered).size, rendered.length, 'no section renders twice')
  assert.match(helpDoc, /<section id=\{id\} aria-labelledby=\{`\$\{id\}-title`\}/, 'each section is labelled by its own heading')
  assert.match(helpDoc, /<h2 id=\{`\$\{id\}-title`\}/, 'the heading carries the label id')
})

test('the index groups every section and nothing else', () => {
  const grouped = HELP_GROUPS.flatMap(group => group.sections.map(section => section.id))

  assert.deepEqual(grouped, HELP_SECTIONS.map(section => section.id), 'groups cover the sections once, in order')
  assert.deepEqual(HELP_GROUPS.map(group => group.title), ['Empezar', 'Previsión de cargas', 'Dimensionado de líneas', 'Uso diario', 'Referencia'])
})

test('every captured screenshot exists with the size the manifest promises', () => {
  for (const [id, shot] of Object.entries(HELP_SHOTS)) {
    assert.equal(shot.src, `/ayuda/${id}.png`, `${id} points at its own file`)
    const file = path.join(root, 'public', shot.src)
    assert.ok(existsSync(file), `${id} was captured into public${shot.src}`)
    assert.deepEqual(pngSize(`public${shot.src}`), { width: shot.width, height: shot.height }, `${id} dimensions match the manifest`)
    assert.ok(shot.width > 0 && shot.height > 0, `${id} has a positive size`)
  }
})

test('the guide shows every screenshot it names and names only real ones', () => {
  const used = [...helpDoc.matchAll(/id="([a-z0-9-]+)"\s+alt=/g)].map(match => match[1]).sort()
  const available = Object.keys(HELP_SHOTS).sort()

  assert.deepEqual(used, available, 'each shot is shown once and no shot is left unused')
})

test('the capture script documents the same shots the manifest ships', () => {
  for (const id of Object.keys(HELP_SHOTS)) {
    assert.match(capture, new RegExp(`id: '${id}'`), `${id} is captured by scripts/capture-help-shots.mjs`)
  }
})

test('both pages share one masthead and one footer, and the guide is linked from the calculator', () => {
  assert.match(calculator, /<SiteHeader titleAs="h1"[^>]*>/, 'the calculator renders the shared masthead as its h1')
  assert.match(helpDoc, /<SiteHeader>/, 'the guide renders the shared masthead')
  assert.match(calculator, /import \{ SiteHeader \} from '@\/components\/site-header'/, 'the calculator imports the shared masthead')
  assert.match(helpDoc, /import \{ SiteHeader \} from '@\/components\/site-header'/, 'the guide imports the shared masthead')
  assert.match(calculator, /<SiteFooter \/>/, 'the calculator renders the shared footer')
  assert.match(helpDoc, /<SiteFooter \/>/, 'the guide renders the shared footer')
  assert.match(helpDoc, /<\/main>\s*<SiteFooter \/>/, 'the footer sits outside the main landmark')
  assert.match(siteFooter, /https:\/\/github\.com\/fitoji\/rebt-calc/, 'the footer keeps the source link')
  assert.match(siteFooter, /aria-label="Ver el código fuente en GitHub"/, 'the source link has an accessible name')
  assert.doesNotMatch(calculator, /<footer/, 'the calculator no longer keeps a private footer')
  assert.match(calculator, /<Link href="\/ayuda"[^>]*aria-label="Cómo usar la app"/, 'the calculator header links to the guide with an accessible name')
  assert.match(helpPage, /import \{ HelpDoc \} from '@\/components\/help-doc'/, 'the /ayuda route renders the guide')
  assert.doesNotMatch(siteHeader, /<h1/, 'the masthead never hardcodes a heading level')
})

test('the shared masthead shows the company logo next to the app logo when the project declares one', () => {
  assert.match(siteHeader, /logo\?: string/, 'the masthead accepts an optional company logo')
  assert.match(siteHeader, /companyLogo &&/, 'the company logo only renders when there is one')
  assert.match(siteHeader, /alt="Logo de la empresa instaladora"/, 'the company logo has an accessible name')
  assert.match(siteHeader, /PROJECT_INFO_STORAGE_KEY/, 'static pages read the logo from the local project mirror')
  assert.match(calculator, /logo=\{projectInfo\.logo\}/, 'the calculator feeds the active project logo to the masthead')
})

test('the guide page carries its own metadata', () => {
  assert.match(helpPage, /title: 'Cómo usar Electro-cálculos/, 'the guide has its own title')
  assert.match(helpPage, /description: '/, 'the guide has a description')
  assert.match(helpPage, /canonical: '\/ayuda'/, 'the guide declares its canonical path')
})

test('the app title and description cover the whole REBT workflow', () => {
  const layout = read('app/layout.tsx')

  assert.match(layout, /title: 'Electro-cálculos \| Previsión y dimensionado REBT'/, 'the site title names more than the load forecast')
  assert.match(layout, /description: '[^']*cuadros interiores[^']*esquema unifilar[^']*ELEC-3/, 'the description lists the interior boards, diagram and ELEC-3')
  assert.doesNotMatch(layout, /generator: 'v0\.app'/, 'no stale v0 scaffold credit')
  assert.match(siteHeader, /Previsión y dimensionado REBT/, 'the visible masthead agrees with the metadata')
  assert.match(helpDoc, /esquema unifilar y genera la memoria técnica ELEC-3/, 'the guide introduction matches the current scope')
})

test('the guide is accessible: one h1, a skip link and labelled navigation', () => {
  assert.equal([...helpDoc.matchAll(/<h1[\s>]/g)].length, 1, 'exactly one h1')
  assert.match(helpDoc, /<a href="#contenido" className="sr-only focus:not-sr-only/, 'the skip link is visible on focus')
  assert.match(helpDoc, /<main id="contenido"/, 'the skip link target is the main region')
  assert.equal([...helpDoc.matchAll(/aria-label="Índice de la guía"/g)].length, 2, 'the desktop and mobile indexes are both labelled')
  assert.match(helpDoc, /scroll-mt-8/, 'anchored sections clear the viewport edge')
  assert.match(helpDoc, /<summary className="cursor-pointer/, 'the mobile index is a native disclosure')
})

test('guide styles come from theme tokens, never hardcoded colours', () => {
  assert.doesNotMatch(helpDoc, /#[0-9a-fA-F]{3,8}\b/, 'no hex colours')
  assert.doesNotMatch(helpDoc, /\b(?:bg|text|border)-(?:white|black|gray|grey|slate|zinc|neutral|stone)(?:-\d{2,3})?\b/, 'no raw palette colours')
  for (const token of ['bg-surface-page', 'bg-paper', 'border-line', 'text-ink', 'text-ink-subtle', 'text-brand']) {
    assert.ok(helpDoc.includes(token), `uses the ${token} token`)
  }
})

test('the figures always size images from the manifest, never by hand', () => {
  assert.match(helpDoc, /const shot = HELP_SHOTS\[id\]/, 'the figure reads the manifest entry')
  assert.match(helpDoc, /width=\{shot\.width\}/, 'intrinsic width comes from the capture')
  assert.match(helpDoc, /height=\{shot\.height\}/, 'intrinsic height comes from the capture')
  assert.match(helpDoc, /sizes="\(min-width: 1024px\) 768px, 100vw"/, 'the responsive hint matches the layout column')
  assert.doesNotMatch(helpDoc, /<img /, 'the guide uses next/image, not a raw img')
})

test('the guide cites the normative sources it applies', () => {
  assert.match(helpDoc, /BOE_REBT/, 'links the REBT on the BOE')
  assert.match(helpDoc, /BOE_ITC_BT_52/, 'links the ITC-BT-52 amendment')
  assert.match(helpDoc, /Guía-BT-19/, 'names the guide that reproduces the UNE tables')
  assert.match(helpDoc, /A\.52-14/, 'states the ambient-temperature correction it does not apply')
  assert.match(helpDoc, /A\.52-16/, 'states the soil correction it does not apply')
})

test('la guía no afirma que los diferenciales estén fuera del alcance', () => {
  assert.doesNotMatch(helpDoc, /Puesta a tierra, diferenciales y protección contra contactos indirectos/, 'la lista vieja se retiró')
  assert.match(helpDoc, /resistencia declarada en la hoja 2 del ELEC-3/, 'la puesta a tierra queda descripta como dato declarado')
  assert.match(helpDoc, /Diferenciales: qué sí calcula la app/, 'la guía explica lo que sí modela')
  assert.match(helpDoc, /uno por cada cinco circuitos instalados/, 'la regla de la ITC-BT-25 §2.1 se nombra')
  assert.match(helpDoc, /RDC-DD/, 'los diferenciales de C13 se nombran')
})

test('el desarrollo de contadores se cita como apartado, no como página', () => {
  assert.doesNotMatch(helpDoc, /página 6\.1 del PDF/, 'no se promete un número de página')
  assert.match(helpDoc, /apartado 6\.1 del PDF/, 'se cita la sección del informe')
})

test('la guía documenta la pestaña Proyectos y la persistencia multi-proyecto', () => {
  assert.deepEqual(HELP_SECTIONS.find(section => section.id === 'proyectos'), {
    id: 'proyectos',
    title: 'Tus proyectos',
    group: 'Uso diario',
  }, 'la sección se registra en el índice dentro de Uso diario')
  assert.match(helpDoc, /<Section id="proyectos" title="Tus proyectos">/, 'la sección existe en la guía')
  for (const copy of [
    'Proyecto activo',
    'Proyectos guardados',
    'Nuevo proyecto',
    'Guardar ahora',
    'Cargar proyecto… (.db o .json)',
    'Descargar copia (.db)',
    'Exportar JSON',
    'Abrir',
    'Renombrar',
    'Duplicar',
    'Eliminar',
    'Proyecto y salidas',
    'Tomar control',
  ]) {
    assert.ok(helpDoc.includes(copy), `la guía nombra «${copy}»`)
  }
  assert.match(helpDoc, /IndexedDB/, 'explica que la base vive en IndexedDB')
  assert.match(helpDoc, /localStorage/, 'explica el espejo en localStorage')
  assert.match(helpDoc, /¿Cargar proyectos de ejemplo\?/, 'explica el diálogo del primer arranque')
  assert.match(helpDoc, /Cargar 4 proyectos de ejemplo/, 'nombra la acción primaria del diálogo')
  assert.match(helpDoc, /Empezar vacío/, 'nombra la acción de empezar vacío')
  assert.match(helpDoc, /una sola vez/, 'aclara que la elección se hace una sola vez')
  assert.match(helpDoc, /Cargar ejemplo<\/code>, al pie de la pestaña, sigue cargando el edificio de ejemplo en el proyecto activo/, 'confirma que Cargar ejemplo sigue en Proyectos')
  assert.match(helpDoc, /app_meta\.examples_offered/, 'explica dónde vive la bandera de ejemplos')
  assert.match(helpDoc, /Descargar ejemplos \(\.db\)/, 'nombra el enlace de descarga de los ejemplos')
  assert.match(helpDoc, /cuatro proyectos de ejemplo en un <code>\.db<\/code>/, 'explica qué contiene el .db de ejemplos')
  assert.match(helpDoc, /cargar en otra máquina con «Cargar proyecto»/, 'explica cómo se carga en otra máquina')
  assert.doesNotMatch(helpDoc, /Nuevo proyecto<\/code> crea uno nuevo con el edificio de ejemplo/, 'Nuevo proyecto ya no crea con el ejemplo')
  assert.match(helpDoc, /Invalido|inválido/i, 'explica el rechazo de un .db inválido')
  assert.match(helpDoc, /versión más nueva/, 'explica el rechazo de un .db de versión futura')
  assert.match(helpDoc, /solo lectura/, 'explica el modo de solo lectura entre pestañas')
  assert.doesNotMatch(helpDoc, /Es el único formato que se puede volver a cargar en la app/, 'el .db también se puede volver a cargar')
})

test('la guía llama IGA al calibre de la derivación y deja de separarlo del In', () => {
  assert.match(helpDoc, /<strong>IGA de la derivación\.<\/strong>/, 'el campo de la DI se documenta como IGA')
  assert.match(helpDoc, /El IGA declarado es el In del dimensionado \(Ib ≤ In ≤ Iz\)/, 'la guía dice que el IGA declarado es el In del dimensionado')
  assert.match(helpDoc, /es la que se muestra mientras el campo guardado vale 0, y elegirla vuelve a guardar 0/, 'y que con 0 se muestra la opción recomendada y elegirla vuelve a guardar 0')
  assert.match(helpDoc, /'Calibre declarado de la derivación; con 0, el del escalón de potencia\./, 'el glosario del unifilar nombra el calibre declarado')
  assert.doesNotMatch(helpDoc, /no el IGA de la vivienda/, 'el glosario del unifilar ya no separa el In del IGA de la vivienda')
  assert.doesNotMatch(helpDoc, /Escalón de potencia de la vivienda; solo se rotula/, 'ni reduce el IGA al escalón de potencia')
  assert.match(helpDoc, /En la LGA no hay IGA; en una derivación de vivienda ese In es su IGA/, 'la tabla de campos dice que el In de la DI es su IGA')
  assert.match(helpDoc, /En una derivación de vivienda ese In es su IGA —el calibre que editas en DI y en Cuadros—/, 'y la lista de resultados repite la regla del IGA declarado')
  assert.doesNotMatch(helpDoc, /No es el IGA\./, 'ya no queda la frase que separaba el In del IGA sin matices')
  assert.doesNotMatch(helpDoc, /No es el IGA ni el ICP/, 'ni la que lo separaba del IGA y del ICP a la vez')
})

test('la guía cita el supuesto sin LGA junto a la tabla de escenarios', () => {
  const start = helpDoc.indexOf('<Section id="supuestos"')
  const end = helpDoc.indexOf('<Section id="contadores"')
  const supuestos = helpDoc.slice(start, end)
  const tableRow = supuestos.indexOf("['Usuario único o dos usuarios, sin LGA'", 0)
  const citation = supuestos.indexOf('SINGLE_USER_SOURCE.didactic')

  assert.ok(start >= 0 && end > start, 'la sección del supuesto existe')
  assert.ok(tableRow >= 0, 'la tabla de escenarios conserva la fila sin LGA')
  assert.ok(citation > tableRow, 'la cita va después de la tabla de escenarios')
  assert.match(supuestos.slice(tableRow, citation + 200), /<SourceNote label="ITC-BT-12 §2\.1 y §2\.2\.1 · ITC-BT-13 §2 · ITC-BT-15 §3">\s*\{SINGLE_USER_SOURCE\.didactic\}\s*<BoeLink href=\{BOE_REBT\} label="RD 842\/2002 · BOE-A-2002-18099" \/>\s*<\/SourceNote>/, 'la cita sale de SINGLE_USER_SOURCE con su enlace al BOE')
  assert.match(helpDoc, /import \{ BOE_ITC_BT_52, BOE_REBT, BoeLink, GUIA_BT_52, SourceNote \} from '@\/components\/source-note'/, 'la guía usa SourceNote y BoeLink')
  assert.match(helpDoc, /import \{ ICP_RATINGS, SINGLE_USER_SOURCE \} from '@\/lib\/normative-tables\.ts'/, 'la guía lee la cita de la tabla normativa')
})

test('la guía describe el supuesto sin LGA para uno o dos suministros', () => {
  assert.match(helpDoc, /Centralizado, parcial o «Usuario único o dos usuarios, sin LGA»\./, 'el paso de empezar nombra el supuesto completo')
  assert.match(helpDoc, /Con uno o dos suministros sin LGA no hay tramo aguas arriba y las dos cifras coinciden\./, 'la nota de caídas cubre uno y dos suministros')
  assert.match(helpDoc, /En el supuesto «Usuario único o dos usuarios, sin LGA» no hay LGA y la lámina lo refleja:\s+de la caja general se pasa a la caja de protección y medida y al embarrado/, 'el esquema nombra la caja de protección y medida')
  assert.doesNotMatch(helpDoc, /de único usuario/, 'la guía ya no reduce el supuesto a un único usuario')
  assert.doesNotMatch(helpDoc, /la medida individual y al embarrado/, 'ni llama individual a la medida del supuesto sin LGA')
})
