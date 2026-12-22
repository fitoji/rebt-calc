import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import initSqlJs from 'sql.js'
import {
  formatProjectUpdatedAt,
  nextProjectName,
  openDatabase,
  slugifyProjectName,
} from '../lib/projects-db.ts'
import { createMemoryProjectStore } from '../lib/project-store.ts'
import { createProjectsSession } from '../components/use-projects.ts'
import { TAB_ORDER } from '../lib/tab-visibility.ts'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = file => readFileSync(path.join(root, file), 'utf8')
const locateWasm = () => fileURLToPath(new URL('../node_modules/sql.js/dist/sql-wasm.wasm', import.meta.url))

const line = {
  powerW: 9200,
  voltageV: 230,
  cosPhi: 1,
  lengthM: 20,
  maxDropPercent: 1,
  method: 'B1',
  insulation: 'PVC',
  circuits: 1,
  protectionA: 0,
  neutralSection: 16,
  peSection: 16,
  controlSection: 1.5,
  tubeDiameter: 40,
  installation: 'air',
  layout: 'embedded',
  layers: 1,
  tubes: 1,
  sectionOverride: 0,
}

const baseInputs = {
  housing: [{ id: 'a1b2c3d4', level: 'Básica', power: 5750, homes: 1, area: 90 }],
  locals: [],
  garages: [],
  elevators: [],
  motors: [],
  otherLoads: [],
  parking: 0,
  irveOption: 1,
}

const inputsWithDerivations = {
  ...baseInputs,
  derivations: [
    { id: 'dwelling-a1b2c3d4-0', kind: 'dwelling', label: 'Vivienda 1', sourceKey: 'housing:0', system: 'single-phase', ...line },
    { id: 'local-1', kind: 'local', label: 'Local 1', sourceKey: 'locals:0', system: 'single-phase', ...line },
  ],
}

const projectInfo = {
  companyName: 'Estudio',
  companyNif: 'B12345678',
  companyAddress: 'Calle Mayor 1',
  workAddress: 'C/ Colón 24',
  phone: '600000000',
  email: 'info@ejemplo.test',
  installerNumber: 'INST-123',
  logo: '',
  titularName: 'Promociones Colón 24, S.L.',
  uso: 'Vivienda',
  addressCity: 'València',
  addressPostalCode: '46004',
  floors: '',
  installType: 'Interior',
  distributorName: 'Distribuidora Ejemplo',
}

function sessionOptions(store = createMemoryProjectStore()) {
  return {
    store,
    storage: null,
    locateWasm,
    lockManager: null,
    broadcastChannelFactory: null,
  }
}

test('formatea la última modificación como hoy, ayer o día y mes con now inyectado', () => {
  const now = new Date(2026, 11, 20, 15, 30).getTime()
  assert.equal(formatProjectUpdatedAt(new Date(2026, 11, 20, 12, 40).getTime(), now), 'hoy 12:40')
  assert.equal(formatProjectUpdatedAt(new Date(2026, 11, 20, 9, 5).getTime(), now), 'hoy 09:05')
  assert.equal(formatProjectUpdatedAt(new Date(2026, 11, 19, 19, 5).getTime(), now), 'ayer 19:05')
  assert.equal(formatProjectUpdatedAt(new Date(2026, 11, 12, 8, 0).getTime(), now), '12 dic')
  assert.equal(formatProjectUpdatedAt(new Date(2026, 0, 3, 8, 0).getTime(), now), '3 ene')
})

test('el resumen de proyecto expone titular, emplazamiento y número de derivaciones', async () => {
  const db = await openDatabase(null, locateWasm)
  try {
    db.createProject({ name: 'Colón 24', payload: inputsWithDerivations, projectInfo, documentationSnapshot: null })
    db.createProject({ name: 'Vacío', payload: baseInputs, projectInfo: null, documentationSnapshot: null })

    const [colon, empty] = db.listProjects()
    assert.equal(colon.titular, 'Promociones Colón 24, S.L.')
    assert.equal(colon.emplazamiento, 'C/ Colón 24, 46004 València')
    assert.equal(colon.derivations, 1)
    assert.equal(empty.titular, '')
    assert.equal(empty.emplazamiento, '')
    assert.equal(empty.derivations, 0)

    // La validación intacta sigue rechazando payloads inválidos al leer/escribir.
    assert.throws(() => db.saveProject(colon.id, {
      payload: { ...baseInputs, parking: -1 },
      projectInfo,
      documentationSnapshot: null,
    }))
  } finally {
    db.close()
  }
})

test('nombre por defecto y slug de descarga son estables', () => {
  assert.equal(nextProjectName(['Proyecto 1']), 'Proyecto 2')
  assert.equal(nextProjectName(['Proyecto 1', 'Proyecto 3']), 'Proyecto 2')
  assert.equal(nextProjectName([]), 'Proyecto 1')
  assert.equal(slugifyProjectName('Edificio Colón 24 · 24 viviendas'), 'edificio-colon-24-24-viviendas')
  assert.equal(slugifyProjectName('   '), 'proyecto')
})

test('importar un .db válido reemplaza la base, valida y guarda la anterior como respaldo', async () => {
  const sourceDb = await openDatabase(null, locateWasm)
  let importedBytes
  try {
    sourceDb.createProject({ name: 'Proyecto importado', payload: inputsWithDerivations, projectInfo, documentationSnapshot: null })
    importedBytes = sourceDb.exportBytes()
  } finally {
    sourceDb.close()
  }

  const store = createMemoryProjectStore()
  const session = createProjectsSession(sessionOptions(store))
  try {
    await session.start()
    await session.dismissExamples()
    const previousBytes = await store.loadBytes()
    assert.ok(previousBytes instanceof Uint8Array)
    assert.equal(session.getState().projects[0].name, 'Proyecto 1')

    assert.equal(typeof session.importDatabase, 'function', 'la sesión expone la importación de .db')
    assert.equal(await session.importDatabase(importedBytes), true)
    assert.deepEqual(session.getState().projects.map(project => project.name), ['Proyecto importado'])
    assert.deepEqual(await store.loadBackupBytes(), previousBytes, 'los bytes anteriores quedan como respaldo de un nivel')
    assert.notDeepEqual(await store.loadBytes(), previousBytes, 'la base importada reemplaza a la anterior')

    const imported = await openDatabase(await store.loadBytes(), locateWasm)
    try {
      assert.deepEqual(imported.listProjects().map(project => project.name), ['Proyecto importado'])
      assert.equal(imported.getMeta('examples_offered'), '1', 'un .db importado sin bandera queda marcado como ofrecido')
    } finally {
      imported.close()
    }
  } finally {
    await session.dispose()
  }
})

test('un .db inválido o de versión futura se rechaza sin tocar la base ni el respaldo', async () => {
  const store = createMemoryProjectStore()
  const session = createProjectsSession(sessionOptions(store))
  try {
    await session.start()
    await session.dismissExamples()
    const before = await store.loadBytes()
    const backupBefore = await store.loadBackupBytes()

    const notSqlite = await session.importDatabase(new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7]))
    assert.equal(notSqlite, false)
    assert.match(session.getState().error ?? '', /SQLite/i)
    assert.deepEqual(await store.loadBytes(), before)
    assert.deepEqual(await store.loadBackupBytes(), backupBefore)

    const SQL = await initSqlJs({ locateFile: locateWasm })
    const future = new SQL.Database()
    future.run('CREATE TABLE projects (id TEXT PRIMARY KEY, name TEXT NOT NULL, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, schema_version INTEGER NOT NULL, payload TEXT NOT NULL)')
    future.run('CREATE TABLE app_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)')
    future.run("INSERT INTO app_meta (key, value) VALUES ('db_version', '99')")
    const futureBytes = future.export()
    future.close()

    const rejected = await session.importDatabase(futureBytes)
    assert.equal(rejected, false)
    assert.match(session.getState().error ?? '', /versión más nueva/i)
    assert.deepEqual(await store.loadBytes(), before)
    assert.deepEqual(await store.loadBackupBytes(), backupBefore)
    assert.deepEqual(session.getState().projects.map(project => project.name), ['Proyecto 1'])
  } finally {
    await session.dispose()
  }
})

test('un .db con tablas faltantes se rechaza y conserva la base actual', async () => {
  const SQL = await initSqlJs({ locateFile: locateWasm })
  const bare = new SQL.Database()
  bare.run('CREATE TABLE other (value TEXT)')
  const bareBytes = bare.export()
  bare.close()

  const store = createMemoryProjectStore()
  const session = createProjectsSession(sessionOptions(store))
  try {
    await session.start()
    const before = await store.loadBytes()
    assert.equal(await session.importDatabase(bareBytes), false)
    assert.match(session.getState().error ?? '', /tablas requeridas/i)
    assert.deepEqual(await store.loadBytes(), before)
  } finally {
    await session.dispose()
  }
})

test('la pestaña Proyectos abre el orden de barra en módulo y componente', () => {
  const lib = read('lib/tab-visibility.ts')
  const calc = read('components/load-calculator.tsx')

  assert.equal(TAB_ORDER[0], 'proyectos')
  assert.equal(TAB_ORDER.at(-1), 'resumen')
  assert.deepEqual(TAB_ORDER, ['proyectos', 'cargas', 'lga', 'di', 'interiores', 'esquema', 'administrativos', 'resumen'])
  assert.match(lib, /'proyectos', 'cargas'[\s\S]{0,120}'administrativos', 'resumen'\] as const/)
  assert.match(calc, /'proyectos', 'cargas'[\s\S]{0,120}'administrativos', 'resumen'\] as const/)
  assert.match(calc, /proyectos: \{ label: 'Proyectos'/)
  assert.match(calc, /NORM_BY_TAB[\s\S]{0,400}proyectos:/)
  assert.match(calc, /<TabsContent value="proyectos"/)
})

test('la pestaña Proyectos tiene su propio color teal-600 en claro y oscuro', () => {
  const css = read('app/styles/themes.css')
  const light = css.match(/html\[data-active-tab='proyectos'\]\s*\{[\s\S]*?\n\}/)
  const dark = css.match(/html\.dark\[data-active-tab='proyectos'\]\s*\{[\s\S]*?\n\}/)

  assert.ok(light, 'existe el mapeo claro de proyectos')
  assert.ok(dark, 'existe el mapeo oscuro de proyectos')
  assert.match(css, /--tab-proyectos: #0d9488;/, 'el acento claro usa teal-600 de shadcn')
  assert.match(css, /--tab-proyectos: #2dd4bf;/, 'el acento oscuro aclara el mismo hue')
  assert.match(light[0], /--primary: var\(--tab-proyectos-primary\);/)
  assert.match(light[0], /--brand: var\(--tab-proyectos-primary\);/)
  assert.match(light[0], /--brand-on-panel: #2dd4bf;/)
  assert.match(dark[0], /--primary: var\(--tab-proyectos-primary\);/)
  assert.match(dark[0], /--brand: var\(--tab-proyectos-primary\);/)
  assert.match(dark[0], /--brand-on-panel: #2dd4bf;/)
})

test('Proyectos sigue los tokens semánticos y no la paleta cruda', () => {
  const tab = read('components/proyectos-tab.tsx')
  const rawPalette = /\b(?:bg|text|border(?:-[lrtb])?|ring|divide|from|to|via|fill|stroke|shadow)-(?:slate|cyan|emerald|violet|amber|red|white|black)(?:-\d{2,3})?(?:\/\d{1,3})?\b/
  assert.doesNotMatch(tab, rawPalette)
  assert.doesNotMatch(tab, /\b(?:bg|text|border|ring)-\[(?:#|rgb|hsl|oklch)/)
  for (const token of ['rounded-panel', 'bg-panel', 'text-panel-foreground', 'bg-brand-on-panel', 'border-line', 'bg-paper', 'rounded-card']) {
    assert.ok(tab.includes(token), `usa el token semántico ${token}`)
  }
  assert.doesNotMatch(tab, /clearProjectData/, 'eliminar nunca vacía las claves del proyecto activo')
})

test('Proyectos conserva los textos y la confirmación en línea del artboard', () => {
  const tab = read('components/proyectos-tab.tsx')
  const banner = read('components/project-switcher.tsx')
  for (const copy of [
    'El proyecto está abierto en otra pestaña',
    'Tomar control',
  ]) {
    assert.ok(banner.includes(copy), `el banner incluye «${copy}»`)
  }
  for (const copy of [
    'Proyectos',
    'Elige, carga, guarda y administra los proyectos guardados en este navegador.',
    'Proyecto activo',
    'Activo',
    'Titular',
    'Emplazamiento',
    'Última modificación',
    'Derivaciones',
    'Acciones de la base de datos',
    'Nuevo proyecto',
    'Guardar ahora',
    'Cargar proyecto… (.db o .json)',
    'Descargar copia (.db)',
    'Exportar JSON',
    'Proyectos guardados',
    'Ordenar por',
    'Abrir',
    'Renombrar',
    'Duplicar',
    'Eliminar',
    '¿Eliminar «',
    'Se borra de este navegador y no se puede deshacer.',
    'Eliminar proyecto',
    'Cancelar',
    'Reintentar guardado',
    'No se pudo guardar:',
  ]) {
    assert.ok(tab.includes(copy), `la pestaña incluye «${copy}»`)
  }
  assert.match(tab, /role="group"[\s\S]{0,120}Acciones de la base de datos/, 'las acciones se agrupan con nombre accesible')
  assert.match(tab, /role="status"/, 'estado y avisos se anuncian')
  assert.match(tab, /lg:grid-cols-3/, 'grilla de tres columnas en pantalla ancha')
})

test('las acciones de proyecto y salidas viven al pie de la pestaña, después de la grilla', () => {
  const tab = read('components/proyectos-tab.tsx')
  const calc = read('components/load-calculator.tsx')
  const savedAt = tab.indexOf('<SavedProjectsSection')
  const titleAt = tab.indexOf('Proyecto y salidas')
  assert.ok(savedAt > 0 && titleAt > savedAt, 'la sección «Proyecto y salidas» va después de los proyectos guardados')
  const sectionAt = tab.lastIndexOf('<section', titleAt)
  const sectionEnd = tab.indexOf('</section>', titleAt)
  const bottom = tab.slice(sectionAt, sectionEnd)

  for (const action of ['Cargar proyecto… (.db o .json)', 'Descargar datos', 'Cargar ejemplo', 'Limpiar']) {
    assert.ok(bottom.includes(action), `la sección inferior incluye «${action}»`)
  }
  assert.ok(bottom.indexOf('Cargar proyecto') < bottom.indexOf('Descargar datos'), 'Cargar proyecto abre la sección')
  assert.ok(bottom.indexOf('Descargar datos') < bottom.indexOf('Cargar ejemplo'), 'Descargar datos sigue a Cargar proyecto')
  assert.ok(bottom.indexOf('Cargar ejemplo') < bottom.indexOf('Limpiar'), 'Limpiar queda al final')

  const field = bottom.match(/<Input\s+ref=\{fileInput\}[^]*?\/>/)
  assert.ok(field, 'el selector oculto se monta en la sección inferior')
  assert.match(field[0], /type="file"/)
  assert.match(field[0], /accept="\.db,\.json,application\/json,application\/vnd\.sqlite3,application\/octet-stream"/)
  assert.match(field[0], /className="hidden"/)
  assert.match(field[0], /event\.target\.value = ''/, 'el mismo archivo se puede volver a elegir')
  assert.match(bottom, /aria-label="Limpiar datos del proyecto y memoria técnica"/)
  assert.match(bottom, /variant="destructive"/, 'Limpiar usa la variante de peligro')
  assert.match(bottom, /projectLoad\.kind === 'error' \? 'alert' : 'status'/, 'el aviso de carga conserva su rol')
  assert.match(bottom, /disabled=\{readOnly\}/, 'las acciones respetan el modo de solo lectura')
  assert.match(bottom, /onShowDownload/, 'Descargar datos abre el diálogo de descargas')
  assert.match(bottom, /onReset/, 'Cargar ejemplo llama a reset')
  assert.match(bottom, /onClear/, 'Limpiar llama a clear')

  const panelAt = tab.indexOf('function ActiveProjectPanel(')
  const panelEnd = tab.indexOf('\nfunction SavedProjectsSection(', panelAt)
  const panel = tab.slice(panelAt, panelEnd)
  assert.doesNotMatch(panel, /Cargar proyecto/, 'la fila de acciones del panel ya no duplica Cargar proyecto')
  assert.doesNotMatch(panel, /type="file"/, 'el selector oculto salió del panel')
  for (const action of ['Nuevo proyecto', 'Guardar ahora', 'Descargar copia (.db)', 'Exportar JSON']) {
    assert.ok(panel.includes(action), `el panel conserva «${action}»`)
  }

  assert.match(calc, /onShowDownload=\{\(\) => setShowDownload\(true\)\}/, 'la pestaña abre el diálogo de la calculadora')
  assert.match(calc, /onReset=\{reset\}/, 'la pestaña usa el reset de la calculadora')
  assert.match(calc, /onClear=\{clear\}/, 'la pestaña usa el clear de la calculadora')
  assert.match(calc, /projectLoad=\{projectLoad\}/, 'la pestaña recibe el aviso de carga')
})

test('S5: Cargar proyectos de ejemplo va entre Cargar ejemplo y Limpiar, con aviso accesible', () => {
  const tab = read('components/proyectos-tab.tsx')
  const calc = read('components/load-calculator.tsx')
  const titleAt = tab.indexOf('Proyecto y salidas')
  const sectionAt = tab.lastIndexOf('<section', titleAt)
  const sectionEnd = tab.indexOf('</section>', titleAt)
  const bottom = tab.slice(sectionAt, sectionEnd)

  assert.ok(bottom.includes('Cargar proyectos de ejemplo'), 'la sección inferior incluye el botón')
  assert.ok(bottom.indexOf('Cargar ejemplo') < bottom.indexOf('Cargar proyectos de ejemplo'), 'va después de Cargar ejemplo')
  assert.ok(bottom.indexOf('Cargar proyectos de ejemplo') < bottom.indexOf('>Limpiar<') || bottom.indexOf('Cargar proyectos de ejemplo') < bottom.indexOf('\n          Limpiar'), 'va antes de Limpiar')

  const at = bottom.indexOf('Cargar proyectos de ejemplo')
  const buttonTag = bottom.slice(bottom.lastIndexOf('<Button', at), at)
  assert.match(buttonTag, /variant="outline"/, 'misma familia de botones outline')
  assert.match(buttonTag, /disabled=\{readOnly \|\| loadingExamples\}/, 'deshabilitado en solo lectura y mientras carga')
  assert.match(buttonTag, /onClick=\{\(\) => \{ void handleLoadExamples\(\) \}\}/)
  assert.match(tab, /import \{[^}]*Sparkles[^}]*\} from 'lucide-react'/, 'usa un icono de lucide')

  assert.match(tab, /onLoadExamples: \(\) => Promise<number>/, 'la prop onLoadExamples está tipada')
  assert.match(tab, /<ProjectOutputsSection[\s\S]*?onLoadExamples=\{onLoadExamples\}/, 'ProyectosTab pasa onLoadExamples a la sección')
  assert.match(calc, /onLoadExamples=\{projects\.seedExamples\}/, 'la calculadora pasa projects.seedExamples')

  assert.ok(tab.includes('Se agregó 1 proyecto de ejemplo.'), 'mensaje singular')
  assert.ok(tab.includes('Se agregaron ${created} proyectos de ejemplo.'), 'mensaje plural con el número')
  assert.ok(tab.includes('Los proyectos de ejemplo ya están en la lista.'), 'mensaje sin novedades')
  assert.ok(tab.includes('No se pudieron cargar los proyectos de ejemplo.'), 'mensaje de error')
  assert.match(bottom, /role=\{examplesStatus\.kind === 'error' \? 'alert' : 'status'\}/, 'el aviso se anuncia')
})

test('E4: el enlace Descargar ejemplos (.db) va entre Cargar proyectos de ejemplo y Limpiar y funciona en solo lectura', () => {
  const tab = read('components/proyectos-tab.tsx')
  const titleAt = tab.indexOf('Proyecto y salidas')
  const sectionAt = tab.lastIndexOf('<section', titleAt)
  const sectionEnd = tab.indexOf('</section>', titleAt)
  const bottom = tab.slice(sectionAt, sectionEnd)

  const examplesAt = bottom.indexOf('Descargar ejemplos (.db)')
  assert.ok(examplesAt > 0, 'la sección inferior incluye el enlace de descarga')
  assert.ok(bottom.indexOf('Cargar proyectos de ejemplo') < examplesAt, 'va después de Cargar proyectos de ejemplo')
  const cleanAt = bottom.indexOf('aria-label="Limpiar datos del proyecto y memoria técnica"')
  assert.ok(cleanAt > examplesAt, 'va antes de Limpiar')

  const buttonStart = bottom.lastIndexOf('<Button', examplesAt)
  const buttonTag = bottom.slice(buttonStart, examplesAt)
  assert.match(buttonTag, /variant="outline"/, 'misma familia de botones outline')
  assert.match(buttonTag, /nativeButton=\{false\}/, 'Base UI renderiza un ancla, no un botón nativo')
  assert.match(buttonTag, /render=\{<a href="\/ejemplos\/demo\.db" download>/, 'descarga el .db estático con <a download>')
  assert.match(buttonTag, /<Download /, 'usa el icono de descarga')
  assert.match(bottom, /Descargar ejemplos \(\.db\)<\/a>\}/, 'el texto del enlace es su contenido accesible')
  assert.doesNotMatch(buttonTag, /disabled=/, 'no se deshabilita en solo lectura')
  assert.doesNotMatch(buttonTag, /readOnly/, 'no depende del modo de solo lectura')
})

test('S1/S2/S4: la lista de proyectos ofrece el selector «Ordenar por» con las tres opciones', () => {
  const tab = read('components/proyectos-tab.tsx')
  const calc = read('components/load-calculator.tsx')

  assert.match(tab, /import \{[^}]*sortProjects[^}]*\} from '\.\.\/lib\/proyectos-sort\.ts'/)
  assert.match(tab, /import \{[^}]*type ProjectSort[^}]*\} from '\.\.\/lib\/proyectos-sort\.ts'/, 'la pestaña tipa el orden')
  assert.match(tab, /sort: ProjectSort/, 'ProyectosTabProps suma sort')
  assert.match(tab, /onSortChange: \(sort: ProjectSort\) => void/, 'ProyectosTabProps suma onSortChange')
  assert.match(tab, /sortProjects\(projects, sort\)/, 'la sección ordena con el módulo puro y no con un comparador propio')
  assert.doesNotMatch(tab, /ordenados por última modificación/, 'el texto viejo del orden fijo desaparece')
  assert.doesNotMatch(tab, /right\.updatedAt - left\.updatedAt/, 'no queda el sort fijo inline')

  assert.match(tab, /<label htmlFor="proyectos-sort"[^>]*>Ordenar por<\/label>/, 'la etiqueta visible nombra el control')
  assert.match(tab, /<select[\s\S]{0,200}id="proyectos-sort"/, 'el control es un select nativo con la etiqueta asociada')
  for (const option of [
    '<option value="recent">Más recientes</option>',
    '<option value="oldest">Más antiguos</option>',
    '<option value="alpha">A–Z</option>',
  ]) {
    assert.ok(tab.includes(option), `el selector ofrece «${option}»`)
  }
  assert.match(tab, /projectCountLabel\(projects\.length\)\} · \{activeCount\} activo/, 'el contador sigue en la fila del encabezado')

  assert.match(calc, /sort=\{projectSort\}/, 'la calculadora pasa el orden a la pestaña')
  assert.match(calc, /onSortChange=\{setProjectSort\}/, 'la calculadora conecta el cambio de orden')
})

test('las tarjetas muestran el sello de croquis en el encabezado junto al chip Activo', () => {
  const tab = read('components/proyectos-tab.tsx')
  assert.match(tab, /import \{ CroquisSeal \} from '@\/components\/croquis-seal'/, 'la pestaña importa el sello')
  assert.match(tab, /import \{ croquisSpec \} from '\.\.\/lib\/croquis\.ts'/, 'el sello deriva su spec con croquisSpec')

  const cardAt = tab.indexOf('function ProjectCard(')
  assert.ok(cardAt > 0, 'ProjectCard existe')
  const card = tab.slice(cardAt)
  const headerAt = card.indexOf('<div className="flex items-start justify-between gap-2">')
  const headerEnd = card.indexOf('<p className="flex flex-wrap gap-x-4', headerAt)
  assert.ok(headerAt > 0 && headerEnd > headerAt, 'la cabecera de la tarjeta se puede aislar')
  const header = card.slice(headerAt, headerEnd)

  assert.match(header, /<div className="flex shrink-0 items-center gap-1\.5">/, 'el grupo de marcas agrupa chip y sello')
  assert.match(header, /Activo/, 'el chip Activo sigue en la cabecera')
  assert.match(header, /<CroquisSeal spec=\{croquisSpec\(project\.croquis\)\} \/>/, 'el sello recibe el croquis del resumen')
  assert.ok(header.indexOf('Activo') < header.indexOf('<CroquisSeal'), 'el sello va junto al chip Activo')
  assert.match(header, /\{isActive && \([\s\S]*?Activo[\s\S]*?\)\}\s*<CroquisSeal/, 'en tarjetas no activas sólo se muestra el sello')
})

test('S1/S4: la tarjeta tiene hover, foco visible y un botón de nombre con overlay', () => {
  const tab = read('components/proyectos-tab.tsx')
  const cardAt = tab.indexOf('function ProjectCard(')
  assert.ok(cardAt > 0, 'ProjectCard existe')
  const card = tab.slice(cardAt)

  assert.match(card, /<article[\s\S]{0,300}className=\{`relative flex min-w-0 flex-col/, 'la tarjeta es relative para el overlay')
  assert.match(
    card,
    /isActive \? ' border-brand ring-1 ring-brand' : ' border-line transition-colors hover:border-brand-line hover:bg-brand-soft\/40'/,
    'solo la tarjeta inactiva tiene hover y borde de marca',
  )
  const articleTag = card.slice(card.indexOf('<article'), card.indexOf('>', card.indexOf('<article')))
  const activeBranch = articleTag.slice(articleTag.indexOf('isActive ?'))
  assert.doesNotMatch(activeBranch.slice(0, activeBranch.indexOf(':')), /hover:/, 'la tarjeta activa no cambia de fondo al pasar el mouse')

  const headingAt = card.indexOf('<h4 id={headingId}')
  assert.ok(headingAt > 0, 'el heading conserva su id para aria-labelledby')
  const headingEnd = card.indexOf('</h4>', headingAt)
  const heading = card.slice(headingAt, headingEnd)
  const buttonAt = heading.indexOf('<button')
  assert.ok(buttonAt > 0, 'el botón del nombre vive dentro del h4')
  const nameButton = heading.slice(buttonAt)
  const className = nameButton.match(/className="([^"]*)"/)
  assert.ok(className, 'el botón del nombre tiene clases')
  for (const token of [
    'rounded-control',
    'text-left',
    'after:absolute',
    'after:inset-0',
    "after:content-['']",
    'focus-visible:outline-2',
    'focus-visible:outline-offset-2',
    'focus-visible:outline-brand',
  ]) {
    assert.ok(className[1].split(/\s+/).includes(token), `el botón del nombre incluye «${token}»`)
  }
  assert.match(nameButton, /type="button"/)
  assert.doesNotMatch(nameButton, /aria-label/, 'el botón no agrega un aria-label al nombre accesible')
  assert.match(nameButton, /disabled=\{isActive \|\| readOnly \|\| renaming \|\| confirmingDelete\}/, 'las guardas deshabilitan el botón del nombre')
  assert.match(nameButton, /onClick=\{\(\) => \{ void onOpen\(\) \}\}/, 'el botón del nombre abre el proyecto')
  assert.match(heading, /\{project\.name\}\s*<\/button>/, 'el nombre del proyecto es el único texto del botón')
  assert.match(heading, /<\/button>\s*$/, 'el botón cierra dentro del h4')

  assert.match(card, /<form className="relative z-10 flex min-w-0 flex-1 flex-col gap-2"/, 'el formulario de renombre queda sobre el overlay')
  assert.match(card, /<div role="group" aria-label="Confirmar eliminación de proyecto" className="relative z-10 mt-auto rounded-card border border-danger/, 'la confirmación de borrado queda sobre el overlay')
  assert.match(card, /<div className="relative z-10 mt-auto flex flex-wrap gap-1\.5 pt-2">/, 'la fila de acciones queda sobre el overlay')
})

test('el header ya no monta el switcher: la pestaña Proyectos lo reemplaza', () => {
  const calc = read('components/load-calculator.tsx')
  const switcher = read('components/project-switcher.tsx')

  assert.doesNotMatch(calc, /<ProjectSwitcher/, 'el header no monta el selector')
  assert.doesNotMatch(calc, /import \{[^}]*ProjectSwitcher[^}]*\} from '@\/components\/project-switcher'/)
  assert.match(calc, /<ProyectosTab/, 'la calculadora monta la pestaña Proyectos')
  assert.match(switcher, /export function ProjectStatusBanner/)
  assert.ok(switcher.includes('El proyecto está abierto en otra pestaña'))
  assert.ok(switcher.includes('Tomar control'))
  assert.doesNotMatch(switcher, /export function ProjectSwitcher/, 'sin código muerto del selector')
})

test('S1 (L12): el orden visible se congela por clave y no se reordena al abrir un proyecto', () => {
  const tab = read('components/proyectos-tab.tsx')
  assert.match(tab, /import \{[^}]*useMemo[^}]*\} from 'react'/, 'la sección usa useMemo para congelar el orden')
  assert.match(tab, /import \{[^}]*projectOrderKey[^}]*\} from '\.\.\/lib\/proyectos-sort\.ts'/, 'la clave sale del módulo puro')
  assert.match(tab, /projectOrderKey\(projects, sort\)/, 'la clave combina criterio y proyectos')
  assert.match(tab, /useMemo\([\s\S]{0,200}\[orderKey\]/, 'el orden se memoriza por clave, no por updatedAt')
  assert.doesNotMatch(tab, /const sortedProjects = sortProjects\(projects, sort\)/, 'no se reordena la lista en cada render')
})
