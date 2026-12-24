import { expect, test, type Page } from '@playwright/test'
import { dismissExamplesChoice } from './helpers.ts'

/**
 * La chispa eléctrica al clic solo se enciende en modo Didáctico: una capa de
 * canvas decorativa pinta en el punto del clic y se apaga sola. En Cálculo no
 * debe quedar ni un píxel pintado.
 */
async function paintedPixels(page: Page): Promise<number> {
  return page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>('canvas.electric-click-layer')
    if (!canvas) return -1
    const ctx = canvas.getContext('2d')
    if (!ctx) return -1
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data
    let painted = 0
    for (let i = 3; i < data.length; i += 4) if (data[i] > 8) painted++
    return painted
  })
}

test('la chispa al clic solo se enciende en Didáctico y se apaga sola', async ({ page }) => {
  await page.goto('/')
  await dismissExamplesChoice(page)
  await expect(page.locator('html')).toHaveAttribute('data-explanation-mode', 'calculation')
  await expect(page.locator('canvas.electric-click-layer')).toHaveAttribute('aria-hidden', 'true')

  const target = page.getByRole('heading', { name: /De la previsión de cargas/ })
  await target.click()
  await page.waitForTimeout(200)
  expect(await paintedPixels(page)).toBe(0)

  await page.locator('#explanation-mode').click()
  await expect(page.locator('html')).toHaveAttribute('data-explanation-mode', 'didactic')
  expect(await paintedPixels(page)).toBe(0) // el propio conmutador no lanza chispa

  await target.click()
  await expect.poll(() => paintedPixels(page), { timeout: 1000 }).toBeGreaterThan(0)
  await expect.poll(() => paintedPixels(page), { timeout: 4000 }).toBe(0)

  await page.locator('#explanation-mode').click()
  await expect(page.locator('html')).toHaveAttribute('data-explanation-mode', 'calculation')
  await target.click()
  await page.waitForTimeout(200)
  expect(await paintedPixels(page)).toBe(0)
})

test('con prefers-reduced-motion queda un anillo estático que también se apaga', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await dismissExamplesChoice(page)
  await page.locator('#explanation-mode').click()
  await expect(page.locator('html')).toHaveAttribute('data-explanation-mode', 'didactic')

  const target = page.getByRole('heading', { name: /De la previsión de cargas/ })
  await target.click()
  await expect.poll(() => paintedPixels(page), { timeout: 1000 }).toBeGreaterThan(0)

  const freeze = await page.locator('canvas.electric-click-layer').evaluate(el => (el as HTMLCanvasElement).toDataURL())
  await page.waitForTimeout(350)
  const later = await page.locator('canvas.electric-click-layer').evaluate(el => (el as HTMLCanvasElement).toDataURL())
  expect(later).toBe(freeze)
  await expect.poll(() => paintedPixels(page), { timeout: 2500 }).toBe(0)
})
