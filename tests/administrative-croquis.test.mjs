import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { croquisInputsFromProject } from '../lib/croquis-inputs.ts'
import { croquisSpec } from '../lib/croquis.ts'

// La card «Croquis del proyecto» (plan 011 §7 C3) vive en la pestaña
// Administrativos después de la card por vivienda, se arma desde los datos del
// proyecto y se muestra sólo en pantalla (D2/S3). Como el resto de pines de
// marcado del repo, estos tests leen el fuente: no renderizan React.

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = file => readFileSync(path.join(root, file), 'utf8')

const card = read('components/administrative-croquis-card.tsx')
const tab = read('components/administrativos-tab.tsx')
const calc = read('components/load-calculator.tsx')

test('S1 · la card «Croquis del proyecto» usa el marco y el encabezado accesible de la pestaña', () => {
  assert.match(card, /<section\b[^>]*className="rounded-card border border-line bg-paper shadow-card"/, 'usa el lenguaje visual de las cards de Administrativos')
  assert.match(card, /<Accordion\b/, 'la card se pliega como los bloques de previsión')
  assert.match(card, /<section\b[^>]*aria-labelledby="croquis-proyecto-title"/, 'la sección se nombra con su encabezado')
  assert.match(card, /<AccordionHeader\b[^>]*id="croquis-proyecto-title"/, 'el título es un encabezado real')
  assert.match(card, /Croquis del proyecto/, 'el título visible es «Croquis del proyecto»')
  assert.match(card, /<p className="[^"]*text-ink-muted/, 'lleva subtítulo con token semántico')
})

test('S1 · la card monta CroquisElevation con el spec de croquisSpec', () => {
  assert.match(card, /import \{ CroquisElevation \} from '@\/components\/croquis-elevation'/, 'importa el render SVG')
  assert.match(card, /import type \{ CroquisInputs \} from '\.\.\/lib\/croquis\.ts'/, 'tipa sus props con CroquisInputs')
  assert.match(card, /import \{ croquisSpec \} from '\.\.\/lib\/croquis\.ts'/, 'deriva el spec con croquisSpec')
  assert.match(card, /const spec = croquisSpec\(inputs\)/, 'el spec se calcula una vez a partir de las entradas')
  assert.match(card, /<CroquisElevation spec=\{spec\}/, 'el dibujo recibe el spec completo')
  assert.match(card, /export type AdministrativeCroquisCardProps = \{[\s\S]*?inputs: CroquisInputs/, 'la card recibe las entradas del croquis')
})

test('C3 · sin datos la card muestra su estado vacío en vez del dibujo', () => {
  assert.match(card, /spec\.isEmpty \?/, 'la rama vacía depende de spec.isEmpty')
  assert.match(card, /Sin datos del edificio todavía…/, 'el texto del estado vacío es el acordado')
  assert.match(card, /spec\.isEmpty \?[\s\S]*?Sin datos del edificio todavía…[\s\S]*?Agregá/, 'el estado vacío suma una pista de dónde cargar los datos')
  assert.ok(
    card.indexOf('Sin datos del edificio todavía…') < card.indexOf('<CroquisElevation'),
    'el estado vacío reemplaza al dibujo y no convive con él en la misma rama',
  )
})

test('S5 · la card no agrega colores crudos ni hex', () => {
  assert.doesNotMatch(card, /#[0-9a-f]{3,6}\b/i, 'sin hex en la card')
  assert.doesNotMatch(card, /\b(?:bg|text|border)-\[/, 'sin colores arbitrarios de Tailwind')
  assert.doesNotMatch(card, /\brgb\(|\boklch\(/i, 'sin funciones de color crudas')
})

test('S3 · el croquis es sólo de pantalla: sin export, PDF ni ELEC-3', () => {
  assert.doesNotMatch(card, /from '[^']*(?:elec3|pdf|download)[^']*'/i, 'la card no importa documentos ni descargas')
  assert.doesNotMatch(card, /jspdf|download|\bsvg\s*:/i, 'la card no exporta ni descarga nada')
  assert.match(card, /sólo en pantalla/i, 'la card declara que el croquis no sale de la pantalla')
})

test('T4 · la pestaña Administrativos recibe las entradas del croquis y monta la card después de la de vivienda', () => {
  assert.match(tab, /import \{ AdministrativeCroquisCard \} from '@\/components\/administrative-croquis-card'/, 'la pestaña importa la card nueva')
  assert.match(tab, /import type \{ CroquisInputs \} from '\.\.\/lib\/croquis\.ts'/, 'la pestaña tipa la prop del croquis')
  assert.match(tab, /croquisInputs: CroquisInputs/, 'AdministrativosTabProps suma las entradas del croquis')
  assert.match(tab, /\bcroquisInputs\b[^:]*\}/, 'la prop se desestructura en el componente')
  assert.match(tab, /<AdministrativeCroquisCard\b[^>]*inputs=\{croquisInputs\}/, 'la card nueva recibe las entradas')

  assert.ok(tab.indexOf('<AdministrativePanel') < tab.indexOf('<InteriorAdministrativeCard'), 'el panel sigue antes de la card por vivienda')
  assert.ok(tab.indexOf('<InteriorAdministrativeCard') < tab.indexOf('<AdministrativeCroquisCard'), 'el croquis va después de la card por vivienda')
})

test('T4 · la calculadora construye las entradas con croquisInputsFromProject y las cablea a la pestaña', () => {
  assert.match(calc, /import \{ croquisInputsFromProject \} from '\.\.\/lib\/croquis-inputs\.ts'/, 'la calculadora importa el mapeo puro')
  assert.match(
    calc,
    /croquisInputs=\{croquisInputsFromProject\(\s*\{[^}]*\bhousing\b[^}]*\blocals\b[^}]*\bgarages\b[^}]*\bparking\b[^}]*\birveOption\b[^}]*\bmeterCenter\b[^}]*\},\s*\{ total: result\.total \},\s*projectInfo\s*\)\}/,
    'pasa viviendas, locales, garajes, parking, IRVE, plantas, la P total de la previsión y projectInfo (D1 revisada)',
  )
  assert.match(calc, /<AdministrativosTab[\s\S]*?croquisInputs=\{croquisInputsFromProject\(/, 'el cableado viaja en la pestaña Administrativos')
})

test('S1 · el estado vacío sale de croquisInputsFromProject sin depender de la UI', () => {
  const empty = croquisInputsFromProject(
    { housing: [], locals: [], garages: [], parking: 0, irveOption: 1, meterCenter: { buildingFloors: 2 } },
    { total: 0 },
  )
  assert.equal(croquisSpec(empty).isEmpty, true, 'sin viviendas, locales, garajes con datos ni parking no hay croquis')

  const filled = croquisInputsFromProject(
    { housing: [{ homes: 3 }], locals: [], garages: [], parking: 0, irveOption: 1, meterCenter: { buildingFloors: 2 } },
    { total: 34_500 },
  )
  const spec = croquisSpec(filled)
  assert.equal(spec.isEmpty, false, 'con viviendas el croquis se dibuja')
  assert.equal(spec.geometry.levels, 2, 'las plantas salen de meterCenter.buildingFloors (D1)')
})
