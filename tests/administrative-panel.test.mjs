import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { TAB_ORDER, computeVisibleTabs } from '../lib/tab-visibility.ts'

// La hoja 2 del ELEC-3 pide datos administrativos del proyecto: la empresa
// instaladora (una sola para todo el edificio, S7) y el titular, el
// emplazamiento, la distribuidora y el tipo de instalación (S2). Los datos de
// cada vivienda —número, piso, puerta, superficie del local, tierra y el titular
// cuando difiere— no son de este tab: viajan en su derivación (S5).
//
// Estos pines son de texto de archivo, como el resto de pines de marcado del
// repo: no renderizan React, así que comprueban el cableado —el tab existe, el
// panel está montado y cada campo escribe la clave correcta de `ProjectInfo`—,
// no el aspecto.

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = p => readFileSync(path.join(root, p), 'utf8')

const calc = read('components/load-calculator.tsx')
const administrativeTab = read('components/administrativos-tab.tsx')
const projectDialog = read('components/project-info-dialog.tsx')
const panel = read('components/administrative-panel.tsx')
const storage = read('lib/calculator-storage.ts')

const contentAt = value => calc.indexOf(`<TabsContent value="${value}"`)

test('S2: el tab «Administrativos» existe, se llama así y no se deshabilita', () => {
  assert.match(calc, /administrativos: \{ label: 'Administrativos'/, 'the tab is labelled Administrativos')
  assert.match(calc, /orderedVisibleTabs\.map\(tab =>/, 'the bar renders one trigger per visible tab')
  assert.doesNotMatch(calc, /<TabsTrigger[^>]*disabled=/, 'the tabs are always reachable')
})

test('S2: el tab va después de los de cálculo y su panel también', () => {
  const tabsListEnd = calc.indexOf('</TabsList>')
  assert.ok(tabsListEnd > 0)
  assert.ok(calc.indexOf('orderedVisibleTabs.map') < tabsListEnd, 'la barra renderiza los triggers')

  for (const calculationTab of ['cargas', 'lga', 'di', 'interiores', 'esquema']) {
    assert.ok(TAB_ORDER.indexOf(calculationTab) < TAB_ORDER.indexOf('administrativos'), `Administrativos va después de ${calculationTab}`)
    assert.ok(contentAt(calculationTab) < contentAt('administrativos'), `el panel de Administrativos va después del de ${calculationTab}`)
  }
  assert.ok(contentAt('administrativos') > 0, 'the tab body is rendered')
})

test('S2: Administrativos es del proyecto, no de un cálculo, y se ve siempre', () => {
  const zero = computeVisibleTabs({ homes: 0, hasDerivations: false, cuadrosStarted: false })
  const started = computeVisibleTabs({ homes: 11, hasDerivations: true, cuadrosStarted: true })

  assert.ok(zero.includes('administrativos'), 'un proyecto de cero ya la muestra')
  assert.ok(started.includes('administrativos'), 'un proyecto avanzado también')
  assert.equal(TAB_ORDER.indexOf('proyectos'), 0, 'Proyectos abre la barra')
  assert.equal(TAB_ORDER.at(-1), 'resumen', 'Resumen cierra la barra')
  assert.ok(contentAt('administrativos') < contentAt('proyectos'), 'el panel de Administrativos va antes del de Proyectos')
  // El panel usa la misma lista que la barra: una sola fuente para el orden y
  // para la navegación con teclado que resuelve el componente de tabs.
  assert.match(calc, /orderedVisibleTabs = orderVisibleTabs\(visibleTabs, tabOrder\)/)
})

test('T3: el panel monta los dos grupos, cada uno con su título', () => {
  assert.match(administrativeTab, /<AdministrativePanel\b/, 'the tab body renders the panel')
  assert.match(panel, /Empresa instaladora/)
  assert.match(panel, /Datos del proyecto/)
})

test('T4: la pestaña también monta la card de datos administrativos por vivienda', () => {
  const body = administrativeTab

  assert.match(body, /<InteriorAdministrativeCard\b/, 'la card por vivienda vive en esta pestaña')
  assert.ok(body.indexOf('<AdministrativePanel') < body.indexOf('<InteriorAdministrativeCard'), 'va después de los bloques del proyecto (A4)')
  assert.match(body, /dwellings=\{dwellings\}/, 'la pestaña recibe las viviendas y las pasa a la card')
  assert.match(body, /onChange=\{onChangeAdministrative\}/, 'escribe el bloque de la derivación, no ProjectInfo')
  assert.match(body, /powerUnit=\{powerUnit\}/, 'lee las potencias en la unidad elegida')
  assert.match(body, /projectTitular=\{projectInfo\.titularName \?\? ''\}/, 'sólo lee el titular del proyecto para explicar la herencia')
  assert.match(body, /onViewElec3=\{onViewElec3\}/, 'el atajo abre la hoja 2 de esa vivienda')
  for (const prop of ['dwellings={interiorDwellings}', 'onChangeAdministrative={updateDerivationAdministrative}', 'powerUnit={powerUnit}', 'onViewElec3={setElec3DwellingId}']) {
    assert.ok(calc.includes(prop), `la calculadora cablea ${prop}`)
  }
})

test('S7: el texto del panel manda a la pestaña Administrativos, no a Cuadros', () => {
  assert.match(panel, /se declaran en la pestaña Administrativos/, 'el panel dice dónde están ahora los datos de cada instalación')
  assert.doesNotMatch(panel, /en cada vivienda, en Cuadros/, 'la frase que mandaba a Cuadros ya no está')
})

test('S7: la empresa instaladora se edita una sola vez, con sus seis datos', () => {
  const installer = panel.slice(panel.indexOf('INSTALLER_FIELDS'), panel.indexOf('PROJECT_TEXT_FIELDS'))

  for (const [key, label] of [
    ['companyName', 'Nombre de empresa'],
    ['companyNif', 'NIF de la empresa'],
    ['companyAddress', 'Dirección de empresa'],
    ['phone', 'Teléfono'],
    ['email', 'Correo electrónico'],
    ['installerNumber', 'Número de instalador autorizado'],
  ]) {
    assert.match(installer, new RegExp(`key: '${key}'`), `${label} writes ProjectInfo.${key}`)
    assert.match(installer, new RegExp(`label: '${label}'`), `el campo se rotula «${label}»`)
  }
})

test('S3: los datos del proyecto escriben titular, uso, emplazamiento y plantas', () => {
  const project = panel.slice(panel.indexOf('PROJECT_TEXT_FIELDS'), panel.indexOf('const INSTALLATION_TYPE_ITEMS'))

  for (const [key, label] of [
    ['titularName', 'Titular del proyecto'],
    ['uso', 'Uso'],
    ['workAddress', 'Calle de la obra'],
    ['floors', 'Número de plantas'],
    ['addressCity', 'Localidad'],
    ['addressPostalCode', 'Código postal'],
    ['distributorName', 'Empresa distribuidora'],
  ]) {
    assert.match(project, new RegExp(`key: '${key}'`), `${label} writes ProjectInfo.${key}`)
    assert.match(project, new RegExp(`label: '${label}'`), `el campo se rotula «${label}»`)
  }

  assert.match(project, /hint:/, 'el uso se declara opcional en su propio texto')
})

test('S2: «Número de plantas» se edita en Datos del proyecto y guía el croquis', () => {
  const project = panel.slice(panel.indexOf('PROJECT_TEXT_FIELDS'), panel.indexOf('const INSTALLATION_TYPE_ITEMS'))
  const floors = project.slice(project.indexOf("key: 'floors'"), project.indexOf("key: 'addressCity'"))

  assert.match(floors, /label: 'Número de plantas'/, 'el rótulo es «Número de plantas»')
  assert.match(floors, /placeholder: '4'/, 'el ejemplo de escritura es un número de plantas')
  assert.match(floors, /inputMode: 'numeric'/, 'el campo es numérico amigable')
  assert.match(floors, /hint: 'Total de plantas del croquis; incluye la planta baja si hay local\.'/, 'la ayuda explica qué plantas cuenta')
  assert.match(panel, /\| 'floors'/, 'el panel declara floors como clave de ProjectInfo')
  assert.match(panel, /inputMode=\{field\.inputMode\}/, 'TextField propaga inputMode al Input')
})

test('T3: el tipo de instalación ofrece Nueva, Ampliación y Reforma, y escribe installType', () => {
  assert.match(panel, /value: 'nueva', label: 'Nueva'/)
  assert.match(panel, /value: 'ampliacion', label: 'Ampliación'/)
  assert.match(panel, /value: 'reforma', label: 'Reforma'/)
  assert.match(panel, /onChange\('installType'/, 'the select writes ProjectInfo.installType')
})

test('S9: el panel dice que la firma y el sello se completan a mano', () => {
  assert.match(panel, /La firma del titular y el sello del instalador se completan a mano sobre el impreso/)
  assert.match(panel, /la aplicación no los genera ni los sustituye/)
})

test('S7: el diálogo del rail y el tab comparten el mismo editor, no hay dos', () => {
  // El editor vive una sola vez, en el panel; el diálogo del membrete monta las
  // mismas piezas. Un segundo editor a mano volvería a escribir los campos.
  assert.match(panel, /export function InstallerFields/)
  assert.match(panel, /export function ProjectDataFields/)
  assert.match(projectDialog, /<InstallerFields\b/)
  assert.match(projectDialog, /<ProjectDataFields\b/)
  assert.doesNotMatch(projectDialog, /updateProjectInfo\('companyName'/, 'el diálogo no vuelve a escribir el nombre de empresa a mano')
  assert.doesNotMatch(projectDialog, /updateProjectInfo\('phone'/, 'el diálogo no vuelve a escribir el teléfono a mano')
  assert.doesNotMatch(projectDialog, /updateProjectInfo\('workAddress'/, 'el diálogo no vuelve a escribir la dirección de obra a mano')
})

test('T3: cada campo lleva su rótulo y el selector se asocia con htmlFor/id', () => {
  const field = panel.slice(panel.indexOf('function TextField'), panel.indexOf('export function InstallerFields'))
  assert.match(field, /<label\b/, 'cada campo envuelve su control en un <label>')
  assert.match(field, /<span className="label">\{field\.label\}<\/span>/, 'el rótulo visible sale del mismo dato que el campo')
  assert.match(field, /<Input\b/, 'el control es el Input de la app')
  assert.match(field, /htmlFor=\{id\}/, 'el rótulo apunta al id del control')
  assert.match(field, /id=\{id\}/, 'el control recibe su id')

  assert.match(panel, /<label htmlFor="admin-install-type" className="label">Tipo de instalación<\/label>/, 'el rótulo del selector apunta a su control')
  assert.match(panel, /<SelectTrigger id="admin-install-type"/, 'el selector declara el id que el rótulo referencia')
})

test('T3: los dos ids nuevos son los únicos que el panel agrega a ProjectInfo', () => {
  assert.match(storage, /'companyNif'/)
  assert.match(storage, /'installerNumber'/)
  // Lo que es de la instalación no vuelve al proyecto: eso es T4, no este corte.
  for (const installationKey of ['addressNumber', 'addressFloor', 'addressDoor', 'superficieLocalM2', 'groundResistanceOhm']) {
    assert.doesNotMatch(panel, new RegExp(`'${installationKey}'`), `${installationKey} belongs to the derivation`)
  }
})

test('el rail conserva su tarjeta: Administrativos y Resumen no calculan nada', () => {
  // `RailTab` (components/rail-result.tsx) no tiene tarjeta administrativa ni de
  // resumen y ese archivo no es superficie de este corte, así que el rail sigue
  // resumiendo la previsión de cargas en esas dos pestañas.
  assert.match(calc, /tab=\{effectiveActiveTab\}/, 'the rail keeps receiving the tab it knows')
  assert.match(calc, /activeTabValue === 'administrativos' \|\| activeTabValue === 'resumen' \|\| activeTabValue === 'proyectos' \? 'cargas' : activeTabValue/, 'administrativos, resumen y proyectos caen en la previsión')
  assert.match(calc, /<Tabs value=\{activeTabValue\}/, 'la barra sí navega a esas pestañas')
})
