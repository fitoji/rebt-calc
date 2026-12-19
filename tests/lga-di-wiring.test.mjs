import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'

const fields = readFileSync(new URL('../components/line-fields.tsx', import.meta.url), 'utf8')
const results = readFileSync(new URL('../components/line-results.tsx', import.meta.url), 'utf8')
const panels = readFileSync(new URL('../components/line-panels.tsx', import.meta.url), 'utf8')
// El desglose de la LGA y de la derivación se pinta en la tarjeta del rail: ahí
// se fijan los rótulos que antes vivían en el bloque de resultado del panel.
const card = readFileSync(new URL('../components/rail-result.tsx', import.meta.url), 'utf8')
const report = readFileSync(new URL('../lib/load-report.ts', import.meta.url), 'utf8')
const pdf = readFileSync(new URL('../lib/load-report-pdf.ts', import.meta.url), 'utf8')
const memoria = report + pdf

test('S1/S2/S4: the cards show the moment, the conductivity, both drops and the designation', () => {
  // La etiqueta ya no nombra la tabla: el nombre vive en el panel y en la SourceNote.
  for (const label of ['Momento eléctrico (M)', 'Conductividad (γ)', 'Caída con Ib', 'Caída con In', 'IGA · potencia máxima']) {
    assert.ok(card.includes(label), `the card names ${label}`)
  }
  assert.ok(results.includes('${result.cableType}'), 'the conductor designation comes from the result, not from a literal')
  assert.equal(results.includes('(RZ1-K 0,6/1 kV)`'), false, 'the hardcoded RZ1-K of the DI is gone')
  assert.match(fields, /id=\{`\$\{idPrefix\}-tube`\}/, 'the LGA tube can be set, so its minimum is actionable')
  assert.match(panels, /<InstallationFields idPrefix="lga"[^>]*role="lga"/, 'the LGA renders the installation block')
  assert.ok(fields.includes("tables={role === 'lga' ? ['BT14-1'] : undefined}"), 'the LGA tube opens table 1, where its minimum lives')
  assert.match(card, /El IGA declarado es el In del dimensionado/, 'the card says the declared IGA is the In of the sizing, with Ib ≤ In ≤ Iz')
  assert.match(card, /No es el ICP/, 'and it still tells the IGA and the ICP apart')
})

test('S1/S4/S5: the memoria prints the same numbers as the card', () => {
  assert.equal((memoria.match(/\['Momento eléctrico \(M\)'/g) ?? []).length, 4, 'summary report and PDF pages print the moment of both lines')
  assert.equal((memoria.match(/\['Conductividad \(γ\)'/g) ?? []).length, 4, 'and the conductivity of both lines')
  assert.equal((memoria.match(/lgaResult\.cableType/g) ?? []).length, 6, 'three LGA conductors in each document')
  assert.equal((memoria.match(/diReportResult\.cableType/g) ?? []).length, 2, 'the DI conductors use the result too')
  assert.equal((memoria.match(/resultante con In/g) ?? []).length, 4, 'the In drop reaches the memoria')
  assert.match(memoria, /diReportResult\.housingIga/, 'the housing IGA of the power step still reaches the memoria as its own row')
})

test('T8/A4: las opciones de línea describen la condición, no la tabla', () => {
  // El campo ya tiene su botón `Tablas`: repetir el nombre en la opción sobra.
  for (const option of [
    "{ value: 'air', label: 'Al aire' }",
    "{ value: 'buried', label: 'Enterrada bajo tubo' }",
    "{ value: 'tubes-air', label: 'Tubos en contacto al aire' }",
  ]) {
    assert.ok(fields.includes(option), `la opción se lee «${option}»`)
  }
  assert.match(fields, /Object\.entries\(GROUPING_LAYOUTS\)\.map\(\(\[value, entry\]\) => \(\{ value, label: entry\.label \}\)\)/,
    'las disposiciones conservan su valor y pierden el «· Tabla E»')
  assert.doesNotMatch(fields, /· Tabla [A-I]\b/, 'ninguna opción de la línea nombra la tabla que el botón ya abre')
  // El valor guardado no cambia: sólo la etiqueta visible (A4).
  assert.match(fields, /id={`\$\{idPrefix\}-installation`}/, 'el campo de instalación sigue siendo el mismo')
  assert.match(fields, /onChange=\{value => onChange\(\{ installation: value as 'air' \| 'buried' \}\)\}/, 'la instalación sigue guardando air/buried')
  assert.match(fields, /onOpenTables\(tables\)/, 'el botón de la tabla sigue pidiendo su conjunto')
})
