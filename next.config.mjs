import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { resolveAppVersion } from './lib/app-version.mjs'

/** La salida de `git describe`, o vacía si no hay git (build empaquetado). */
function describe() {
  try {
    return execFileSync('git', ['describe', '--tags', '--always', '--dirty'], { encoding: 'utf8' }).trim()
  } catch {
    return ''
  }
}

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'))

/**
 * Versión que muestra la app.
 *
 * Sale del tag de git —el release real— y cae a `package.json` más el commit
 * cuando todavía no hay tags o cuando el clon de Vercel no los trae.
 */
const appVersion = resolveAppVersion({
  describe: describe(),
  packageVersion: version,
  commitSha: process.env.VERCEL_GIT_COMMIT_SHA ?? '',
})

/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    unoptimized: true,
  },
  env: {
    NEXT_PUBLIC_APP_VERSION: appVersion,
  },
}

export default nextConfig
