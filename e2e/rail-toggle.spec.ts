import { expect, test } from '@playwright/test'

/**
 * Minimizar el rail debe liberar ancho real para las tablas, no sólo ocultar
 * la tarjeta: el grid pierde su columna de 320 px. El control permanece fuera
 * del aside para poder restaurarlo.
 */
test('Minimizar el aside libera ancho y se puede restaurar', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 })
  await page.goto('/')

  const aside = page.locator('aside#project-rail')
  const toggle = page.getByRole('button', { name: 'Panel de proyecto' })
  const mainColumn = page.locator('main div.grid.min-w-0 > div').first()

  await expect(aside).toBeVisible()
  await expect(toggle).toHaveAttribute('aria-expanded', 'true')
  const before = (await mainColumn.boundingBox())!.width

  await toggle.click()
  await expect(aside).toBeHidden()
  await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  const after = (await mainColumn.boundingBox())!.width
  expect(after).toBeGreaterThan(before + 250)

  await toggle.click()
  await expect(aside).toBeVisible()
  await expect(toggle).toHaveAttribute('aria-expanded', 'true')
})

test('el plegado anima el grid y respeta movimiento reducido', async ({ page }) => {
  await page.goto('/')
  const grid = page.locator('main div.grid.min-w-0').first()
  await expect.poll(async () => grid.evaluate(el => getComputedStyle(el).transitionProperty)).toContain('grid-template-columns')

  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect.poll(async () => grid.evaluate(el => getComputedStyle(el).transitionDuration)).toBe('0s')
})
