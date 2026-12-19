import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { recommendedProtectionFor } from '../lib/project-model.ts'
import { PROTECTION_SERIES } from '../lib/line-sizing.ts'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = file => readFileSync(path.join(root, file), 'utf8')

const fields = read('components/line-fields.tsx')
const panels = read('components/line-panels.tsx')
const diTab = read('components/di-tab.tsx')
const calc = read('components/load-calculator.tsx')
const panel = read('components/interior-panel-settings.tsx')
const help = read('components/help-doc.tsx')
// La card individual de la derivación, desde su export hasta el final del módulo de paneles.
const di = panels.slice(panels.indexOf('export function DiPanel'))

/* S4 · un solo lugar resuelve el calibre recomendado (L9).                  */

test('S4: en una vivienda el calibre recomendado es el IGA de su escalón de potencia', () => {
  assert.equal(
    recommendedProtectionFor({ kind: 'dwelling', powerW: 5750, housingIgaA: 25, result: { suggestedProtection: { rating: 63 } } }),
    25,
    'la tabla A de la ITC-BT-25 manda sobre la sugerencia de Ib ≤ In ≤ Iz',
  )
  assert.equal(recommendedProtectionFor({ kind: 'dwelling', powerW: 9200, housingIgaA: 40 }), 40, 'cada escalón tiene su IGA')
})

test('S4: fuera de una vivienda el calibre recomendado es el que sugiere Ib ≤ In ≤ Iz', () => {
  const result = { suggestedProtection: { rating: 50 } }
  for (const kind of ['local', 'common-services', 'garage', 'irve', 'custom', undefined]) {
    assert.equal(
      recommendedProtectionFor({ kind, housingIgaA: 40, result }),
      50,
      `${kind ?? 'sin clase'} no tiene escalón de potencia: la recomendación sale del dimensionado`,
    )
  }
  assert.equal(recommendedProtectionFor({ kind: 'local', result: { suggestedProtection: { rating: 6 } } }), 6, 'también vale el menor de la serie')
})

test('S4: sin escalón ni sugerencia no hay recomendación, y una vivienda fuera de tabla usa la del cálculo', () => {
  assert.equal(recommendedProtectionFor(null), null, 'sin derivación no se inventa un calibre')
  assert.equal(recommendedProtectionFor(undefined), null, 'y un undefined tampoco')
  assert.equal(recommendedProtectionFor({}), null, 'una derivación sin datos no recomienda nada')
  assert.equal(recommendedProtectionFor({ kind: 'dwelling', housingIgaA: 0 }), null, '0 no es un escalón')
  assert.equal(recommendedProtectionFor({ kind: 'dwelling', housingIgaA: Number.NaN }), null, 'NaN tampoco')
  assert.equal(recommendedProtectionFor({ kind: 'local', result: {} }), null, 'sin resultado no hay sugerencia')
  assert.equal(recommendedProtectionFor({ kind: 'local', result: { suggestedProtection: null } }), null, 'ni con una sugerencia vacía')
  assert.equal(recommendedProtectionFor({ kind: 'local', result: { suggestedProtection: { rating: 0 } } }), null, 'un calibre 0 no es una recomendación')
  assert.equal(
    recommendedProtectionFor({ kind: 'dwelling', powerW: 5000, result: { suggestedProtection: { rating: 32 } } }),
    32,
    'una vivienda fuera de los escalones se queda con la sugerencia del dimensionado',
  )
})

/* S4 · el selector: serie normalizada, recomendada marcada y 0 guardado.    */

test('S4: el selector del calibre ofrece la serie normalizada de automáticos', () => {
  assert.match(fields, /PROTECTION_SERIES/, 'la serie sale del motor, no de una lista copiada en el componente')
  assert.match(
    fields,
    /\.\.\.PROTECTION_SERIES\.map\(rating => \(\{ value: String\(rating\), label: `\$\{fmt\(rating\)\} A` \}\)\)/,
    'cada calibre de la serie es una opción del desplegable, rotulada en amperios',
  )
  for (const rating of [6, 25, 63, 1250]) {
    assert.ok(PROTECTION_SERIES.includes(rating), `la serie normalizada incluye ${rating} A`)
  }
})

test('S4: la opción recomendada está marcada y es la que se muestra con el campo guardado en 0', () => {
  assert.match(fields, /label: `\$\{fmt\(recommended\)\} A · recomendado`/, 'la opción recomendada termina en «· recomendado»')
  assert.match(
    fields,
    /const selected = stored > 0 \? String\(stored\) : recommended == null \? 'none' : 'recommended'/,
    'con 0 guardado el desplegable muestra la recomendada; con cualquier calibre, ese calibre',
  )
})

test('S4: elegir la recomendada guarda 0 y elegir otro calibre guarda ese calibre', () => {
  assert.match(
    fields,
    /onValueChange=\{next => onChange\(next == null \|\| next === 'recommended' \|\| next === 'none' \? 0 : Number\(next\)\)\}/,
    'la recomendada vuelve a 0 y cualquier otra opción guarda su calibre',
  )
})

/* S4 · las dos pestañas usan el mismo selector.                             */

test('S4: la card de la DI cambia el input por el selector, en el mismo lugar', () => {
  assert.match(di, /<ProtectionSelect[\s\S]*?id="di-protection"/, 'el campo `di-protection` es ahora el selector')
  assert.match(di, /recommended=\{recommendedProtection \?\? null\}/, 'el panel recibe la recomendación resuelta')
  assert.match(di, /value=\{state\.protectionA\}/, 'y lee el calibre guardado')
  assert.match(di, /onChange=\{value => onChange\(\{ protectionA: value \}\)\}/, 'escribiendo el mismo campo del snapshot')
  assert.match(di, /text=\{deviceLabel\}/, 'el rótulo sigue siendo el de la clase: IGA o interruptor general')
  assert.doesNotMatch(di, /0 = automática/, 'el campo ya no habla de «0 = automática»: muestra el calibre recomendado')

  const power = di.indexOf('id="di-power"')
  const forecast = di.indexOf('<PowerFromForecastField')
  const protection = di.indexOf('id="di-protection"')
  const cosphi = di.indexOf('id="di-cosphi"')
  assert.ok(Math.max(power, forecast) < protection, 'el selector sigue después de la potencia prevista')
  assert.ok(protection < cosphi, 'y antes del factor de potencia')
})

test('S4: la card de Cuadros usa el mismo selector del calibre y escribe por onChangeIga', () => {
  assert.match(panel, /import \{ ProtectionSelect \} from '@\/components\/line-modules'/, 'Cuadros importa el selector de la DI: uno solo para las dos pestañas')
  assert.match(panel, /<ProtectionSelect[\s\S]*?ariaLabel=\{`IGA · \$\{dwelling\.label\}`\}/, 'el selector dice de qué vivienda es')
  assert.match(panel, /recommended=\{dwelling\.recommendedProtection \?\? null\}/, 'Cuadros recibe la recomendación de la derivación')
  assert.match(panel, /value=\{dwelling\.protectionA \?\? 0\}/, 'y el mismo valor guardado de la DI')
  assert.match(panel, /onChange=\{value => onChangeIga\(dwelling\.id, value\)\}/, 'escribiendo por el canal que ya existía')
  assert.match(read('lib/interior-panel-inputs.ts'), /recommendedProtection\?: number \| null/, 'la vivienda que pinta Cuadros declara su recomendación')
  assert.doesNotMatch(panel, /0 = automático/, 'Cuadros tampoco habla de «0 = automático»')
})

test('S4: las dos pestañas reciben la recomendación por el helper único', () => {
  assert.match(calc, /import \{[^}]*recommendedProtectionFor[^}]*\} from '\.\.\/lib\/project-model\.ts'/, 'la recomendación se importa de un solo lugar')
  assert.match(calc, /const diRecommendedProtection = recommendedProtectionFor\(\{/, 'la DI base y la derivación elegida se resuelven con el helper')
  assert.match(diTab, /recommendedProtection=\{diRecommendedProtection\}/, 'la card de la DI recibe la recomendación que se está editando')
  assert.match(calc, /recommendedProtection: recommendedProtectionFor\(derivation\)/, 'Cuadros recibe la de cada vivienda')
})

/* S4 · la guía describe el selector.                                       */

test('S4: la guía explica la serie normalizada, la opción recomendada y el 0 guardado', () => {
  assert.match(help, /serie normalizada de automáticos \(de 6 a 1250 A\)/, 'la guía nombra la serie del selector')
  assert.match(help, /la opción <strong>recomendada<\/strong> marcada como tal/, 'y que la recomendada se marca')
  assert.match(help, /es la que se muestra mientras el campo guardado vale 0, y elegirla vuelve a guardar 0/, 'y que elegirla guarda 0')
})
