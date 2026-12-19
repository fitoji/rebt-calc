import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { igaForDerivation } from '../lib/housing-supply.ts'
import { dwellingDocumentInput } from '../lib/elec3-dwelling.ts'
import { differentialDevicesFor, differentialsFor } from '../lib/unifilar.ts'
import { sizeLine } from '../lib/line-sizing.ts'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = file => readFileSync(path.join(root, file), 'utf8')

/** Una vivienda de 5 750 W: su escalón de potencia pide 25 A (tabla A). */
const dwelling = (overrides = {}) => ({ kind: 'dwelling', label: 'Vivienda 1', powerW: 5750, housingIgaA: 25, ...overrides })

/* S4/S7 · el IGA efectivo: el declarado manda, 0 deja el del escalón.        */

test('S4/S7: el IGA efectivo es el declarado o, con 0, el del escalón de potencia', () => {
  assert.equal(igaForDerivation(dwelling({ protectionA: 32 })), 32, 'el calibre declarado gana al escalón')
  assert.equal(igaForDerivation(dwelling({ protectionA: 0 })), 25, '0 es automático: manda el escalón de potencia')
  assert.equal(igaForDerivation(dwelling()), 25, 'sin declarar nada también manda el escalón')
})

test('S4: sin escalón ni calibre declarado no hay IGA, y un valor imposible no lo esconde', () => {
  assert.equal(igaForDerivation(dwelling({ housingIgaA: undefined })), null, 'sin escalón no hay IGA que imprimir')
  assert.equal(igaForDerivation(dwelling({ protectionA: 0, housingIgaA: undefined })), null, '0 sobre una vivienda fuera de tabla sigue sin IGA')
  assert.equal(igaForDerivation({}), null, 'una derivación sin datos no inventa un calibre')
  assert.equal(igaForDerivation(null), null, 'sin derivación no hay IGA')
  assert.equal(igaForDerivation(undefined), null, 'y un undefined tampoco lo es')
  // Un campo vacío llega como 0 o como NaN: ninguno de los dos rompe el cálculo.
  assert.equal(igaForDerivation(dwelling({ protectionA: Number.NaN })), 25, 'NaN no es un calibre declarado')
  assert.equal(igaForDerivation(dwelling({ protectionA: Number.POSITIVE_INFINITY })), 25, 'infinito tampoco')
  assert.equal(igaForDerivation(dwelling({ protectionA: -32 })), 25, 'un calibre negativo se ignora')
  assert.equal(igaForDerivation(dwelling({ housingIgaA: Number.NaN })), null, 'un escalón no finito no fija nada')
})

/* S5 · el IGA declarado es el In del dimensionado: el motor no cambia.      */

test('S5: el IGA declarado es el In que verifica Ib ≤ In ≤ Iz y con el que se calcula la caída', () => {
  const input = {
    role: 'di',
    system: 'single-phase',
    powerW: 5750,
    voltageV: 230,
    cosPhi: 1,
    lengthM: 20,
    maxDropPercent: 3,
    gamma: 48.5,
    variant: { method: 'B1', loadedConductors: 2, insulation: 'PVC' },
  }
  const automatic = sizeLine(input)
  const declared = sizeLine({ ...input, protectionA: 32 })

  assert.equal(declared.protection, 32, 'el In del dimensionado es el IGA declarado')
  assert.ok(declared.dropPercentIn > automatic.dropPercent, 'la caída con In se calcula con el calibre declarado, no con Ib')
})

/* S7 · los documentos imprimen el IGA efectivo.                             */

test('S7: el ELEC-3 imprime el IGA declarado y evalúa la vivienda con él', () => {
  const declared = dwellingDocumentInput({ derivation: dwelling({ protectionA: 32 }) })
  assert.equal(declared.administrative.igaA, 32, 'la hoja 2 lleva el IGA declarado, no el del escalón')
  assert.equal(declared.administrative.potenciaMaximaAdmisibleKw, 7.36, 'la potencia máxima se evalúa con el IGA efectivo: 32 A · 230 V')

  const automatic = dwellingDocumentInput({ derivation: dwelling({ protectionA: 0 }) })
  assert.equal(automatic.administrative.igaA, 25, 'con 0 la hoja imprime el escalón de potencia')
  assert.equal(automatic.administrative.potenciaMaximaAdmisibleKw, 5.75, 'y la potencia máxima del escalón: 25 A · 230 V')
})

test('S7: el esquema unifilar resuelve sus diferenciales con el IGA efectivo', () => {
  const source = read('lib/unifilar.ts')
  assert.equal((source.match(/igaA: igaForDerivation\(derivation\)/g) ?? []).length, 2, 'differentialsFor y differentialDevicesFor leen el calibre efectivo')
  assert.match(source, /protectionA\?: number/, 'los dos typedefs declaran el campo que comparten las dos pestañas')

  // El recuento sale de los circuitos, no del calibre: declararlo no lo altera.
  const withStep = { kind: 'dwelling', powerW: 9200, housingIgaA: 40, interior: { circuits: 10 } }
  assert.deepEqual(differentialsFor({ ...withStep, protectionA: 50 }), differentialsFor(withStep), 'declarar otro IGA no cambia los diferenciales que exige el cuadro')
  assert.equal(differentialDevicesFor({ ...withStep, protectionA: 50 }).length, differentialDevicesFor(withStep).length, 'ni sus aparatos')
})

test('S7: ELEC-3, PDF, resumen y unifilar leen el calibre por el helper único', () => {
  const calc = read('components/load-calculator.tsx')
  const report = read('lib/load-report.ts')
  const pdf = read('lib/load-report-pdf.ts')
  const summary = read('components/project-summary.tsx')
  const diagram = read('components/unifilar-diagram.tsx')

  assert.equal((calc.match(/igaA: igaForDerivation\(dwelling\)/g) ?? []).length, 1, 'el rail de Cuadros usa el IGA efectivo')
  assert.equal((report.match(/igaA: igaForDerivation\(dwelling\)/g) ?? []).length, 1, 'la tabla de instalaciones de la memoria usa el IGA efectivo')
  assert.equal((pdf.match(/igaA: igaForDerivation\(dwelling\)/g) ?? []).length, 1, 'la página del PDF usa el IGA efectivo')
  assert.match(pdf, /'Tipo', 'Elemento', 'Sistema', 'Potencia', 'Longitud', 'Método', 'Sección', diDeviceColumnLabel\(calculatedDerivations\), 'Caída'/, 'la página 9 de la memoria rotula la columna del calibre con el helper: IGA si todas son viviendas, Calibre si no')
  assert.match(summary, /<TableHead className="pb-2 text-right">\{deviceLabel\}<\/TableHead>/, 'la card de resumen rotula su columna de protección con el mismo criterio')
  assert.match(diagram, /const iga = igaForDerivation\(derivation\)/, 'el esquema rotula el IGA efectivo de la derivación')
})

test('S7: las explicaciones de la vivienda evalúan con el IGA efectivo', () => {
  const explanation = read('lib/dwelling-explanation.ts')
  assert.equal((explanation.match(/igaA: igaForDerivation\(dwelling\)/g) ?? []).length, 2, 'explainDwelling usa el IGA efectivo en sus dos explicaciones')
  assert.match(read('components/interior-panel.tsx'), /igaA: igaForDerivation\(dwelling\)/, 'la card de Cuadros evalúa con el IGA efectivo')
  assert.match(read('components/interior-administrative-card.tsx'), /igaA: igaForDerivation\(dwelling\)/, 'la card administrativa evalúa con el mismo valor')
})

/* S1/S4 · el calibre se rotula IGA y el 0 sigue siendo el valor recomendado. */

test('S1/S4: el campo de la DI se rotula IGA; la LGA conserva su «Protección de la línea»', () => {
  const modules = read('components/line-modules.tsx')
  assert.match(modules, /<ProtectionSelect\n\s*id="di-protection"/, 'la derivación individual elige su calibre en el selector, rotulado según su clase')
  assert.match(modules, /id="lga-protection" label="Protección de la línea \(In\) · 0 = automática"/, 'la LGA no tiene IGA de vivienda y conserva su rótulo')
})

/* S2/S3 · un solo valor guardado, editable desde las dos pestañas.          */

test('S2/S3: la tabla de DI y la card de Cuadros escriben el mismo `protectionA`', () => {
  const calc = read('components/load-calculator.tsx')
  const panel = read('components/interior-panel.tsx')
  const settings = read('components/interior-panel-settings.tsx')

  assert.match(read('lib/interior-panel-inputs.ts'), /protectionA\?: number/, 'la vivienda que pinta Cuadros lleva el valor guardado')
  assert.match(calc, /protectionA: derivation\.protectionA/, 'Cuadros recibe el campo de la derivación, no una copia')
  assert.match(calc, /onChangeIga=\{\(id, value\) => updateDerivation\(id, \{ protectionA: value \}\)\}/, 'Cuadros escribe el mismo campo que la tabla de DI')
  assert.doesNotMatch(calc, /updateDerivation\(derivation\.id, \{ protectionA: Math\.max\(0, Number\(event\.target\.value\)\) \}\)/, 'la tabla de DI ya no escribe el calibre: su input salió (L8)')
  assert.match(calc, /if \(selectedDerivation\) updateDerivation\(selectedDerivation\.id, patch\)/, 'la card de la derivación escribe el mismo campo guardado')
  assert.match(panel, /onChangeIga: \(id: string, value: number\) => void/, 'la card devuelve el valor; no guarda estado propio')
  assert.match(settings, /ariaLabel=\{`IGA · \$\{dwelling\.label\}`\}/, 'el campo del IGA dice de qué vivienda es')
  assert.match(settings, /recommended=\{dwelling\.recommendedProtection \?\? null\}/, 'y muestra como recomendado el calibre de su escalón de potencia')
})
