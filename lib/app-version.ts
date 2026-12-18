/**
 * Qué versión mostrar.
 *
 * La fuente de un release es el **tag** de git, no `package.json`: un tag marca
 * un commit exacto y no puede quedar desincronizado con el código que se
 * desplegó. `package.json` sólo aporta la base cuando todavía no hay tags o
 * cuando el clon no los trae.
 *
 * Formas que devuelve:
 *   - `v0.2.0` — hay tag y el build es ese commit.
 *   - `v0.2.0-3-gabc1234` — tres commits después del tag.
 *   - `v0.1.0+abc1234` — sin tags todavía: la base del manifiesto más el commit.
 */

/** Un `git describe` que ya empieza con una versión. */
const DESCRIBED = /^v?\d+\.\d+\.\d+/

export interface AppVersionInput {
  /** Salida de `git describe --tags --always --dirty` (sha si no hay tags, o vacía). */
  describe?: string
  /** Versión del manifiesto, base cuando no hay tags. */
  packageVersion?: string
  /** Commit del build, sufijo cuando no hay tags ni `describe`. */
  commitSha?: string
}

/** Devuelve la versión para mostrar, siempre con `v` inicial. */
export function resolveAppVersion({ describe = '', packageVersion = '0.0.0', commitSha = '' }: AppVersionInput = {}): string {
  const described = String(describe ?? '').trim()
  if (DESCRIBED.test(described)) return described.startsWith('v') ? described : `v${described}`

  const base = `v${String(packageVersion ?? '0.0.0').replace(/^v/, '').trim() || '0.0.0'}`
  // Sin tags, `describe` devuelve el sha abreviado: sirve como sufijo del build.
  const sha = String(described || commitSha || '').trim().slice(0, 7)
  return sha === '' ? base : `${base}+${sha}`
}
