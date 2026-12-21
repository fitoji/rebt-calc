import { expect, type Page } from '@playwright/test'

/** Título accesible del diálogo de primer arranque. */
export const FIRST_RUN_DIALOG = '¿Cargar proyectos de ejemplo?'

/** En un navegador limpio elige «Empezar vacío» y espera a que el diálogo cierre. */
export async function dismissExamplesChoice(page: Page) {
  const dialog = page.getByRole('dialog', { name: FIRST_RUN_DIALOG })
  await expect(dialog).toBeVisible()
  await page.getByRole('button', { name: 'Empezar vacío' }).click()
  await expect(dialog).toHaveCount(0)
}

/** En un navegador limpio elige «Cargar 4 proyectos de ejemplo» y espera a que el diálogo cierre. */
export async function chooseExampleProjects(page: Page) {
  const dialog = page.getByRole('dialog', { name: FIRST_RUN_DIALOG })
  await expect(dialog).toBeVisible()
  await page.getByRole('button', { name: 'Cargar 4 proyectos de ejemplo' }).click()
  await expect(dialog).toHaveCount(0)
}

export async function waitForAutosave(page: Page) {
  await expect(page.getByText('Guardando…').first()).toBeVisible()
  await expect(page.getByText('Guardado en este dispositivo').first()).toBeVisible({ timeout: 10_000 })
}

/**
 * Abre un navegador limpio, empieza vacío y carga el edificio de ejemplo simple
 * con «Cargar ejemplo» (el estado de partida de las pruebas de interfaz).
 */
export async function startWithExampleBuilding(page: Page) {
  await page.goto('/')
  await dismissExamplesChoice(page)
  await page.getByRole('tab', { name: 'Proyectos' }).click()
  await page.getByRole('button', { name: 'Cargar ejemplo', exact: true }).click()
  await expect(page.getByRole('tab', { name: /^LGA/ })).toBeVisible()
  await waitForAutosave(page)
  if (await page.getByRole('tablist').isVisible()) {
    await page.getByRole('tab', { name: 'Previsión de cargas' }).click()
  }
  await page.evaluate(() => window.scrollTo(0, 0))
}
