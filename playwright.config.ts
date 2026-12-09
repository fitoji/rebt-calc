import { defineConfig } from '@playwright/test'

/**
 * Pruebas de extremo a extremo.
 *
 * En local usa el **Chrome del sistema** (`channel: 'chrome'`), así que no hay
 * que descargar nada. En CI no hay Chrome, así que se usa el Chromium que instala
 * `playwright install chromium`.
 *
 * El origen es `localhost`, no `127.0.0.1`: Next bloquea los recursos de
 * desarrollo de otro origen y, sin eso, la página nunca hidrata.
 */
export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: 'http://localhost:3100',
    channel: process.env.CI ? undefined : 'chrome',
    trace: 'on-first-retry',
  },
  webServer: {
    // En CI la compilación ya la hizo el paso anterior del workflow.
    command: process.env.CI ? 'pnpm start --port 3100' : 'pnpm dev --port 3100',
    url: 'http://localhost:3100',
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
})
