import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

// S1/S2/S4: la pestaña DI regenera al entrar, sin el botón y sin reasignar la
// selección, sólo después de restaurar el snapshot. S5: el botón no cambia.
// La conducta vive en un efecto de React, así que se verifica sobre la fuente,
// como el resto de contratos de components/load-calculator.tsx.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const calc = readFileSync(path.join(root, 'components/load-calculator.tsx'), 'utf8')

const GENERATE = 'const generateDerivations = () => {'
const ENTER_DI_GATE = "if (!storageLoaded || activeTab !== 'di') return"

const generateBlock = () => {
  const start = calc.indexOf(GENERATE)
  assert.ok(start > 0, 'el botón «Generar desde previsión» sigue existiendo')
  return calc.slice(start, calc.indexOf('\n  }', start))
}

const enterDiEffect = () => {
  const gateAt = calc.indexOf(ENTER_DI_GATE)
  assert.ok(gateAt > 0, 'hay un efecto que regenera al entrar en la pestaña DI')
  const start = calc.lastIndexOf('useEffect(() => {', gateAt)
  const depsAt = calc.indexOf('\n  }, [', gateAt)
  const end = calc.indexOf('])', depsAt)
  assert.ok(start >= 0 && depsAt > gateAt && end > depsAt, 'el efecto está completo y es un useEffect')
  return calc.slice(start, end + 2)
}

test('entrar en DI regenera las derivaciones sin pulsar el botón', () => {
  const effect = enterDiEffect()

  assert.match(
    effect,
    /if \(!storageLoaded \|\| activeTab !== 'di'\) return/,
    'sólo corre con la pestaña DI activa y el snapshot ya restaurado (S4)',
  )
  assert.match(
    effect,
    /buildDerivations\(\{ housing, locals, garages, parking, irveOption \}, result, di\)/,
    'arma la previsión exactamente como el botón (S1)',
  )
  assert.match(effect, /mergeDerivations\(current, built\)/, 'aplica la misma fusión que el botón (S1)')
})

test('el efecto no depende de las derivaciones que él mismo escribe', () => {
  const effect = enterDiEffect()
  const depsAt = effect.lastIndexOf('}, [')
  assert.ok(depsAt > 0, 'el efecto declara sus dependencias')
  const deps = effect.slice(depsAt + 4)

  assert.doesNotMatch(deps, /derivations/, 'sin `derivations` en las dependencias el efecto no se re-dispara con su propio resultado')
  for (const dep of ['activeTab', 'storageLoaded', 'housing', 'locals', 'garages', 'parking', 'irveOption', 'result', 'di']) {
    assert.match(deps, new RegExp(`\\b${dep}\\b`), `el efecto reacciona a ${dep}`)
  }
})

test('la regeneración automática no reasigna la selección', () => {
  const effect = enterDiEffect()

  assert.doesNotMatch(
    effect,
    /setSelectedDerivationId\(built\[0\]\?\.id \?\? null\)/,
    'la ruta automática no hace lo que el botón (S2)',
  )
  assert.match(
    effect,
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
