import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  ELECTRIC_BORDER_MODES,
  electricBorderModeLabel,
  resolveElectricBorderMode,
} from '../lib/electric-border-mode.ts'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = p => readFileSync(path.join(root, p), 'utf8')

test('the electric border mode only accepts the three real values', () => {
  assert.deepEqual([...ELECTRIC_BORDER_MODES], ['on', 'off', 'intro'])
  assert.equal(resolveElectricBorderMode('on'), 'on')
  assert.equal(resolveElectricBorderMode('off'), 'off')
  assert.equal(resolveElectricBorderMode('intro'), 'intro')
  assert.equal(resolveElectricBorderMode('other'), 'intro', 'unknown values fall back to intro')
  assert.equal(resolveElectricBorderMode(null), 'intro')
})

test('the electric border labels name the three states', () => {
  assert.equal(electricBorderModeLabel('on'), 'On')
  assert.equal(electricBorderModeLabel('off'), 'Off')
  assert.equal(electricBorderModeLabel('intro'), 'Solo intro')
})

test('the header menu exposes the three states and persists the choice', () => {
  const calc = read('components/load-calculator.tsx')
  assert.ok(calc.includes('ELECTRIC_BORDER_MODE_STORAGE_KEY'), 'the choice is persisted')
  assert.ok(calc.includes('changeElectricBorderMode'), 'the menu changes the mode')
  assert.ok(calc.includes('electricBorderMode={electricBorderMode}'), 'the header receives the mode')
  assert.ok(calc.includes('mode={electricBorderMode}'), 'the layer receives the mode')
  assert.ok(calc.includes("replayKey={electricBorderMode === 'intro' ? activeTabValue : 'steady'}"), 'the intro-only mode replays on every tab change')
})

test('the intro mode wipes from start to end and closes the effect after one second', () => {
  const layer = read('components/electric-card-borders.tsx')
  assert.match(layer, /const INTRO_ONLY_MS = 1000/, 'the intro-only window lasts one second')
  assert.match(layer, /mode === 'intro'/, 'the layer honors the intro-only mode')
  assert.match(layer, /introPhase <= 0\.5/, 'the first half grows the intro and the second half wipes it')
  assert.match(layer, /showFrom = \(geometry\.perimeter \/ 2\) \* wipe/, 'the wipe advances from the start to the end')
  assert.match(layer, /traceOutline\(geometry, showLimit, showFrom\)/, 'the outline is clipped by the wipe')
  assert.match(layer, /clearSurface\(\)/, 'the effect clears itself when the window ends')
})
