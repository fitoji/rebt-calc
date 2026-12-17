import { expect, test } from '@playwright/test'

/**
 * El control de ancho actúa sobre el shell completo, no sólo sobre el panel:
 * header, contenido y pie comparten la misma medida. La prueba mide el ancho
 * real en el navegador para detectar un toggle que pinte pero no expanda.
 */
test('Ancho completo expande el shell y vuelve al ancho de lectura', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 })
  await page.goto('/')

  const toggle = page.getByRole('button', { name: 'Ancho completo' })
  await expect(toggle).toBeVisible()
  await expect(toggle).toHaveAttribute('aria-pressed', 'false')

  const content = page.locator('main > div.shell-width')
  const header = page.locator('header > div.shell-width')
  const width = async () => (await content.boundingBox())!.width
  await expect.poll(width).toBeLessThanOrEqual(1280)

  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(width).toBeGreaterThan(1550)
  await expect.poll(async () => (await header.boundingBox())!.width).toBeGreaterThan(1550)

  // 100% del contenedor, nunca 100vw: no debe aparecer scroll horizontal.
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(overflow).toBeLessThanOrEqual(1)

  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-pressed', 'false')
  await expect.poll(width).toBeLessThanOrEqual(1280)
})
