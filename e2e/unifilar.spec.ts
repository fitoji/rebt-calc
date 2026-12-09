import { readFileSync } from 'node:fs'
import path from 'node:path'
import { expect, test, type Page } from '@playwright/test'

/**
 * Esquema unifilar: lo que las pruebas de `node --test` no pueden demostrar.
 *
 * El resto de la suite verifica el código con expresiones regulares. Acá se
 * comprueba el comportamiento real: que el foco llegue a los elementos del
 * dibujo, que Enter y Espacio seleccionen, que Escape suelte, que el zoom anuncie
 * su nivel y que un incumplimiento se marque sobre el nodo culpable.
 *
 * Los fixtures son proyectos guardados **por la propia aplicación**: se generaron
 * abriendo el ejemplo, pulsando «Generar desde previsión» y eligiendo el tipo del
 * diferencial D1 en Cuadros. El segundo es el mismo proyecto con una derivación
 * de 1 500 m, que no cumple el 1 % de caída con ninguna sección normalizada.
 * Sembrarlos con `addInitScript` evita repetir ese recorrido en cada prueba y, de
 * paso, comprueba que un proyecto guardado se sigue cargando.
 *
 * El paquete es CommonJS, así que `import.meta` no está disponible: las rutas se
 * resuelven desde el directorio del proyecto, que es donde corre Playwright.
 */
const fixture = readFileSync(path.join(process.cwd(), 'e2e/fixtures/proyecto-con-cuadros.json'), 'utf8')
const fixtureConAviso = readFileSync(path.join(process.cwd(), 'e2e/fixtures/proyecto-con-aviso.json'), 'utf8')

/** Carga un proyecto guardado y abre la pestaña del esquema. */
async function seed(page: Page, entries: string) {
  await page.addInitScript((stored: string) => {
    for (const [name, value] of Object.entries(JSON.parse(stored) as Record<string, string>)) {
      window.localStorage.setItem(name, value)
    }
  }, entries)
  await page.goto('/')
  await page.getByRole('tab', { name: 'Esquema' }).click()
}

test('la lámina describe la escena y sus elementos son alcanzables', async ({ page }) => {
  await seed(page, fixture)

  const region = page.getByRole('region', { name: /Esquema unifilar/ })
  await expect(region).toBeVisible()
  await expect(region).toHaveAttribute('aria-label', /elementos se pueden seleccionar/)

  const seleccionables = await page.locator('svg [role="button"]').count()
  expect(seleccionables).toBeGreaterThan(3)

  await expect(page.getByRole('button', { name: /Acometida y LGA/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /^DI-1 ·/ }).first()).toBeVisible()
})

test('Enter selecciona, el detalle aparece y Escape lo suelta', async ({ page }) => {
  await seed(page, fixture)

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
  await seed(page, fixture)

  const proteccion = page.getByRole('button', { name: /^DI-1 · .*protección/ })
  await proteccion.focus()
  await page.keyboard.press(' ')

  await expect(proteccion).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('#unifilar-detail-title')).toHaveText(/DI-1 ·/)
  for (const campo of ['Potencia', 'Sección', 'In de la derivación', 'Cable', 'Caída']) {
    await expect(page.getByRole('term').filter({ hasText: campo })).toBeVisible()
  }
  await expect(page.getByRole('definition').filter({ hasText: /mm²/ }).first()).toBeVisible()
})

test('volver a activar el mismo elemento lo deselecciona', async ({ page }) => {
  await seed(page, fixture)

  const origin = page.getByRole('button', { name: /Acometida y LGA/ })
  await origin.click()
  await expect(page.locator('#unifilar-detail-title')).toBeVisible()
  await origin.click()
  await expect(page.locator('#unifilar-detail-title')).toHaveCount(0)
})

test('el zoom avanza por escalones, se anuncia y vuelve al 100 %', async ({ page }) => {
  await seed(page, fixture)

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
  await seed(page, fixture)

  const nivel = page.locator('output')
  await page.getByRole('button', { name: 'Acercar el esquema' }).click()
  await expect(nivel).toHaveText('125 %')

  await page.getByRole('button', { name: /Acometida y LGA/ }).click()
  await expect(page.locator('#unifilar-detail-title')).toBeVisible()
  await expect(nivel).toHaveText('125 %')
})

test('un incumplimiento se marca sobre el nodo culpable', async ({ page }) => {
  await seed(page, fixtureConAviso)

  // Dos marcas: la protección y el receptor de la única derivación que falla.
  await expect(page.locator('svg circle[fill="var(--danger)"]')).toHaveCount(2)

  const culpable = page.getByRole('button', { name: /^DI-1 · .*protección .*1 aviso/ })
  await expect(culpable).toBeVisible()
  await expect(page.getByRole('button', { name: /^DI-2 · .*aviso/ })).toHaveCount(0)

  await culpable.click()
  await expect(page.locator('#unifilar-detail-title')).toHaveText(/DI-1/)
  await expect(page.getByText(/caída de tensión/).first()).toBeVisible()
  await expect(page.locator('#unifilar-detail-title').locator('..').getByText('Revisar')).toBeVisible()
})
