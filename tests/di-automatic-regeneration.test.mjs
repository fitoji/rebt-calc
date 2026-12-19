import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

// S1/S2/S4: la pestaña DI regenera al entrar, sin el botón y sin reasignar la
// selección, sólo después de restaurar el snapshot. S5: el botón no cambia.
// La regeneración automática vive en el evento que abre la pestaña (changeTab →
// regenerateDiDerivations), no en un efecto: se verifica sobre la fuente, como
// el resto de contratos de components/load-calculator.tsx.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const calc = readFileSync(path.join(root, 'components/load-calculator.tsx'), 'utf8')

const GENERATE = 'const generateDerivations = () => {'
const REGENERATE = 'const regenerateDiDerivations = (source: DiRegenerationSource) => {'
const CHANGE_TAB = 'const changeTab = (next: TabValue) => {'

const blockFrom = (marker, label) => {
  const start = calc.indexOf(marker)
  assert.ok(start > 0, label)
  const end = calc.indexOf('\n  }', start)
  assert.ok(end > start, `${label}: bloque completo`)
  return calc.slice(start, end)
}

const generateBlock = () => blockFrom(GENERATE, 'el botón «Generar desde previsión» sigue existiendo')
const regenerateBlock = () => blockFrom(REGENERATE, 'hay una función que regenera las derivaciones de la DI')
const changeTabBlock = () => blockFrom(CHANGE_TAB, 'el cambio de pestaña pasa por changeTab')

test('entrar en DI regenera las derivaciones sin pulsar el botón', () => {
  const tab = changeTabBlock()
  const regenerate = regenerateBlock()

  assert.match(
    tab,
    /if \(next === 'di' && storageLoaded\) regenerateDiDerivations\(currentDiSource\(\)\)/,
    'el evento de entrada en DI dispara la regeneración con la previsión vigente',
  )
  assert.match(
    regenerate,
    /buildDerivations\(\{ housing: source\.housing, locals: source\.locals, garages: source\.garages, parking: source\.parking, irveOption: source\.irveOption \}, sourceResult, source\.di\)/,
    'arma la previsión exactamente como el botón (S1)',
  )
  assert.match(regenerate, /mergeDerivations\(current, built\)/, 'aplica la misma fusión que el botón (S1)')
})

test('la regeneración automática no vive en un efecto', () => {
  assert.doesNotMatch(calc, /if \(!storageLoaded \|\| activeTab !== 'di'\) return/, 'ya no hay efecto que observe la pestaña activa')
  const calls = calc.match(/buildDerivations\(/g) ?? []
  assert.equal(calls.length, 2, 'sólo el botón y la regeneración de DI construyen derivaciones; ningún efecto lo hace')
  assert.match(changeTabBlock(), /setActiveTab\(next\)/, 'el handler sigue moviendo la pestaña')
})

test('la regeneración automática no corre antes de restaurar el snapshot (S4)', () => {
  const tab = changeTabBlock()
  assert.match(tab, /next === 'di' && storageLoaded/, 'sólo con el snapshot ya restaurado')
})

test('la regeneración automática no reasigna la selección', () => {
  const regenerate = regenerateBlock()

  assert.doesNotMatch(
    regenerate,
    /setSelectedDerivationId\(built\[0\]\?\.id \?\? null\)/,
    'la ruta automática no hace lo que el botón (S2)',
  )
  assert.match(
    regenerate,
    /setSelectedDerivationId\(selected => selected != null && built\.some\(derivation => derivation\.id === selected\) \? selected : built\[0\]\?\.id \?\? null\)/,
    'conserva la derivación seleccionada y cae a la primera si desapareció (S2)',
  )
})

test('el botón «Generar desde previsión» sigue reasignando la selección', () => {
  const button = generateBlock()

  assert.match(
    button,
    /setDerivations\(current => mergeDerivations\(current, built\) as Derivation\[\]\)/,
    'el botón conserva el trabajo ya hecho igual que antes',
  )
  assert.match(
    button,
    /setSelectedDerivationId\(built\[0\]\?\.id \?\? null\)/,
    'el botón sigue seleccionando la primera derivación (S5)',
  )
})
