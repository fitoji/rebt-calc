import assert from 'node:assert/strict'
import test from 'node:test'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { exampleProjects } from '../lib/project-examples.ts'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = p => readFileSync(path.join(root, p), 'utf8')

const dialogPath = path.join(root, 'components/examples-choice-dialog.tsx')
const calc = read('components/load-calculator.tsx')

test('el diálogo de primer arranque usa ui/dialog con título y descripción accesibles', () => {
  assert.ok(existsSync(dialogPath), 'components/examples-choice-dialog.tsx existe')
  const dialog = read('components/examples-choice-dialog.tsx')
  assert.match(dialog, /^'use client'/)
  assert.match(dialog, /import \{ Button \} from '@\/components\/ui\/button'/)
  assert.match(dialog, /import \{ Dialog, DialogContent, DialogDescription, DialogTitle \} from '@\/components\/ui\/dialog'/)
  assert.match(dialog, /<Dialog open=\{open\} onOpenChange=\{handleOpenChange\}>/)
  assert.match(dialog, /<DialogContent showCloseButton=\{false\}/)
  assert.match(dialog, /<DialogTitle id="examples-choice-title"[^>]*>¿Cargar proyectos de ejemplo\?<\/DialogTitle>/)
  assert.match(dialog, /<DialogDescription id="examples-choice-description"[^>]*>[\s\S]*?<\/DialogDescription>/)
  assert.ok(dialog.includes('cuatro proyectos'), 'la descripción explica que son cuatro proyectos de ejemplo')
  assert.ok(dialog.includes('una sola vez'), 'la descripción aclara que se pregunta una sola vez')
  assert.doesNotMatch(dialog, /<DialogClose\b/, 'sin botón X: la elección se hace con las dos acciones')
})

test('las acciones son Cargar 4 proyectos de ejemplo (primaria, primero) y Empezar vacío', () => {
  const dialog = read('components/examples-choice-dialog.tsx')
  const seedLabel = '>Cargar 4 proyectos de ejemplo</Button>'
  const dismissLabel = '>Empezar vacío</Button>'
  const seedAt = dialog.indexOf(seedLabel)
  const dismissAt = dialog.indexOf(dismissLabel)
  assert.ok(seedAt > 0 && dismissAt > seedAt, 'la primaria va primero en el DOM')

  const seedTag = dialog.slice(dialog.lastIndexOf('<Button', seedAt), seedAt)
  const dismissTag = dialog.slice(dialog.lastIndexOf('<Button', dismissAt), dismissAt)
  assert.match(seedTag, /variant="default"/, 'Cargar es la acción primaria')
  assert.match(seedTag, /disabled=\{pending != null\}/)
  assert.match(seedTag, /onClick=\{\(\) => \{ void run\('seed', onSeedExamples\) \}\}/)
  assert.match(dismissTag, /variant="outline"/, 'Empezar vacío es la acción secundaria')
  assert.match(dismissTag, /disabled=\{pending != null\}/)
  assert.match(dismissTag, /onClick=\{\(\) => \{ void run\('dismiss', onDismissExamples\) \}\}/)
})

test('lista los cuatro ejemplos desde exampleProjects() sin duplicar sus nombres', () => {
  const dialog = read('components/examples-choice-dialog.tsx')
  const examples = exampleProjects()
  assert.equal(examples.length, 4)
  assert.equal(new Set(examples.map(example => example.name)).size, 4, 'cuatro nombres únicos')

  assert.match(dialog, /import \{ exampleProjects \} from '\.\.\/lib\/project-examples\.ts'/)
  assert.match(dialog, /\{exampleProjects\(\)\.map\(example => \(/)
  assert.match(dialog, /key=\{example\.slug\}/)
  assert.match(dialog, /\{example\.name\}/)
  assert.match(dialog, /\{example\.description\}/)

  for (const example of examples) {
    assert.ok(example.name.length > 0, 'cada ejemplo trae nombre')
    assert.ok((example.description ?? '').length > 0, 'cada ejemplo trae la línea descriptiva que el diálogo muestra')
    assert.ok(!dialog.includes(example.name), `el nombre «${example.name}» no se duplica en el componente: sale de exampleProjects()`)
  }
})

test('Escape y clic fuera cierran el diálogo llamando a onDismissExamples', () => {
  const dialog = read('components/examples-choice-dialog.tsx')
  assert.match(dialog, /const handleOpenChange = \(nextOpen: boolean\) => \{[\s\S]*?if \(nextOpen \|\| pending != null\) return[\s\S]*?void run\('dismiss', onDismissExamples\)[\s\S]*?\}/,
    'onOpenChange sólo actúa al cerrar y delega en la misma acción que «Empezar vacío»')
  assert.match(dialog, /<Dialog open=\{open\} onOpenChange=\{handleOpenChange\}>/)
})

test('mientras una acción está pendiente ambas se deshabilitan e ignoran clics repetidos', () => {
  const dialog = read('components/examples-choice-dialog.tsx')
  assert.match(dialog, /const \[pending, setPending\] = useState<'seed' \| 'dismiss' \| null>\(null\)/)
  assert.match(dialog, /if \(pending != null\) return/)
  assert.match(dialog, /setPending\(kind\)/)
  assert.equal((dialog.match(/disabled=\{pending != null\}/g) ?? []).length, 2, 'los dos botones comparten el estado ocupado')
})

test('el diálogo usa sólo tokens semánticos y los radios del sistema', () => {
  const dialog = read('components/examples-choice-dialog.tsx')
  const rawPalette = /\b(?:bg|text|border(?:-[lrtb])?|ring|divide|from|to|via|fill|stroke|shadow)-(?:slate|cyan|emerald|violet|amber|red|white|black)(?:-\d{2,3})?(?:\/\d{1,3})?\b/
  assert.doesNotMatch(dialog, rawPalette, 'sin paleta cruda de Tailwind')
  assert.doesNotMatch(dialog, /\b(?:bg|text|border|ring)-\[(?:#|rgb|hsl|oklch)/, 'sin colores arbitrarios')
  assert.doesNotMatch(dialog, /rounded-(?:xl|2xl|3xl)\b/, 'radios semánticos, no sueltos')
  assert.doesNotMatch(dialog, /shadow-(?:sm|xl|2xl)\b/, 'relieve semántico')
  for (const token of ['rounded-panel', 'bg-paper', 'text-ink', 'border-line', 'text-ink-faint', 'rounded-control', 'shadow-panel']) {
    assert.ok(dialog.includes(token), `usa el token semántico ${token}`)
  }
})

test('la calculadora monta el diálogo con la elección de la sesión, fuera de las Tabs', () => {
  assert.match(calc, /import \{ ExamplesChoiceDialog \} from '@\/components\/examples-choice-dialog'/)
  const mount = '<ExamplesChoiceDialog open={projects.needsExamplesChoice} onSeedExamples={async () => { await projects.seedExamples() }} onDismissExamples={projects.dismissExamples} />'
  assert.ok(calc.includes(mount), 'montaje exacto con las acciones de la sesión')
  assert.equal((calc.match(/<ExamplesChoiceDialog\b/g) ?? []).length, 1, 'un solo montaje')

  const at = calc.indexOf(mount)
  const renderAt = calc.indexOf('export function LoadCalculator()')
  const tabsAt = calc.indexOf('<Tabs ')
  const tabsEnd = calc.indexOf('</Tabs>', tabsAt)
  assert.ok(at > renderAt, 'se monta en el render de la calculadora')
  assert.ok(at < tabsAt || at > tabsEnd, 'fuera de las Tabs')
  assert.match(calc, /if \(!model\.storageLoaded && !model\.projects\.needsExamplesChoice\)/, 'el armazón se muestra para que el diálogo aparezca mientras se decide')
})

test('hidratación/siembra y autosave salen temprano mientras se decide, sin romper el fallback', () => {
  const hydrationStart = calc.indexOf('// Restauración:')
  const hydrationBlock = calc.slice(hydrationStart, calc.indexOf('const projectPayload = useMemo', hydrationStart))
  assert.ok(hydrationBlock.length > 0, 'bloque de restauración localizado')
  assert.match(hydrationBlock, /if \(!projects\.loaded\) return\s*if \(projects\.needsExamplesChoice\) return/, 'la restauración no hidrata ni siembra mientras se decide')
  assert.match(hydrationBlock, /projects\.loaded, projects\.needsExamplesChoice, projects\.fallback\.active, projects\.activeProject/, 'la dependencia despierta la hidratación al elegir')
  assert.match(hydrationBlock, /projects\.fallback\.active \? null : projects\.activeProject/, 'el camino fallback sigue leyendo localStorage')
  const activeStart = hydrationBlock.indexOf('if (active != null) {')
  const activeEnd = hydrationBlock.indexOf('} else {', activeStart)
  assert.ok(activeStart > 0 && activeEnd > activeStart, 'la rama del proyecto activo se puede aislar')
  const activeBranch = hydrationBlock.slice(activeStart, activeEnd)
  assert.doesNotMatch(activeBranch, /seedExampleProject|opensWithExample/, 'con la base multi-proyecto activa un proyecto vacío no se rellena con el ejemplo')
  assert.match(activeBranch, /applyProject\(active\.payload, info, null\)/, 'la fila activa se aplica tal cual, también vacía')
  assert.match(activeBranch, /const keepClearedMark = !restored && marksClearedProject\(window\.localStorage\)/, 'la marca de vaciado deliberado se conserva')
  assert.match(hydrationBlock, /if \(projects\.fallback\.active && opensWithExample\(window\.localStorage, restored\)\) seedExampleProject\(\)/, 'el fallback sin IndexedDB conserva su arranque de ejemplo')

  const autosaveStart = calc.indexOf('// Autosave debounced')
  const autosaveBlock = calc.slice(autosaveStart, calc.indexOf('// «Guardar ahora»', autosaveStart))
  assert.ok(autosaveBlock.length > 0, 'bloque de autosave localizado')
  assert.match(autosaveBlock, /if \(projects\.needsExamplesChoice\) return\s*if \(!storageLoaded\) return/, 'el autosave no agenda ni guarda mientras se decide')
  assert.match(autosaveBlock, /hydratedProjectId, projects\.activeProjectId, projects\.fallback\.active, projects\.readOnly, projects\.needsExamplesChoice/, 'la dependencia reanuda el autosave al elegir')
  assert.match(autosaveBlock, /if \(projects\.fallback\.active \|\| projects\.readOnly\) return/, 'el autosave del fallback conserva su guarda')
})

test('D3: «Cargar ejemplo» (reset) y «Limpiar» (clear) siguen disponibles en ambos modos', () => {
  const resetStart = calc.indexOf('const reset = () => {')
  const resetEnd = calc.indexOf('\n  }', resetStart)
  assert.ok(resetStart > 0 && resetEnd > resetStart, 'reset() localizado')
  assert.match(calc.slice(resetStart, resetEnd), /seedExampleProject\(\)/, 'Cargar ejemplo sigue sembrando el edificio de ejemplo')

  const clearStart = calc.indexOf('const clear = () => {')
  const clearEnd = calc.indexOf('\n  }', clearStart)
  assert.ok(clearStart > 0 && clearEnd > clearStart, 'clear() localizado')
  const clearBody = calc.slice(clearStart, clearEnd)
  assert.match(clearBody, /clearProjectData\(window\.localStorage\)/, 'Limpiar sigue vaciando las claves del proyecto')
  assert.match(clearBody, /setClearedProjectMark\(window\.localStorage, true\)/, 'Limpiar conserva la marca de vaciado')
})
