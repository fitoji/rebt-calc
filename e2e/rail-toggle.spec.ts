import { expect, test } from '@playwright/test'
import { startWithExampleBuilding } from './helpers.ts'

/**
 * Minimizar el rail debe liberar ancho real para las tablas, no sólo ocultar
 * la tarjeta: el grid pierde su columna de 320 px. El control permanece fuera
 * del aside para poder restaurarlo.
 */
test('Minimizar el aside libera ancho y se puede restaurar', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 })
  await startWithExampleBuilding(page)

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
  await startWithExampleBuilding(page)
  const grid = page.locator('main div.grid.min-w-0').first()
  await expect.poll(async () => grid.evaluate(el => getComputedStyle(el).transitionProperty)).toContain('grid-template-columns')

  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect.poll(async () => grid.evaluate(el => getComputedStyle(el).transitionDuration)).toBe('0s')
})

test('el control del rail comparte la fila de las pestañas, al extremo derecho y fuera del tablist', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 })
  await startWithExampleBuilding(page)

  const toggle = page.getByRole('button', { name: 'Panel de proyecto' })
  const tablist = page.getByRole('tablist')
  await expect(toggle).toBeVisible()
  await expect(tablist).toBeVisible()

  const inside = await toggle.evaluate(el => Boolean(el.closest('[role="tablist"]')))
  expect(inside).toBe(false)

  const listBox = (await tablist.boundingBox())!
  const toggleBox = (await toggle.boundingBox())!
  // En la misma fila que las pestañas y al extremo derecho de la barra.
  const centerY = (box: { y: number; height: number }) => box.y + box.height / 2
  expect(Math.abs(centerY(toggleBox) - centerY(listBox))).toBeLessThan(2)
  const rowRight = await page.locator('.tab-toolbar').evaluate(el => el.getBoundingClientRect().right - parseFloat(getComputedStyle(el).paddingRight))
  expect(Math.abs((toggleBox.x + toggleBox.width) - rowRight)).toBeLessThan(4)
})

test('el control del rail es un disclosure accesible', async ({ page }) => {
  await startWithExampleBuilding(page)

  const toggle = page.getByRole('button', { name: 'Panel de proyecto' })
  await expect(toggle).toHaveAttribute('aria-controls', 'project-rail')
  await expect(toggle).toHaveAttribute('aria-expanded', 'true')
  await expect(toggle.locator('svg')).toHaveClass(/lucide-panel-right-close/)

  await toggle.hover()
  await expect(page.getByText('Panel de proyecto', { exact: true })).toBeVisible()
  await expect(page.getByText('Minimizar el panel de proyecto')).toBeVisible()

  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  await expect(toggle.locator('svg')).toHaveClass(/lucide-panel-right-open/)
  await expect(page.getByText('Mostrar el panel de proyecto')).toBeVisible()
  await toggle.click()
})

test('el aside tiene id, estado de plegado y sale del árbol accesible', async ({ page }) => {
  await startWithExampleBuilding(page)

  const aside = page.locator('aside#project-rail')
  const toggle = page.getByRole('button', { name: 'Panel de proyecto' })

  await expect(aside).toBeVisible()
  await expect(aside).not.toHaveAttribute('data-collapsed', 'true')
  await expect(aside).not.toHaveAttribute('aria-hidden', 'true')
  await expect(aside).not.toHaveAttribute('inert', '')

  await toggle.click()
  await expect(aside).toHaveAttribute('data-collapsed', 'true')
  await expect(aside).toHaveAttribute('aria-hidden', 'true')
  await expect(aside).toHaveAttribute('inert', '')
  await toggle.click()
  await expect(aside).not.toHaveAttribute('inert', '')
})

test('el grid mantiene dos columnas: el rail conserva su ancho y se plega a cero', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 })
  await startWithExampleBuilding(page)

  const grid = page.locator('main div.grid.min-w-0').first()
  const toggle = page.getByRole('button', { name: 'Panel de proyecto' })
  const columns = () => grid.evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').filter(Boolean).map(parseFloat))

  const expanded = await columns()
  expect(expanded.length).toBe(2)
  expect(expanded[1]).toBeGreaterThan(300)

  await toggle.click()
  await expect.poll(async () => (await columns())[1]).toBeLessThan(1)
})
