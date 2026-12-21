import { expect, test } from '@playwright/test'
import { chooseExampleProjects, startWithExampleBuilding } from './helpers.ts'

/**
 * El control de ancho actúa sobre el shell completo, no sólo sobre el panel:
 * header, contenido y pie comparten la misma medida. La prueba mide el ancho
 * real en el navegador para detectar un toggle que pinte pero no expanda.
 */
test('Ancho completo expande el shell y vuelve al ancho de lectura', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 })
  await startWithExampleBuilding(page)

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

test('las pestañas caben sin scroll y los controles comparten su fila o bajan a la derecha', async ({ page }) => {
  for (const width of [768, 1600]) {
    await page.setViewportSize({ width, height: 900 })
    if (width === 768) {
      await startWithExampleBuilding(page)
    } else {
      await page.goto('/')
      await expect(page.getByRole('dialog')).toHaveCount(0)
      await expect(page.getByRole('tablist')).toBeVisible()
    }

    const tablist = page.getByRole('tablist')
    const toggle = page.getByRole('button', { name: 'Ancho completo' })
    const railToggle = page.getByRole('button', { name: 'Panel de proyecto' })
    await expect(tablist).toBeVisible()
    await expect(toggle).toBeVisible()
    await expect(railToggle).toBeVisible()

    const inside = await toggle.evaluate(el => Boolean(el.closest('[role="tablist"]')))
    expect(inside).toBe(false)

    const fill = await tablist.evaluate(el => {
      const parent = el.parentElement as HTMLElement
      const list = el as HTMLElement
      return {
        parentW: parent.getBoundingClientRect().width,
        listW: list.getBoundingClientRect().width,
        overflow: list.scrollWidth - list.clientWidth,
      }
    })
    // La fila completa queda asignada a las pestañas: la barra cabe sin scroll.
    expect(fill.parentW).toBeGreaterThan(0)
    expect(fill.listW).toBeLessThanOrEqual(fill.parentW + 1)
    expect(fill.overflow).toBeLessThanOrEqual(1)

    const listBox = (await tablist.boundingBox())!
    const toggleBox = (await toggle.boundingBox())!
    const railBox = (await railToggle.boundingBox())!
    if (width >= 1600) {
      // Con ancho suficiente, los controles comparten la fila de las pestañas.
      const centerY = (box: { y: number; height: number }) => box.y + box.height / 2
      expect(Math.abs(centerY(toggleBox) - centerY(listBox))).toBeLessThan(2)
      expect(Math.abs(centerY(railBox) - centerY(listBox))).toBeLessThan(2)
    } else {
      // En 768 las pestañas ocupan todo el ancho y los controles bajan.
      expect(toggleBox.y).toBeGreaterThanOrEqual(listBox.y + listBox.height)
      expect(railBox.y).toBeGreaterThanOrEqual(listBox.y + listBox.height)
    }
    // Agrupados al extremo derecho de la fila.
    expect(toggleBox.x).toBeLessThan(railBox.x)
    const rowRight = await page.locator('.tab-toolbar').evaluate(el => el.getBoundingClientRect().right - parseFloat(getComputedStyle(el).paddingRight))
    expect(Math.abs((railBox.x + railBox.width) - rowRight)).toBeLessThan(4)
  }
})

test('el control de ancho anuncia estado y acción', async ({ page }) => {
  await startWithExampleBuilding(page)

  const toggle = page.getByRole('button', { name: 'Ancho completo' })
  await expect(toggle).toHaveAttribute('aria-pressed', 'false')
  await expect(toggle).toHaveText('')
  await expect(toggle.locator('svg')).toHaveClass(/lucide-maximize-2/)

  await toggle.hover()
  await expect(page.getByText('Ancho completo', { exact: true })).toBeVisible()
  await expect(page.getByText('Ocupar todo el ancho de la pantalla')).toBeVisible()

  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-pressed', 'true')
  await expect(toggle.locator('svg')).toHaveClass(/lucide-minimize-2/)
  await expect(page.getByText('Volver al ancho centrado')).toBeVisible()
  await toggle.click()
})

test('el reorden de pestañas mide sólo el tablist', async ({ page }) => {
  await startWithExampleBuilding(page)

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
  await startWithExampleBuilding(page)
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
  await startWithExampleBuilding(page)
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
  await chooseExampleProjects(page)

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
  await chooseExampleProjects(page)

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
