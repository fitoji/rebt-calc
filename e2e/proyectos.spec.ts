import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'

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

function projectCard(page: Page, name: string) {
  return page.locator('article').filter({ has: page.getByRole('heading', { name, exact: true }) })
}

function activeTitle(page: Page) {
  return page.locator('#proyectos-active-title')
}

function areaInput(page: Page) {
  return page.getByLabel(FIRST_AREA, { exact: true })
}

async function openProyectos(page: Page) {
  await page.goto('/')
  await page.getByRole('tab', { name: 'Proyectos' }).click()
  await expect(page.getByRole('heading', { name: 'Proyectos', exact: true })).toBeVisible()
}

async function openCargas(page: Page) {
  await page.getByRole('tab', { name: 'Previsión de cargas' }).click()
}

async function waitForAutosave(page: Page) {
  await expect(page.getByText('Guardando…')).toBeVisible()
  await expect(page.getByText('Guardado en este dispositivo')).toBeVisible({ timeout: 10_000 })
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 1000 })
})

test('crear un segundo proyecto y alternar conserva los valores de cada uno', async ({ page }) => {
  await openProyectos(page)
  await expect(page.getByRole('region', { name: 'Proyecto y salidas' })).toBeVisible()

  await openCargas(page)
  await expect(areaInput(page)).toHaveValue('90')
  await areaInput(page).fill('111')
  await waitForAutosave(page)

  await page.getByRole('tab', { name: 'Proyectos' }).click()
  await page.getByRole('button', { name: 'Nuevo proyecto' }).click()
  await expect(activeTitle(page)).toHaveText('Proyecto 2')
  await expect(projectCard(page, 'Proyecto 2')).toBeVisible()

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
  await page.goto('/')
  await openCargas(page)
  const field = areaInput(page)
  await expect(field).toHaveValue('90')

  await field.fill('777')
  await waitForAutosave(page)

  await page.reload()
  await openCargas(page)
  await expect(areaInput(page)).toHaveValue('777')
})

test('exportar una copia .db e importarla recupera los proyectos; un archivo inválido no borra nada', async ({ page }) => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'electrocalc-e2e-'))
  try {
    await openProyectos(page)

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
