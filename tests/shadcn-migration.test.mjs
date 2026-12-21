import assert from 'node:assert/strict'
import test from 'node:test'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { readAppCss } from './css-source.mjs'
import { readCalculatorUi } from './calculator-source.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = p => readFileSync(path.join(root, p), 'utf8')

const calc = readCalculatorUi()
const settingsDialog = read('components/calculation-settings-dialog.tsx')
const projectInfoDialog = read('components/project-info-dialog.tsx')
const downloadDialog = read('components/download-dialog.tsx')
const examplesChoiceDialog = read('components/examples-choice-dialog.tsx')
const calculatorUi = [calc, settingsDialog, projectInfoDialog, downloadDialog, examplesChoiceDialog].join('\n')
const globals = readAppCss()

const occurrences = (text, pattern) => text.match(pattern)?.length ?? 0

test('calculator imports shadcn primitives from components/ui', () => {
  for (const name of ['button', 'dialog', 'field', 'input', 'radio-group', 'select', 'table']) {
    assert.ok(calculatorUi.includes(`@/components/ui/${name}`), `imports @/components/ui/${name}`)
  }
  for (const name of ['button', 'dialog', 'field', 'input', 'label', 'radio-group', 'select', 'separator', 'table']) {
    assert.ok(existsSync(path.join(root, 'components/ui', `${name}.tsx`)), `${name}.tsx installed`)
  }
})

test('hand-rolled dialog scaffolding replaced by shadcn Dialog', () => {
  assert.doesNotMatch(calculatorUi, /role="dialog"/, 'no hand-rolled dialog roles')
  assert.doesNotMatch(calculatorUi, /role="presentation"/, 'no hand-rolled overlay backdrops')
  assert.doesNotMatch(calculatorUi, /useDialogFocus/, 'focus and Escape handled by Base UI')
  assert.doesNotMatch(calculatorUi, /DialogRef|TriggerRef/, 'manual dialog refs removed')
  assert.equal(occurrences(calculatorUi, /<Dialog open=/g), 4, 'four Dialog roots')
  assert.equal(occurrences(calculatorUi, /<DialogTitle/g), 4, 'DialogTitle per dialog')
  assert.equal(occurrences(calculatorUi, /<DialogDescription/g), 4, 'DialogDescription per dialog')
  assert.equal(occurrences(calculatorUi, /showCloseButton=\{false\}/g), 4, 'default close button disabled on every dialog')
  assert.ok(occurrences(calculatorUi, /aria-label="Cerrar/g) >= 3, 'close buttons keep Spanish labels')
})

test('native controls migrated to shadcn components', () => {
  assert.doesNotMatch(calculatorUi, /className="field/, 'legacy .field class usage gone')
  assert.doesNotMatch(calculatorUi, /action-primary|action-secondary|icon-button/, 'legacy action classes gone')
  assert.doesNotMatch(calculatorUi, /<input[\s>]/, 'no native inputs remain')
  assert.doesNotMatch(calculatorUi, /<select[\s>]/, 'no native selects remain')
  assert.doesNotMatch(calculatorUi, /<table[\s>]/, 'no native tables remain')
  assert.equal(occurrences(calculatorUi, /<button[\s>]/g), 2, 'only the two card trigger buttons stay native')
  assert.ok(occurrences(calculatorUi, /<Button[\s>]/g) >= 27, 'shadcn Button used for every other button')
  assert.ok(occurrences(calculatorUi, /<Table[ >]/g) >= 3, 'shadcn tables used throughout')
  assert.ok(settingsDialog.includes('function ChoiceSelect'), 'ChoiceSelect helper defined')
  assert.ok(occurrences(calculatorUi, /<ChoiceSelect[ >]/g) >= 6, 'six ChoiceSelect usages')
  assert.doesNotMatch(calculatorUi, /function Input\(/, 'local Input renamed to avoid the shadcn collision')
  assert.ok(calc.includes('function LabeledInput'), 'LabeledInput helper present')
})

test('IRVE radios use FieldSet and RadioGroup with label association', () => {
  assert.ok(calc.includes('<FieldSet>'), 'FieldSet wraps the radio group')
  assert.ok(calc.includes('<FieldLegend'), 'FieldLegend replaces the bare label')
  assert.ok(calc.includes('<RadioGroup '), 'RadioGroup controls irveOption')
  assert.ok(calc.includes('<RadioGroupItem'), 'RadioGroupItem renders each option')
  assert.ok(calc.includes('htmlFor={`irve-'), 'FieldLabel points at each radio id')
  assert.ok(calc.includes('onClick={() => setIrveOption(i + 1)}'), 'explicit click keeps selection working')
})

test('globals keep .label but drop migrated helper classes', () => {
  assert.match(globals, /\.label\s*\{/, '.label stays for dt labels')
  assert.doesNotMatch(globals, /\.field\s*\{/, '.field removed')
  assert.doesNotMatch(globals, /\.action-primary\s*\{/, '.action-primary removed')
  assert.doesNotMatch(globals, /\.action-secondary\s*\{/, '.action-secondary removed')
})
