import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  emptyProjectInfo,
  isProjectInfoEmpty,
  parseStoredProjectInfo,
  parseStoredProjectSort,
  parseStoredSettings,
  parseStoredTabOrder,
} from '../components/use-project-persistence.ts'
import { DEFAULT_CALCULATION_SETTINGS } from '../lib/calculation-settings.ts'
import { PROJECT_SORT_STORAGE_KEY } from '../lib/proyectos-sort.ts'
import { normalizeTabOrder } from '../lib/tab-order.ts'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = file => readFileSync(path.join(root, file), 'utf8')

test('los parámetros guardados se fusionan con los de fábrica y validan la unidad', () => {
  const merged = parseStoredSettings(JSON.stringify({ basicHousingPower: 6000, powerUnit: 'kW' }))
  assert.deepEqual(merged, { ...DEFAULT_CALCULATION_SETTINGS, basicHousingPower: 6000, powerUnit: 'kW' })
  assert.equal(parseStoredSettings('{}').powerUnit, 'W')
  assert.equal(parseStoredSettings(JSON.stringify({ powerUnit: 'MW' })).powerUnit, 'W', 'una unidad desconocida cae a vatios')
  assert.equal(parseStoredSettings(JSON.stringify({ powerUnit: 'W' })).powerUnit, 'W')
  assert.throws(() => parseStoredSettings('{'), SyntaxError, 'un JSON roto se descarta fuera del helper')
  assert.throws(() => parseStoredSettings('null'), TypeError, 'un valor nulo se descarta fuera del helper')
})

test('el membrete guardado se fusiona con el vacío y detecta si está vacío', () => {
  assert.equal(Object.values(emptyProjectInfo).every(value => value === ''), true)
  assert.equal(isProjectInfoEmpty(emptyProjectInfo), true)
  assert.equal(isProjectInfoEmpty({ ...emptyProjectInfo, companyName: 'Estudio' }), false)

  const parsed = parseStoredProjectInfo(JSON.stringify({ companyName: 'Estudio', phone: '600 000 000' }))
  assert.equal(parsed.companyName, 'Estudio')
  assert.equal(parsed.phone, '600 000 000')
  assert.equal(parsed.logo, '', 'las claves ausentes quedan vacías')
  assert.equal(parsed.distributorName, '')
  assert.throws(() => parseStoredProjectInfo('{'), SyntaxError)
})

test('S2: el número de plantas del proyecto se persiste y se restaura', () => {
  assert.equal(emptyProjectInfo.floors, '')

  const parsed = parseStoredProjectInfo(JSON.stringify({ floors: '5' }))
  assert.equal(parsed.floors, '5')
  assert.equal(parseStoredProjectInfo('{}').floors, '', 'una clave ausente queda vacía')
  assert.equal(isProjectInfoEmpty({ ...emptyProjectInfo, floors: '5' }), false, 'un número declarado cuenta como dato')
})

test('el orden de pestañas guardado se normaliza antes de usarse', () => {
  const raw = JSON.stringify(['di', 'desconocida', 'di', 'cargas'])
  assert.deepEqual(parseStoredTabOrder(raw), normalizeTabOrder(['di', 'desconocida', 'di', 'cargas']))
  assert.deepEqual(parseStoredTabOrder('[]'), normalizeTabOrder([]))
  assert.throws(() => parseStoredTabOrder('{'), SyntaxError)
})

test('S4: el orden de proyectos guardado se normaliza antes de usarse', () => {
  for (const sort of ['recent', 'oldest', 'alpha']) {
    assert.equal(parseStoredProjectSort(JSON.stringify(sort)), sort)
  }
  assert.equal(parseStoredProjectSort(JSON.stringify('por-fecha')), 'recent', 'un valor desconocido cae en más recientes')
  assert.equal(parseStoredProjectSort('null'), 'recent')
  assert.equal(parseStoredProjectSort('3'), 'recent')
  assert.throws(() => parseStoredProjectSort('{'), SyntaxError)
})

test('S4: el orden de proyectos se guarda gateado por su bandera y se cablea en la pestaña', () => {
  const source = read('components/use-project-persistence.ts')
  const calc = read('components/load-calculator.tsx')

  assert.equal(PROJECT_SORT_STORAGE_KEY, 'electrocalc-proyectos-sort')
  assert.match(source, /projectSort: ProjectSort/)
  assert.match(source, /projectSortLoaded: boolean/)
  assert.match(source, /if \(!projectSortLoaded\) return[\s\S]{0,160}window\.localStorage\.setItem\(PROJECT_SORT_STORAGE_KEY, JSON\.stringify\(projectSort\)\)/,
    'la escritura espera a que la preferencia se haya leído')
  assert.match(source, /export function parseStoredProjectSort\(raw: string\): ProjectSort/)
  assert.match(calc, /window\.localStorage\.getItem\(PROJECT_SORT_STORAGE_KEY\)/)
  assert.match(calc, /setProjectSort\(parseStoredProjectSort\(saved\)\)/)
  assert.match(calc, /setProjectSortLoaded\(true\)/)
  assert.match(calc, /useProjectPersistence\(\{[^}]*projectSort,[^}]*projectSortLoaded/)
})

test('la restauración lee el almacenamiento en orden y los guardados lo escriben en orden', () => {
  const source = read('components/use-project-persistence.ts')
  const calc = read('components/load-calculator.tsx')

  assert.match(source, /export function useProjectPersistence\(/)
  assert.match(source, /export function useProjectAutosave\(/)
  assert.match(source, /const SETTINGS_STORAGE_KEY = 'electrocalc-settings'/)
  assert.match(source, /const PROJECT_INFO_STORAGE_KEY = 'electrocalc-project-info'/)

  const restoreMarkers = [
    'window.localStorage.getItem(TAB_ORDER_STORAGE_KEY)',
    'window.localStorage.getItem(PROJECT_SORT_STORAGE_KEY)',
    'window.localStorage.getItem(THEME_STORAGE_KEY)',
    'window.localStorage.getItem(EXPLANATION_MODE_STORAGE_KEY)',
    'loadCalculatorInputs(window.localStorage)',
    'window.localStorage.getItem(SETTINGS_STORAGE_KEY)',
    'window.localStorage.getItem(PROJECT_INFO_STORAGE_KEY)',
  ]
  const restorePositions = restoreMarkers.map(marker => calc.indexOf(marker))
  for (const [index, position] of restorePositions.entries()) {
    assert.ok(position >= 0, `la restauración conserva ${restoreMarkers[index]}`)
  }
  assert.deepEqual([...restorePositions].sort((a, b) => a - b), restorePositions, 'la restauración lee en su orden original')

  const saveMarkers = [
    'window.localStorage.setItem(TAB_ORDER_STORAGE_KEY',
    'window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings))',
    'window.localStorage.setItem(PROJECT_INFO_STORAGE_KEY, JSON.stringify(projectInfo))',
  ]
  const savePositions = saveMarkers.map(marker => source.indexOf(marker))
  for (const [index, position] of savePositions.entries()) {
    assert.ok(position >= 0, `el hook conserva ${saveMarkers[index]}`)
  }
  assert.deepEqual([...savePositions].sort((a, b) => a - b), savePositions, 'los guardados conservan su orden original')
})

test('el autoguardado sigue llamando a saveCalculatorInputs y saveDocumentationSnapshot', () => {
  const source = read('components/use-project-persistence.ts')
  const calc = read('components/load-calculator.tsx')

  assert.match(source, /saveCalculatorInputs\(window\.localStorage, \{[\s\S]*?\n\s*\}\)/)
  assert.match(source, /saveDocumentationSnapshot\(window\.localStorage, \{[\s\S]*?\n\s*\}\)/)
  assert.match(source, /setSaveStatus\(/, 'el hook publica el estado real del guardado')
  assert.match(source, /state: 'error', message: failure\.message/, 'un fallo conserva el mensaje del almacenamiento')
  assert.match(calc, /useProjectPersistence\(\{/)
  assert.match(calc, /useProjectAutosave\(\{/)
})
