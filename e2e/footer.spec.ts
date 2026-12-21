import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { expect, test } from '@playwright/test'
import { chooseExampleProjects } from './helpers.ts'
import { resolveAppVersion } from '../lib/app-version.ts'

/**
 * El pie de página se ve en todas las páginas y muestra la versión de la app.
 *
 * La versión la resuelve el build con `lib/app-version.ts`: manda el tag de git
 * que describe el commit (`v0.13.0`, `v0.13.0-2-gabc1234`) y `package.json` solo
 * aporta la base cuando el clon no trae tags. La prueba reproduce esa misma
 * resolución y compara sin fijar el número, que cambia con cada release.
 */
const { version } = JSON.parse(
  readFileSync(path.join(process.cwd(), 'package.json'), 'utf8'),
) as { version: string }

function gitDescribe(): string {
  try {
    return execFileSync('git', ['describe', '--tags', '--always', '--dirty'], { encoding: 'utf8' }).trim()
  } catch {
    return ''
  }
}

/** El build pudo correr antes de que el árbol quedara sucio: `-dirty` no cambia la versión base. */
const normalize = (displayed: string) => displayed.replace(/-dirty$/, '')

test('el pie muestra una versión semántica', async ({ page }) => {
  await page.goto('/')
  await chooseExampleProjects(page)

  const footer = page.locator('footer')
  const expected = normalize(resolveAppVersion({ describe: gitDescribe(), packageVersion: version }))

  await expect(footer).toBeVisible()
  await expect(footer).toContainText(/v\d+\.\d+\.\d+/)
  await expect(footer).toContainText('MIT')
  await expect(footer).toContainText(expected)
})

test('la versión también está en las páginas secundarias', async ({ page }) => {
  await page.goto('/requisitos')

  await expect(page.locator('footer')).toContainText(/v\d+\.\d+\.\d+/)
})
