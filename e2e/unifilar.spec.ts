import { readFileSync } from 'node:fs'
import path from 'node:path'
import { expect, test } from '@playwright/test'

/**
 * Esquema unifilar: lo que las pruebas de `node --test` no pueden demostrar.
 *
 * El resto de la suite verifica el código con expresiones regulares. Acá se
 * comprueba el comportamiento real: que el foco llegue a los elementos del
 * dibujo, que Enter y Espacio seleccionen, que Escape suelte y que el zoom
 * anuncie su nivel.
 *
 * El fixture es un proyecto guardado **por la propia aplicación**: se generó
 * abriendo el ejemplo, pulsando «Generar desde previsión» y eligiendo el tipo
 * del diferencial D1 en Cuadros. Sembrarlo con `addInitScript` evita repetir ese
 * recorrido en cada prueba y, de paso, comprueba que un proyecto guardado se
 * sigue cargando.
 */
// El paquete es CommonJS, así que `import.meta` no está disponible: la ruta
// relativa parte del directorio del proyecto, que es donde corre Playwright.
const fixture = JSON.parse(
  readFileSync(path.join(process.cwd(), 'e2e/fixtures/proyecto-con-cuadros.json'), 'utf8'),
) as Record<string, string>

test.beforeEach(async ({ page }) => {
  await page.addInitScript(entries => {
    for (const [name, value] of Object.entries(entries)) window.localStorage.setItem(name, value)
  }, fixture)
  await page.goto('/')
  await page.getByRole('tab', { name: 'Esquema' }).click()
})

test('la lámina describe la escena y sus elementos son alcanzables', async ({ page }) => {
  const region = page.getByRole('region', { name: /Esquema unifilar/ })
  await expect(region).toBeVisible()
  await expect(region).toHaveAttribute('aria-label', /elementos se pueden seleccionar/)

  const seleccionables = await page.locator('svg [role="button"]').count()
  expect(seleccionables).toBeGreaterThan(3)

  await expect(page.getByRole('button', { name: /Acometida y LGA/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /^DI-1 ·/ }).first()).toBeVisible()
})

test('Enter selecciona, el detalle aparece y Escape lo suelta', async ({ page }) => {
  const origin = page.getByRole('button', { name: /Acometida y LGA/ })
  await origin.focus()
  await expect(origin).toBeFocused()
  await page.keyboard.press('Enter')

  await expect(origin).toHaveAttribute('aria-pressed', 'true')
  const detalle = page.locator('#unifilar-detail-title')
  await expect(detalle).toBeVisible()
  await expect(detalle).toHaveText(/Acometida y línea general de alimentación/)
  await expect(page.getByText('In de la LGA')).toBeVisible()

  await page.keyboard.press('Escape')
  await expect(page.locator('#unifilar-detail-title')).toHaveCount(0)
})

test('Espacio selecciona una derivación y su detalle trae los números del cálculo', async ({ page }) => {
  const proteccion = page.getByRole('button', { name: /^DI-1 · .*protección/ })
  await proteccion.focus()
  await page.keyboard.press(' ')

  await expect(proteccion).toHaveAttribute('aria-pressed', 'true')
  const detalle = page.locator('#unifilar-detail-title')
  await expect(detalle).toHaveText(/DI-1 ·/)
  for (const campo of ['Potencia', 'Sección', 'In de la derivación', 'Cable', 'Caída']) {
    await expect(page.getByRole('term').filter({ hasText: campo })).toBeVisible()
  }
  await expect(page.getByRole('definition').filter({ hasText: /mm²/ }).first()).toBeVisible()
})

test('volver a activar el mismo elemento lo deselecciona', async ({ page }) => {
  const origin = page.getByRole('button', { name: /Acometida y LGA/ })
  await origin.click()
  await expect(page.locator('#unifilar-detail-title')).toBeVisible()
  await origin.click()
  await expect(page.locator('#unifilar-detail-title')).toHaveCount(0)
})

test('el zoom avanza por escalones, se anuncia y vuelve al 100 %', async ({ page }) => {
  const nivel = page.locator('output')
  await expect(nivel).toHaveText('100 %')
  await expect(page.getByRole('button', { name: 'Alejar el esquema' })).toBeDisabled()

  await page.getByRole('button', { name: 'Acercar el esquema' }).click()
  await expect(nivel).toHaveText('125 %')
  await page.getByRole('button', { name: 'Acercar el esquema' }).click()
  await expect(nivel).toHaveText('150 %')

  await page.getByRole('button', { name: 'Ajustar el esquema al ancho' }).click()
  await expect(nivel).toHaveText('100 %')
})

test('el zoom no se pierde al seleccionar, y la selección no cambia el nivel', async ({ page }) => {
  const nivel = page.locator('output')
  await page.getByRole('button', { name: 'Acercar el esquema' }).click()
  await expect(nivel).toHaveText('125 %')

  await page.getByRole('button', { name: /Acometida y LGA/ }).click()
  await expect(page.locator('#unifilar-detail-title')).toBeVisible()
  await expect(nivel).toHaveText('125 %')
})
