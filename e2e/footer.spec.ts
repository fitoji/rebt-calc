import { readFileSync } from 'node:fs'
import path from 'node:path'
import { expect, test } from '@playwright/test'

/**
 * El pie de página se ve en todas las páginas y muestra la versión de la app.
 *
 * La versión la resuelve el build desde el tag de git, así que acá se comprueba
 * que hay una versión semántica y que la base del manifiesto está contenida: la
 * prueba no fija el número exacto, que cambia con cada release.
 */
const { version } = JSON.parse(
  readFileSync(path.join(process.cwd(), 'package.json'), 'utf8'),
) as { version: string }

test('el pie muestra una versión semántica', async ({ page }) => {
  await page.goto('/')

  const footer = page.locator('footer')
  await expect(footer).toBeVisible()
  await expect(footer).toContainText(/v\d+\.\d+\.\d+/)
  await expect(footer).toContainText('MIT')
  await expect(footer).toContainText(`v${version}`)
})

test('la versión también está en las páginas secundarias', async ({ page }) => {
  await page.goto('/requisitos')

  await expect(page.locator('footer')).toContainText(/v\d+\.\d+\.\d+/)
})
