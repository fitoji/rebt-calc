import assert from 'node:assert/strict'
import test from 'node:test'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { lineInputFromState, nominalVoltageFor } from '../lib/line-state.ts'
import { sizeLine } from '../lib/line-sizing.ts'
import { INSTALLATION_SCENARIOS } from '../lib/installation-config.ts'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = file => readFileSync(path.join(root, file), 'utf8')
const fields = read('components/line-fields.tsx')
const results = read('components/line-results.tsx')
const panels = read('components/line-panels.tsx')
const tables = read('components/line-tables-dialog.tsx')
const calc = read('components/load-calculator.tsx')
const diTab = read('components/di-tab.tsx')

const state = overrides => ({
  powerW: 9200, voltageV: 230, cosPhi: 1, lengthM: 20, maxDropPercent: 1,
  method: 'B1', insulation: 'PVC', circuits: 1, protectionA: 0,
  neutralSection: 16, peSection: 16, controlSection: 1.5, tubeDiameter: 40,
  installation: 'air', layout: 'embedded', layers: 1, tubes: 1,
  ...overrides,
})

test('la tensión sale del sistema, no del valor guardado', () => {
  assert.equal(nominalVoltageFor('single-phase'), 230)
  assert.equal(nominalVoltageFor('three-phase'), 400)

  const di = lineInputFromState(state({ voltageV: 380 }), 'single-phase', 'di')
  assert.equal(di.voltageV, 230, 'una monofásica no puede dimensionar a 380 V')

  const lga = lineInputFromState(state({ voltageV: 230 }), 'three-phase', 'lga')
  assert.equal(lga.voltageV, 400, 'una trifásica no puede dimensionar a 230 V')
})

test('el resultado declara la tensión con la que dimensionó', () => {
  const input = lineInputFromState(state(), 'single-phase', 'di')
  const result = sizeLine(input)
  assert.equal(result.voltageV, 230, 'el motor informa la tensión aplicada')
  assert.equal(result.ratedCurrent, 40, 'Ib = 9200 / 230')
})

test('la tensión no ocupa un campo: se lee en la cabecera', () => {
  const modules = [fields, results, panels, tables].join('\n')
  assert.doesNotMatch(modules, /VoltageField/, 'no hay campo de tensión')
  assert.doesNotMatch(modules, /id="lga-voltage"/, 'la LGA no tiene campo de tensión')
  assert.doesNotMatch(modules, /id="di-voltage"/, 'la DI no tiene campo de tensión')
  assert.match(panels, /Trifásica · 400 V/, 'la LGA declara la tensión en la cabecera')
  assert.match(panels, /· \{nominalVoltageFor\(system\)\} V/, 'la DI declara la tensión de su sistema')
})

test('la LGA esconde la potencia hasta que se edita a mano', () => {
  assert.match(panels, /powerMode === 'manual' &&/, 'la potencia aparece sólo en modo manual')
  assert.ok(panels.includes('id="lga-power"'), 'el campo sigue existiendo para el modo manual')
  assert.match(panels, /Potencia automática desde la previsión/, 'el valor automático se lee en la banda')
})

test('la caída máxima es un dato que fija el supuesto de enlace y no tiene selector propio', () => {
  const di = INSTALLATION_SCENARIOS.map(scenario => scenario.di).sort((a, b) => a - b)
  assert.deepEqual(di, [0.5, 1, 1.5], 'ITC-BT-15 sólo publica 0,5, 1 y 1,5 %')
  const lga = INSTALLATION_SCENARIOS.map(scenario => scenario.lga).filter(value => value != null).sort((a, b) => a - b)
  assert.deepEqual(lga, [0.5, 1], 'ITC-BT-14 sólo publica 0,5 y 1 %')

  assert.ok(panels.includes('<DropField id="lga-drop" value={state.maxDropPercent} />'), 'la LGA muestra la caída que fija el supuesto')
  assert.ok(panels.includes('<DropField id="di-drop" value={state.maxDropPercent} help={DI_DROP_HELP} />'), 'la DI muestra la caída y su detalle en hover')
  assert.match(panels, /const DI_DROP_HELP = 'Caída máxima: 0,5 % con contadores en más de un lugar, 1 % con contadores totalmente concentrados y 1,5 % en suministros de un único usuario sin LGA\.'/, 'el texto vive en el hover card, no en la nota del bloque')
  assert.doesNotMatch(`${fields}\n${panels}`, /LineDropSelect|dropOptions/, 'no queda selector de caída')
  assert.doesNotMatch(`${fields}\n${panels}`, /<NumberField id="(lga|di)-drop"/, 'no queda un número libre')

  const dropStart = fields.indexOf('export function DropField')
  const drop = fields.slice(dropStart, fields.indexOf('/**', dropStart))
  assert.doesNotMatch(drop, /<select|onChange|LineDropSelect/, 'el campo de caída es de solo lectura')
  assert.match(drop, /La fija el supuesto de enlace/, 'el campo declara de dónde sale el valor')
  assert.ok(!existsSync(path.join(root, 'components/line-drop-select.tsx')), 'el selector de caída ya no existe')

  assert.match(fields, /from '@ui-sdk\/react\/hover-card'/, 'el detalle usa el HoverCard de UI SDK')
  assert.match(drop, /<HoverCard>/, 'el detalle de la DI se abre en un hover card')
  assert.match(drop, /<HoverCardTrigger[\s\S]*aria-label="Ver detalle de la caída máxima admisible"/, 'el disparador es un botón accesible')
  assert.match(drop, /<HoverCardContent[\s\S]*\{help\}/, 'el contenido es el texto que recibe el campo')
  const diPanel = panels.slice(panels.indexOf('export function DiPanel'))
  assert.doesNotMatch(diPanel, /note=\{<>\s*Caída máxima:/, 'la nota fija de Cables ya no repite el texto de caída')
  assert.match(diPanel, /La sección mínima es de 6 mm² y el hilo de mando de 1,5 mm²\./, 'la nota didáctica de la DI se conserva')
})

test('el card de la DI navega entre derivaciones con flechas', () => {
  assert.ok(panels.includes('aria-label="Derivación anterior"'), 'flecha anterior')
  assert.ok(panels.includes('aria-label="Derivación siguiente"'), 'flecha siguiente')
  assert.match(panels, /derivationIndex <= 0/, 'la anterior se desactiva al principio')
  assert.match(panels, /derivationIndex >= derivationCount - 1/, 'la siguiente se desactiva al final')
  assert.match(calc, /const selectedDerivationIndex = /, 'la calculadora calcula la posición')
  assert.match(diTab, /derivationIndex=\{selectedDerivationIndex\}/, 'pasa la posición al panel')
  assert.match(diTab, /derivationCount=\{derivations\.length\}/, 'pasa el total de derivaciones')
  assert.match(diTab, /onNavigateDerivation=\{navigateDerivation\}/, 'pasa la navegación')
})

test('la potencia de una DI generada se muestra como dato de la previsión', () => {
  assert.match(fields, /function PowerFromForecastField\(/, 'hay un campo de potencia de solo lectura')
  assert.match(fields, /Origen: previsión de cargas/, 'el dato declara su origen')
  assert.match(fields, /Editar en Previsión/, 'ofrece el acceso a la pestaña que la edita')
  assert.match(panels, /powerReadOnly\s*\?/, 'el panel decide entre dato e input')
  assert.match(diTab, /powerReadOnly=\{selectedDerivation != null && selectedDerivation\.sourceKey != null\}/, 'solo las derivaciones generadas lo usan')
  assert.match(calc, /onEditPower=\{\(\) => (?:setActiveTab|changeTab)\('cargas'\)\}/, 'el botón lleva a Previsión')
})
