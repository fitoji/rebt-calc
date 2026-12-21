import { expect, test } from '@playwright/test'
import { startWithExampleBuilding } from './helpers.ts'

/**
 * La fila de pestañas y los controles de vista (Ancho completo, Panel de
 * proyecto) quedan pegados al borde superior mientras se recorre el contenido.
 */
test('la fila de pestañas y controles queda sticky al desplazar', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 })
  await startWithExampleBuilding(page)
  await page.getByRole('tab', { name: /^LGA/ }).first().click()

  const row = page.locator('.tab-toolbar')
  await expect(row).toBeVisible()
  const top = async () => Math.round((await row.boundingBox())!.y)
  expect(await top()).toBeGreaterThan(50)

  await page.evaluate(() => window.scrollTo(0, 700))
  await expect.poll(top).toBeLessThanOrEqual(1)
  await expect(page.getByRole('tablist')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Ancho completo' })).toBeVisible()

  // El rail se pega debajo de la fila sticky, sin quedar tapado por ella.
  const railTop = await page.locator('#project-rail').evaluate(el => Math.round(el.getBoundingClientRect().top))
  const rowBottom = await row.evaluate(el => Math.round(el.getBoundingClientRect().bottom))
  expect(railTop).toBeGreaterThanOrEqual(rowBottom)
})

test('al ocultarse el header, Requisitos y Ayuda se suman a la barra sticky', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 })
  await startWithExampleBuilding(page)
  // La pantalla de carga no tiene alto para scrollear: espera la hidratación
  // antes de medir el comportamiento de la barra sticky.
  await expect(page.getByRole('tablist')).toBeVisible()

  const toolbar = page.locator('.tab-toolbar')
  const requisitos = toolbar.getByRole('link', { name: 'Requisitos para proyecto o memoria técnica' })
  const ayuda = toolbar.getByRole('link', { name: 'Cómo usar la app' })
  await expect(requisitos).toBeHidden()
  await expect(ayuda).toBeHidden()

  await page.evaluate(() => window.scrollTo(0, 700))
  await expect(requisitos).toBeVisible()
  await expect(ayuda).toBeVisible()
  await expect(requisitos).toHaveAttribute('href', '/requisitos')
  await expect(ayuda).toHaveAttribute('href', '/ayuda')

  // Los cuatro controles comparten la fila de las pestañas.
  const tablist = page.getByRole('tablist')
  const rail = page.getByRole('button', { name: 'Panel de proyecto' })
  const tabBox = (await tablist.boundingBox())!
  const reqBox = (await requisitos.boundingBox())!
  const railBox = (await rail.boundingBox())!
  const ayudaBox = (await ayuda.boundingBox())!
  const centerY = (box: { y: number; height: number }) => box.y + box.height / 2
  expect(Math.abs(centerY(reqBox) - centerY(tabBox))).toBeLessThan(2)
  expect(Math.abs(centerY(ayudaBox) - centerY(tabBox))).toBeLessThan(2)
  expect(Math.abs(centerY(railBox) - centerY(tabBox))).toBeLessThan(2)
  expect(reqBox.x).toBeGreaterThan(tabBox.x + tabBox.width)
  expect(reqBox.x).toBeLessThan(ayudaBox.x)
  expect(ayudaBox.x).toBeLessThan(railBox.x)

  await requisitos.hover()
  await expect(page.getByText('Requisitos', { exact: true })).toBeVisible()
  await expect(page.getByText('Requisitos para proyecto o memoria técnica')).toBeVisible()
  await ayuda.hover()
  await expect(page.getByText('Ayuda', { exact: true })).toBeVisible()
  await expect(page.getByText('Cómo usar la app')).toBeVisible()
})
