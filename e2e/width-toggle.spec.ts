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

test('el control de ancho vive en la fila de pestañas, fuera del tablist', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 })
  await page.goto('/')

  const toggle = page.getByRole('button', { name: 'Ancho completo' })
  const tablist = page.getByRole('tablist')
  await expect(toggle).toBeVisible()
  await expect(tablist).toBeVisible()

  const inside = await toggle.evaluate(el => Boolean(el.closest('[role="tablist"]')))
  expect(inside).toBe(false)

  const listBox = (await tablist.boundingBox())!
  const toggleBox = (await toggle.boundingBox())!
  // Misma fila y a la derecha del tablist; nunca dentro de él.
  expect(Math.abs((toggleBox.y + toggleBox.height / 2) - (listBox.y + listBox.height / 2))).toBeLessThan(40)
  expect(toggleBox.x).toBeGreaterThanOrEqual(listBox.x + listBox.width - 1)
})

test('el control de ancho anuncia estado y acción', async ({ page }) => {
  await page.goto('/')

  const toggle = page.getByRole('button', { name: 'Ancho completo' })
  await expect(toggle).toHaveAttribute('aria-pressed', 'false')
  await expect(toggle).toHaveAttribute('title', 'Ocupar todo el ancho de la pantalla')
  await expect(toggle).toContainText('Ancho completo')
  await expect(toggle.locator('svg')).toHaveClass(/lucide-maximize-2/)

  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-pressed', 'true')
  await expect(toggle).toHaveAttribute('title', 'Volver al ancho centrado')
  await expect(toggle.locator('svg')).toHaveClass(/lucide-minimize-2/)
  await toggle.click()
})

test('el reorden de pestañas mide sólo el tablist', async ({ page }) => {
  await page.goto('/')

  const toggle = page.getByRole('button', { name: 'Ancho completo' })
  await expect(toggle).toBeVisible()

  const wrapperContainsControl = await toggle.evaluate(el => {
    const list = document.querySelector('[role="tablist"]')
    const wrapper = list?.parentElement ?? null
    return wrapper ? wrapper.contains(el) : null
  })
  expect(wrapperContainsControl).toBe(false)
})

test('header, contenido y footer comparten el mismo ancho', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 })
  await page.goto('/')
  // Espera a que la calculadora hidrate y reemplace la pantalla de carga.
  await expect(page.locator('header > div.shell-width')).toBeVisible()

  const measure = () => page.evaluate(() => {
    const width = (selector: string) => {
      const el = document.querySelector(selector)
      return el ? Math.round(el.getBoundingClientRect().width) : null
    }
    return {
      header: width('header > div.shell-width'),
      content: width('main > div.shell-width'),
      footer: width('footer > div.shell-width'),
    }
  })

  const before = await measure()
  expect(before.header).not.toBeNull()
  expect(before.header).toBe(before.content)
  expect(before.footer).toBe(before.content)

  const toggle = page.getByRole('button', { name: 'Ancho completo' })
  await toggle.click()
  await expect.poll(async () => (await measure()).content).toBeGreaterThan(before.content!)
  const after = await measure()
  expect(after.header).toBe(after.content)
  expect(after.footer).toBe(after.content)
  await toggle.click()
})

test('Ancho completo reparte las rejillas en más columnas en vez de estirar', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1000 })
  await page.goto('/')
  await page.getByRole('tab', { name: /^LGA/ }).first().click()

  const grid = page.locator('.tab-panel:visible .wide-grid').first()
  await expect(grid).toBeVisible()
  const columns = () => grid.evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').filter(Boolean).length)

  const before = await columns()
  expect(before).toBe(2)

  await page.getByRole('button', { name: 'Ancho completo' }).click()
  await expect.poll(columns).toBeGreaterThan(before)
})

test('en móvil los controles de vista no se muestran y la navegación es un menú', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')

  const menuButton = page.getByRole('button', { name: /^Módulos:/ })
  await expect(menuButton).toBeVisible()
  await expect(page.getByRole('tablist')).toBeHidden()
  await expect(page.getByRole('button', { name: 'Ancho completo' })).toBeHidden()
  await expect(page.getByRole('button', { name: 'Panel de proyecto' })).toBeHidden()

  await page.setViewportSize({ width: 768, height: 900 })
  await expect(page.getByRole('tablist')).toBeVisible()
  await expect(menuButton).toBeHidden()
  await expect(page.getByRole('button', { name: 'Ancho completo' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Panel de proyecto' })).toBeVisible()
})

test('en móvil un botón burger abre el menú de módulos y cambia de pestaña', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')

  const trigger = page.getByRole('button', { name: /^Módulos:/ })
  await expect(trigger).toBeVisible()
  await trigger.click()

  const menu = page.getByRole('menu')
  await expect(menu).toBeVisible()
  await expect(page.getByRole('menuitemradio')).toHaveCount(await page.locator('[role=tab]').count())

  await page.getByRole('menuitemradio', { name: 'LGA' }).click()
  await expect(menu).toBeHidden()
  await expect(trigger).toHaveAccessibleName(/Módulos: LGA/)
  await expect(page.locator('[role=tab][aria-selected="true"]')).toContainText('LGA')
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBe(0)
})
