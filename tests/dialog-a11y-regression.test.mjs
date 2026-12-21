import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { readAppCss } from './css-source.mjs'
import { CALCULATOR_UI_FILES, readCalculatorUi } from './calculator-source.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = p => readFileSync(path.join(root, p), 'utf8')
const count = (text, re) => text.match(re)?.length ?? 0

const calc = readCalculatorUi()
const settingsDialog = read('components/calculation-settings-dialog.tsx')
const projectInfoDialog = read('components/project-info-dialog.tsx')
const downloadDialog = read('components/download-dialog.tsx')
const examplesChoiceDialog = read('components/examples-choice-dialog.tsx')
const calculatorDialogs = [calc, settingsDialog, projectInfoDialog, downloadDialog, examplesChoiceDialog].join('\n')
const administrativePanel = read('components/administrative-panel.tsx')
const dialog = read('components/ui/dialog.tsx')
const button = read('components/ui/button.tsx')
const globals = readAppCss()

test('S-dialog: all 4 calculator dialogs are controlled Base UI Dialog roots', () => {
  const roots = calculatorDialogs.match(/<Dialog\s+open=\{[^}]+\}\s+onOpenChange=\{[^}]+\}>/g) ?? []
  assert.equal(roots.length, 4, 'four <Dialog open= onOpenChange=> roots')
  assert.equal(count(calculatorDialogs, /<DialogContent\b/g), 4, 'one DialogContent per dialog')
  assert.equal(count(calculatorDialogs, /<DialogTitle\b/g), 4, 'DialogTitle per dialog (accessible name)')
  assert.equal(count(calculatorDialogs, /<DialogDescription\b/g), 4, 'DialogDescription per dialog')
})

test('S-dialog: the data dialogs ship a custom DialogClose and every dialog disables the default one', () => {
  const dialogsWithClose = [calc, settingsDialog, projectInfoDialog, downloadDialog].join('\n')
  const closes = dialogsWithClose.match(/<DialogClose\b[^>]*>/g) ?? []
  assert.equal(closes.length, 3, 'one custom close button per editable/download dialog; example choice closes only through its two actions')
  for (const close of closes) {
    assert.match(close, /aria-label="Cerrar [^"]+"/, `close button keeps a Spanish aria-label: ${close.slice(0, 80)}`)
  }
  assert.equal(count(calculatorDialogs, /showCloseButton=\{false\}/g), 4, 'default English close button disabled on every dialog')
})

test('S-dialog: no hand-rolled dialog scaffolding survives', () => {
  for (const leftover of [/useDialogFocus/, /role="dialog"/, /role="presentation"/,
    /DialogRef/, /TriggerRef/, /useRef\(/, /getFocusableElements/, /handleKeyDown/, /aria-modal/]) {
    assert.doesNotMatch(calculatorDialogs, leftover, `leftover removed: ${leftover}`)
  }
})

test('S-dialog: dialog primitive still traps focus, closes on Escape and sets initial focus', () => {
  assert.match(dialog, /from "@base-ui\/react\/dialog"/, 'Base UI dialog primitive')
  assert.match(dialog, /<DialogPortal>\s*<DialogOverlay\s*\/>/, 'content is portalled with an overlay')
  assert.doesNotMatch(dialog, /modal\s*=/, 'no modal opt-out that would disable the focus trap')
  assert.doesNotMatch(dialog, /initialFocus\s*=\s*\{?\s*(false|null|undefined)/, 'initial focus not disabled')
  assert.doesNotMatch(dialog, /onKeyDown|onEscapeKeyDown|preventDefault/, 'no key-event swallowing wrapper')
  assert.match(dialog, /function DialogClose[\s\S]*DialogPrimitive\.Close/, 'DialogClose is the primitive')
})

test('S-button: every py-3 full-width action button cancels the base h-8', () => {
  assert.match(button, /default:\s*"h-8 /, 'base size still declares h-8 (so h-auto is required)')
  const buttons = calculatorDialogs.match(/<Button\b[^>]*>/g) ?? []
  const action = buttons.filter(tag => /w-full/.test(tag) && /py-3/.test(tag))
  assert.equal(action.length, 9, 'nine full-width multiline action buttons: the four downloads, the data dialogs and the two example-choice actions; the rail project-info button went with its dialog')
  for (const tag of action) {
    assert.match(tag, /\bh-auto\b/, `action button needs h-auto so h-8 cannot squeeze py-3: ${tag.slice(0, 90)}`)
  }
  const fullWidth = buttons.filter(tag => /w-full/.test(tag))
  for (const tag of fullWidth) {
    assert.match(tag, /\bh-auto\b/, `every w-full button keeps h-auto: ${tag.slice(0, 90)}`)
  }
})

test('S-select: ChoiceSelect tolerates a null onValueChange payload', () => {
  assert.ok(settingsDialog.includes('onValueChange={next => onChange(next == null ? value : String(next))}'),
    'null-safe String() wrapper keeps typed values intact')
  assert.match(settingsDialog, /function SelectTrigger|SelectTrigger id=\{id\}/, 'trigger still accepts an id for label association')
})

test('S-label: IRVE radios keep htmlFor <-> id association', () => {
  assert.match(calc, /htmlFor=\{`irve-\$\{i \+ 1\}`\}/, 'FieldLabel points at the radio id')
  assert.match(calc, /<RadioGroupItem id=\{`irve-\$\{i \+ 1\}`\} value=\{i \+ 1\}/, 'RadioGroupItem renders the matching id')
  assert.equal(count(calc, /<RadioGroupItem\b/g), 1, 'one RadioGroupItem template renders all three options')
  assert.equal(count(calc, /<FieldLabel\b/g), 1, 'one FieldLabel template per option')
})

test('S-label: LabeledInput and SettingInput keep implicit label association', () => {
  const helperSources = { LabeledInput: calc, SettingInput: settingsDialog }
  for (const [helper, source] of Object.entries(helperSources)) {
    const body = source.match(new RegExp(`function ${helper}\\([^]*?\\n`))?.[0] ?? ''
    assert.match(body, /<label>/, `${helper} wraps its control in a <label>`)
    assert.match(body, /<Input\b/, `${helper} renders the shadcn Input inside that label`)
  }
})

test('S-css: legacy helper classes are gone and nothing still references them', () => {
  assert.match(globals, /\.label\s*\{/, '.label kept for dt/label typography')
  for (const gone of ['.field', '.action-primary', '.action-secondary']) {
    assert.doesNotMatch(globals, new RegExp(`\\${gone}\\s*\\{`), `${gone} removed from globals`)
  }
  const own = ['app/page.tsx', 'app/layout.tsx', ...CALCULATOR_UI_FILES,
    'components/calculation-settings-dialog.tsx', 'components/project-info-dialog.tsx', 'components/download-dialog.tsx',
    'components/examples-choice-dialog.tsx']
    .filter(f => { try { read(f); return true } catch { return false } })
    .map(read).join('\n')
  assert.doesNotMatch(own, /className="field[\s"]|action-primary|action-secondary/, 'no orphaned class references')
  // Los campos del membrete salieron del diálogo al panel compartido: el rótulo
  // `.label` se sigue usando en los dos sitios, así que se cuentan juntos. El panel
  // declara una sola plantilla de campo, así que sus doce rótulos son dos usos.
  // Los tres `<dt className="label">` del diálogo del ITA se fueron con él al panel
  // de tablas, que rotula sus columnas en el encabezado de la tabla.
  const legacyLabelUses = count(calc, /className="label"/g) + count(administrativePanel, /className="label"/g) + count(projectInfoDialog, /className="label"/g)
  assert.ok(legacyLabelUses >= 8, `.label still used by the migrated markup (${legacyLabelUses} sites)`)
})

test('S-theme: the OS color scheme never flips the app by itself', () => {
  assert.doesNotMatch(globals, /@media\s*\(prefers-color-scheme:\s*dark\)/,
    'no OS-driven dark token flip: the explicit .dark class is the only switch')
  assert.match(globals, /\.dark\s*\{/, '.dark block drives the opt-in night mode')
})
