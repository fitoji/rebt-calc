import { expect, test } from '@playwright/test'

/**
 * La fila de pestañas y los controles de vista (Ancho completo, Panel de
 * proyecto) quedan pegados al borde superior mientras se recorre el contenido.
 */
test('la fila de pestañas y controles queda sticky al desplazar', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 })
  await page.goto('/')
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
