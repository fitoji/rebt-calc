import { readFileSync } from 'node:fs'
import path from 'node:path'
import { expect, test } from '@playwright/test'

/**
 * El pie de página se ve en todas las páginas y muestra la versión de la app.
 *
 * La versión esperada se lee de `package.json`, no se escribe en la prueba: si
 * alguien la sube en el manifiesto, esto sigue diciendo la verdad.
 */
const { version } = JSON.parse(
  readFileSync(path.join(process.cwd(), 'package.json'), 'utf8'),
) as { version: string }

test('el pie muestra la versión declarada en package.json', async ({ page }) => {
  await page.goto('/')

  const footer = page.locator('footer')
  await expect(footer).toBeVisible()
  await expect(footer).toContainText(`v${version}`)
  await expect(footer).toContainText('MIT')
})

test('la versión también está en las páginas secundarias', async ({ page }) => {
  await page.goto('/requisitos')

  await expect(page.locator('footer')).toContainText(`v${version}`)
})
