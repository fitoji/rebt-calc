import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { computeVisibleTabs, cuadrosHasEdits, resolveActiveTab, TAB_ORDER } from '../lib/tab-visibility.ts'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = p => readFileSync(path.join(root, p), 'utf8')

const calc = read('components/load-calculator.tsx')
const lib = read('lib/tab-visibility.ts')

// Regla pedida: "al comenzar de 0, quiero que solo se vea prevision de cargas tab".
// Los datos administrativos del proyecto no dependen de ningún cálculo, así que su
// tab es la única que acompaña a Previsión de cargas desde el primer momento.
test('un proyecto de cero muestra Resumen, Previsión de cargas, Datos administrativos y Proyectos, y nada más', () => {
  assert.deepEqual(computeVisibleTabs({ supplies: 0, hasDerivations: false, cuadrosStarted: false }), ['proyectos', 'cargas', 'administrativos', 'resumen'])
})

// Regla pedida: "al agregar una vivienda surga la tab de DI".
test('un suministro hace surgir DI, y solo DI', () => {
  assert.deepEqual(computeVisibleTabs({ supplies: 1, hasDerivations: false, cuadrosStarted: false }), ['proyectos', 'cargas', 'di', 'administrativos', 'resumen'])
})

// Decisión del usuario: "segun normatiba del rebt, una vivienda unifamiliar o dos
// viviendas adosadas no necesitan LGA".
test('dos suministros siguen sin LGA (REBT: unifamiliar o dos adosadas no la necesitan)', () => {
  assert.deepEqual(computeVisibleTabs({ supplies: 2, hasDerivations: false, cuadrosStarted: false }), ['proyectos', 'cargas', 'di', 'administrativos', 'resumen'])
})

// Regla pedida: "al agregar mas de 2 viviendas surga LGA"; LGA va antes que DI en
// el orden de la barra, así que la lista devuelta respeta TAB_ORDER.
test('más de dos suministros hacen surgir LGA antes que DI, en orden de barra', () => {
  assert.deepEqual(computeVisibleTabs({ supplies: 3, hasDerivations: false, cuadrosStarted: false }), ['proyectos', 'cargas', 'lga', 'di', 'administrativos', 'resumen'])
  assert.deepEqual(computeVisibleTabs({ supplies: 11, hasDerivations: false, cuadrosStarted: false }), ['proyectos', 'cargas', 'lga', 'di', 'administrativos', 'resumen'])
})

test('siete locales sin viviendas abren LGA y DI', () => {
  const visible = computeVisibleTabs({ supplies: 7, hasDerivations: false, cuadrosStarted: false })
  assert.ok(visible.includes('lga'), 'siete suministros abren LGA')
  assert.ok(visible.includes('di'), 'y también DI')
})

// Regla pedida: "al completar DI, surga cuadros" — resuelta por el usuario:
// "cuando cliqueon en el boton 'generar desde prevision'".
test('generar las derivaciones desde la previsión hace surgir Cuadros', () => {
  assert.deepEqual(computeVisibleTabs({ supplies: 3, hasDerivations: true, cuadrosStarted: false }), ['proyectos', 'cargas', 'lga', 'di', 'interiores', 'administrativos', 'resumen'])
})

// Regla pedida: "al empezar a editar cuadros surga esquema".
test('la primera edición de Cuadros hace surgir Esquema', () => {
  assert.deepEqual(computeVisibleTabs({ supplies: 3, hasDerivations: true, cuadrosStarted: true }), TAB_ORDER)
})

// Los datos administrativos son del proyecto: ninguna combinación de cálculo los
// oculta ni los duplica en la lista.
test('Datos administrativos nunca depende del cálculo: está en todas las combinaciones', () => {
  for (const supplies of [0, 1, 2, 3, 11]) {
    for (const hasDerivations of [false, true]) {
      for (const cuadrosStarted of [false, true]) {
        const visible = computeVisibleTabs({ supplies, hasDerivations, cuadrosStarted })
        assert.equal(visible.filter(tab => tab === 'administrativos').length, 1, `una sola vez con ${supplies}/${hasDerivations}/${cuadrosStarted}`)
      }
    }
  }
})

// Casos que la regla de Esquema nombra: sin edición, edición de interior de
// vivienda y circuitos de no-vivienda.
test('cuadrosHasEdits es falso hasta que se edita algo de Cuadros', () => {
  assert.equal(cuadrosHasEdits([]), false)
  assert.equal(cuadrosHasEdits(null), false)
  assert.equal(cuadrosHasEdits([{ id: 'v1', kind: 'dwelling' }]), false)
  assert.equal(cuadrosHasEdits([{ id: 's1', kind: 'garage', interiorCircuits: [] }]), false)
})

test('cuadrosHasEdits se activa con interior de vivienda o circuitos de no-vivienda', () => {
  assert.equal(cuadrosHasEdits([{ id: 'v1', kind: 'dwelling', interior: { circuits: 5 } }]), true)
  assert.equal(cuadrosHasEdits([{ id: 's1', kind: 'garage', interiorCircuits: [{ id: 'c1' }] }]), true)
})

// Comportamiento añadido: si la pestaña activa queda oculta (p. ej. al limpiar el
// proyecto estando en Cuadros), la vista cae a Previsión de cargas.
test('resolveActiveTab conserva una pestaña visible y cae a cargas si queda oculta', () => {
  assert.equal(resolveActiveTab('di', ['cargas', 'di']), 'di')
  assert.equal(resolveActiveTab('esquema', ['cargas']), 'cargas')
})

// Pines de cableado: un refactor no puede perder la feature sin romper este test.
test('la calculadora deriva las pestañas visibles y resuelve la activa', () => {
  assert.match(calc, /from '\.\.\/lib\/tab-visibility\.ts'/)
  assert.match(calc, /computeVisibleTabs\(\{/)
  assert.match(calc, /computeVisibleTabs\(\{\s*supplies,/)
  assert.match(calc, /cuadrosHasEdits\(derivations\)/)
  assert.match(calc, /resolveActiveTab\(activeTab, visibleTabs\)/)
})

test('la calculadora cuenta los suministros del proyecto, no los contadores editados a mano', () => {
  assert.match(calc, /computeVisibleTabs\(\{\s*supplies,/, 'las pestañas salen del conteo de suministros')
  assert.match(calc, /const supplies = countSupplies\(supplyInputs\)/, 'el conteo es el de suministros')
  assert.match(calc, /locals: locals\.length/, 'los locales cuentan como suministros')
  assert.doesNotMatch(calc, /computeVisibleTabs\(\{[^}]*meters/, 'el campo editable de la card no decide la visibilidad')
})

// Pines de marcado: los triggers condicionados conservan su literal (los tests
// existentes de marcado lo exigen) y no se deshabilitan, se omiten.
test('las pestañas condicionadas siguen saliendo de computeVisibleTabs y nunca se deshabilitan', () => {
  for (const tab of ['lga', 'di', 'interiores', 'esquema']) {
    assert.match(calc, new RegExp(`${tab}: \\{ label:`))
    assert.doesNotMatch(calc, /<TabsTrigger[^>]*disabled=/)
  }
  assert.match(calc, /orderedVisibleTabs = orderVisibleTabs\(visibleTabs, tabOrder\)/)
})

// El resumen es del proyecto, no de un cálculo: está en todas las combinaciones.
// Va último en la barra por preferencia del usuario (verbo: «prefiero poner
// resumen ultimo, y proyectos primero»).
test('Resumen nunca depende del cálculo: cierra la barra en todas las combinaciones', () => {
  for (const supplies of [0, 1, 2, 3, 11]) {
    for (const hasDerivations of [false, true]) {
      for (const cuadrosStarted of [false, true]) {
        const visible = computeVisibleTabs({ supplies, hasDerivations, cuadrosStarted })
        assert.equal(visible.at(-1), 'resumen', `última pestaña con ${supplies}/${hasDerivations}/${cuadrosStarted}`)
        assert.equal(visible.filter(tab => tab === 'resumen').length, 1, `una sola vez con ${supplies}/${hasDerivations}/${cuadrosStarted}`)
      }
    }
  }
})

// El orden de barra vive duplicado (componente tipado y módulo puro): este pin
// impide que deriven.
test('el orden de barra es proyectos, cargas, lga, di, interiores, esquema, administrativos, resumen en módulo y componente', () => {
  assert.deepEqual(TAB_ORDER, ['proyectos', 'cargas', 'lga', 'di', 'interiores', 'esquema', 'administrativos', 'resumen'])
  assert.match(lib, /\['proyectos', 'cargas', 'lga', 'di', 'interiores', 'esquema', 'administrativos', 'resumen'\]/)
  assert.match(calc, /\['proyectos', 'cargas', 'lga', 'di', 'interiores', 'esquema', 'administrativos', 'resumen'\]/)
})
