import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { chooseExampleProjects, dismissExamplesChoice, FIRST_RUN_DIALOG } from './helpers.ts'

/**
 * Pestaña Proyectos: lo que la suite de `node --test` no puede demostrar.
 *
 * Acá se ejercita la base SQLite real en el navegador (sql.js + IndexedDB): que
 * dos proyectos conserven sus valores al alternar, que renombrar, duplicar y
 * eliminar funcionen con la confirmación en línea, que los proyectos y el activo
 * sobrevivan a una recarga, que el autoguardado persista un cambio y que una
 * copia `.db` descargada se pueda volver a importar sin perder datos, mientras
 * un archivo inválido se rechaza sin tocar los proyectos actuales.
 */
const FIRST_AREA = 'Superficie (m²/viv.) · Vivienda 1'
const EXAMPLE_PROJECTS = [
  'Vivienda unifamiliar aislada',
  'Edificio Colón 24 · 11 viviendas',
  'Comunidad Rambla Nova · garaje + IRVE',
  'Nave industrial Polígon Nord · 6 locales',
]

function projectCard(page: Page, name: string) {
  return page.locator('article').filter({ has: page.getByRole('heading', { name, exact: true }) })
}

function activeTitle(page: Page) {
  return page.locator('#proyectos-active-title')
}

function requireBox(box: { x: number, y: number, width: number, height: number } | null) {
  expect(box, 'la tarjeta tiene caja visible').not.toBeNull()
  if (box == null) throw new Error('la tarjeta no tiene caja visible')
  return box
}

function areaInput(page: Page) {
  return page.getByLabel(FIRST_AREA, { exact: true })
}

async function openProyectosTab(page: Page) {
  await page.getByRole('tab', { name: 'Proyectos' }).click()
  await expect(page.getByRole('heading', { name: 'Proyectos', exact: true })).toBeVisible()
}

/** Abre un navegador limpio y empieza vacío: un solo «Proyecto 1» sin datos. */
async function openProyectos(page: Page) {
  await page.goto('/')
  await dismissExamplesChoice(page)
  await openProyectosTab(page)
}

/** Carga el edificio de ejemplo en el proyecto activo con el botón de la pestaña. */
async function loadExampleInActiveProject(page: Page) {
  await page.getByRole('button', { name: 'Cargar ejemplo', exact: true }).click()
  await waitForAutosave(page)
}

async function openCargas(page: Page) {
  await page.getByRole('tab', { name: 'Previsión de cargas' }).click()
}

async function waitForAutosave(page: Page) {
  await expect(page.getByText('Guardando…').first()).toBeVisible()
  await expect(page.getByText('Guardado en este dispositivo').first()).toBeVisible({ timeout: 10_000 })
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 1000 })
})

test('crear un segundo proyecto y alternar conserva los valores de cada uno', async ({ page }) => {
  await openProyectos(page)
  await expect(page.getByRole('region', { name: 'Proyecto y salidas' })).toBeVisible()
  await loadExampleInActiveProject(page)

  await openCargas(page)
  await expect(areaInput(page)).toHaveValue('90')
  await areaInput(page).fill('111')
  await waitForAutosave(page)

  await page.getByRole('tab', { name: 'Proyectos' }).click()
  await page.getByRole('button', { name: 'Nuevo proyecto' }).click()
  await expect(activeTitle(page)).toHaveText('Proyecto 2')
  await expect(projectCard(page, 'Proyecto 2')).toBeVisible()

  // El proyecto nuevo arranca vacío: el ejemplo se carga a mano para probar el intercambio.
  await loadExampleInActiveProject(page)
  await openCargas(page)
  await expect(areaInput(page)).toHaveValue('90')
  await areaInput(page).fill('222')
  await waitForAutosave(page)

  await page.getByRole('tab', { name: 'Proyectos' }).click()
  await projectCard(page, 'Proyecto 1').getByRole('button', { name: 'Abrir' }).click()
  await expect(activeTitle(page)).toHaveText('Proyecto 1')
  await openCargas(page)
  await expect(areaInput(page)).toHaveValue('111')

  await page.getByRole('tab', { name: 'Proyectos' }).click()
  await projectCard(page, 'Proyecto 2').getByRole('button', { name: 'Abrir' }).click()
  await expect(activeTitle(page)).toHaveText('Proyecto 2')
  await openCargas(page)
  await expect(areaInput(page)).toHaveValue('222')
})

test('renombrar, duplicar y eliminar un proyecto con la confirmación en línea', async ({ page }) => {
  await openProyectos(page)

  const original = projectCard(page, 'Proyecto 1')
  await original.getByRole('button', { name: 'Renombrar' }).click()
  await page.getByLabel('Nuevo nombre para Proyecto 1').fill('Edificio Colón')
  await page.getByRole('button', { name: 'Guardar', exact: true }).click()
  await expect(activeTitle(page)).toHaveText('Edificio Colón')

  const renamed = projectCard(page, 'Edificio Colón')
  await expect(renamed).toBeVisible()
  await renamed.getByRole('button', { name: 'Duplicar' }).click()
  await expect(page.getByText('Proyecto duplicado como «Edificio Colón (copia)».')).toBeVisible()

  const copy = projectCard(page, 'Edificio Colón (copia)')
  await expect(copy).toBeVisible()

  // La eliminación pide confirmación en la propia tarjeta y se puede cancelar.
  await copy.getByRole('button', { name: 'Eliminar', exact: true }).click()
  await expect(copy.getByText('¿Eliminar «Edificio Colón (copia)»?')).toBeVisible()
  await copy.getByRole('button', { name: 'Cancelar' }).click()
  await expect(copy.getByRole('button', { name: 'Eliminar', exact: true })).toBeVisible()

  await copy.getByRole('button', { name: 'Eliminar', exact: true }).click()
  await copy.getByRole('button', { name: 'Eliminar proyecto' }).click()
  await expect(copy).toHaveCount(0)
  await expect(page.getByText('Proyecto «Edificio Colón (copia)» eliminado de este navegador.')).toBeVisible()
})

test('los proyectos y el proyecto activo sobreviven a una recarga', async ({ page }) => {
  await openProyectos(page)
  await page.getByRole('button', { name: 'Nuevo proyecto' }).click()
  await expect(activeTitle(page)).toHaveText('Proyecto 2')

  const created = projectCard(page, 'Proyecto 2')
  await created.getByRole('button', { name: 'Renombrar' }).click()
  await page.getByLabel('Nuevo nombre para Proyecto 2').fill('Edificio B')
  await page.getByRole('button', { name: 'Guardar', exact: true }).click()
  await expect(activeTitle(page)).toHaveText('Edificio B')

  await page.reload()
  await page.getByRole('tab', { name: 'Proyectos' }).click()

  await expect(activeTitle(page)).toHaveText('Edificio B')
  await expect(projectCard(page, 'Edificio B')).toBeVisible()
  await expect(projectCard(page, 'Proyecto 1')).toBeVisible()
  await expect(projectCard(page, 'Edificio B').getByText('Activo')).toBeVisible()
})

test('un cambio se persiste con el autoguardado y sigue ahí tras recargar', async ({ page }) => {
  await openProyectos(page)
  await loadExampleInActiveProject(page)
  await openCargas(page)
  const field = areaInput(page)
  await expect(field).toHaveValue('90')

  await field.fill('777')
  await waitForAutosave(page)

  await page.reload()
  await expect(page.getByRole('tablist')).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await openCargas(page)
  await expect(areaInput(page)).toHaveValue('777')
})

test('exportar una copia .db e importarla recupera los proyectos; un archivo inválido no borra nada', async ({ page }) => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'electrocalc-e2e-'))
  try {
    await openProyectos(page)
    await loadExampleInActiveProject(page)

    const original = projectCard(page, 'Proyecto 1')
    await original.getByRole('button', { name: 'Renombrar' }).click()
    await page.getByLabel('Nuevo nombre para Proyecto 1').fill('Casa Colón')
    await page.getByRole('button', { name: 'Guardar', exact: true }).click()
    await expect(activeTitle(page)).toHaveText('Casa Colón')

    await openCargas(page)
    await expect(areaInput(page)).toHaveValue('90')
    await areaInput(page).fill('88')
    await waitForAutosave(page)

    await page.getByRole('tab', { name: 'Proyectos' }).click()
    const downloadPromise = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Descargar copia (.db)' }).click()
    const download = await downloadPromise
    expect(download.suggestedFilename()).toBe('electrocalc-casa-colon.db')
    const dbPath = path.join(dir, 'casa-colon.db')
    await download.saveAs(dbPath)

    // Cambiamos la base actual borrando el único proyecto antes de reimportar.
    const activeCard = projectCard(page, 'Casa Colón')
    await activeCard.getByRole('button', { name: 'Eliminar', exact: true }).click()
    await activeCard.getByRole('button', { name: 'Eliminar proyecto' }).click()
    await expect(projectCard(page, 'Casa Colón')).toHaveCount(0)
    await expect(activeTitle(page)).toHaveText('Proyecto 1')

    await page.getByLabel('Cargar proyecto (.db o .json)').setInputFiles(dbPath)
    await expect(page.getByText(/Base de datos cargada desde casa-colon\.db\. Se guardó una copia de la anterior\./)).toBeVisible()
    await expect(activeTitle(page)).toHaveText('Casa Colón')
    await expect(projectCard(page, 'Casa Colón')).toBeVisible()
    await expect(page.locator('article')).toHaveCount(1)

    await openCargas(page)
    await expect(areaInput(page)).toHaveValue('88')
    await page.getByRole('tab', { name: 'Proyectos' }).click()

    const invalidPath = path.join(dir, 'invalido.db')
    await writeFile(invalidPath, Buffer.from('esto no es una base de datos sqlite'))
    await page.getByLabel('Cargar proyecto (.db o .json)').setInputFiles(invalidPath)
    await expect(page.getByRole('alert').filter({ hasText: /No se pudo cargar invalido\.db/ })).toBeVisible()
    await expect(page.getByRole('alert').filter({ hasText: /no es una base de datos SQLite válida/i })).toBeVisible()
    await expect(activeTitle(page)).toHaveText('Casa Colón')
    await expect(page.locator('article')).toHaveCount(1)

    await openCargas(page)
    await expect(areaInput(page)).toHaveValue('88')
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('primer arranque: el diálogo ofrece cargar los 4 proyectos de ejemplo con Edificio Colón 24 activo', async ({ page }) => {
  await page.goto('/')
  const dialog = page.getByRole('dialog', { name: FIRST_RUN_DIALOG })
  await expect(dialog).toBeVisible()
  for (const name of EXAMPLE_PROJECTS) {
    await expect(dialog.getByText(name, { exact: true })).toBeVisible()
  }

  await chooseExampleProjects(page)
  await openProyectosTab(page)
  await expect(activeTitle(page)).toHaveText('Edificio Colón 24 · 11 viviendas')
  await expect(page.locator('article')).toHaveCount(4)
  for (const name of EXAMPLE_PROJECTS) {
    await expect(projectCard(page, name)).toBeVisible()
  }
  await expect(projectCard(page, 'Edificio Colón 24 · 11 viviendas').getByText('Activo')).toBeVisible()
  await expect(page.locator('article svg[role="img"]')).toHaveCount(4)

  await openCargas(page)
  await expect(areaInput(page)).toHaveValue('90')
})

test('Cargar proyectos de ejemplo recrea los ejemplos sin duplicarlos', async ({ page }) => {
  await openProyectos(page)
  await expect(page.locator('article')).toHaveCount(1)

  await page.getByRole('button', { name: 'Cargar proyectos de ejemplo' }).click()
  await expect(page.getByText('Se agregaron 4 proyectos de ejemplo.')).toBeVisible()
  await expect(page.locator('article')).toHaveCount(5)
  await expect(activeTitle(page)).toHaveText('Edificio Colón 24 · 11 viviendas')
  for (const name of EXAMPLE_PROJECTS) {
    await expect(projectCard(page, name)).toHaveCount(1)
  }
  await expect(projectCard(page, 'Edificio Colón 24 · 11 viviendas').getByText('Activo')).toBeVisible()

  await page.getByRole('button', { name: 'Cargar proyectos de ejemplo' }).click()
  await expect(page.getByText('Los proyectos de ejemplo ya están en la lista.')).toBeVisible()
  await expect(page.locator('article')).toHaveCount(5)
  for (const name of EXAMPLE_PROJECTS) {
    await expect(projectCard(page, name)).toHaveCount(1)
  }

  const nave = projectCard(page, 'Nave industrial Polígon Nord · 6 locales')
  await nave.getByRole('button', { name: 'Eliminar', exact: true }).click()
  await nave.getByRole('button', { name: 'Eliminar proyecto' }).click()
  await expect(projectCard(page, 'Nave industrial Polígon Nord · 6 locales')).toHaveCount(0)

  await page.getByRole('button', { name: 'Cargar proyectos de ejemplo' }).click()
  await expect(page.getByText('Se agregó 1 proyecto de ejemplo.')).toBeVisible()
  await expect(page.locator('article')).toHaveCount(5)
  for (const name of EXAMPLE_PROJECTS) {
    await expect(projectCard(page, name)).toHaveCount(1)
  }
})

test('clic en el cuerpo de la tarjeta abre el proyecto y las acciones no lo abren', async ({ page }) => {
  await openProyectos(page)
  await page.getByRole('button', { name: 'Nuevo proyecto' }).click()
  await expect(activeTitle(page)).toHaveText('Proyecto 2')

  // El overlay del botón del nombre cubre todo el cuerpo de la tarjeta inactiva.
  const first = projectCard(page, 'Proyecto 1')
  const box = requireBox(await first.boundingBox())
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  await expect(activeTitle(page)).toHaveText('Proyecto 1')

  // Renombrar y Eliminar están por encima del overlay y no abren el proyecto.
  const second = projectCard(page, 'Proyecto 2')
  await second.getByRole('button', { name: 'Renombrar' }).click()
  await expect(page.getByLabel('Nuevo nombre para Proyecto 2')).toBeVisible()
  await expect(activeTitle(page)).toHaveText('Proyecto 1')
  // Mientras se renombra, el h4 con el nombre se reemplaza por el formulario:
  // la tarjeta se localiza por su input, no por el heading.
  const renaming = page.locator('article').filter({ has: page.getByLabel('Nuevo nombre para Proyecto 2') })
  await renaming.getByRole('button', { name: 'Cancelar' }).click()
  await expect(second.getByRole('heading', { name: 'Proyecto 2', exact: true })).toBeVisible()

  await second.getByRole('button', { name: 'Eliminar', exact: true }).click()
  await expect(second.getByText('¿Eliminar «Proyecto 2»?')).toBeVisible()
  await expect(activeTitle(page)).toHaveText('Proyecto 1')
  await second.getByRole('button', { name: 'Cancelar' }).click()
})

test('Enter en el nombre de la tarjeta abre el proyecto y la tarjeta activa no hace nada', async ({ page }) => {
  await openProyectos(page)
  await page.getByRole('button', { name: 'Nuevo proyecto' }).click()
  await expect(activeTitle(page)).toHaveText('Proyecto 2')

  const inactiveName = projectCard(page, 'Proyecto 1').getByRole('button', { name: 'Proyecto 1', exact: true })
  await inactiveName.focus()
  await page.keyboard.press('Enter')
  await expect(activeTitle(page)).toHaveText('Proyecto 1')

  const activeCard = projectCard(page, 'Proyecto 1')
  const activeName = activeCard.getByRole('button', { name: 'Proyecto 1', exact: true })
  await expect(activeName).toBeDisabled()
  const box = requireBox(await activeCard.boundingBox())
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  await expect(activeTitle(page)).toHaveText('Proyecto 1')
})

test('primer arranque: Empezar vacío deja Proyecto 1 vacío y no vuelve a sembrar al recargar', async ({ page }) => {
  await page.goto('/')
  const dialog = page.getByRole('dialog', { name: FIRST_RUN_DIALOG })
  await expect(dialog).toBeVisible()
  await dismissExamplesChoice(page)

  await openProyectosTab(page)
  await expect(activeTitle(page)).toHaveText('Proyecto 1')
  await expect(projectCard(page, 'Proyecto 1')).toBeVisible()
  await expect(page.locator('article')).toHaveCount(1)

  await openCargas(page)
  await expect(page.getByText('No hay viviendas añadidas.')).toBeVisible()
  await expect(areaInput(page)).toHaveCount(0)

  await page.reload()
  await expect(page.getByRole('tablist')).toBeVisible()
  await expect(dialog).toHaveCount(0)
  await openCargas(page)
  await expect(page.getByText('No hay viviendas añadidas.')).toBeVisible()
  await expect(areaInput(page)).toHaveCount(0)
  await openProyectosTab(page)
  await expect(activeTitle(page)).toHaveText('Proyecto 1')
  await expect(page.locator('article')).toHaveCount(1)
})

test('abrir un proyecto no mueve la tarjeta de lugar', async ({ page }) => {
  await openProyectos(page)
  await page.getByRole('button', { name: 'Nuevo proyecto' }).click()
  await expect(activeTitle(page)).toHaveText('Proyecto 2')

  // Con «Más recientes», el autoguardado que dispara abrir el proyecto toca
  // updated_at: la lista tiene que quedarse en el mismo orden.
  const headings = () => page.locator('article h4').allInnerTexts()
  const before = await headings()
  await projectCard(page, 'Proyecto 1').getByRole('button', { name: 'Abrir' }).click()
  await expect(activeTitle(page)).toHaveText('Proyecto 1')
  await expect(projectCard(page, 'Proyecto 1').getByText('Activo')).toBeVisible()
  await page.waitForTimeout(1200)
  expect(await headings()).toEqual(before)
})
