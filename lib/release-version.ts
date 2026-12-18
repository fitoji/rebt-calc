/**
 * Próxima versión a partir de los commits, sin escribir archivos.
 *
 * Los mensajes de este repositorio siguen Conventional Commits (`feat(...)`,
 * `fix(...)`, `docs(...)`), así que el tipo del commit ya dice qué cambió. El
 * cálculo es puro: recibe el último tag y los mensajes, y devuelve la versión o
 * `null` cuando nada merece un release.
 *
 * Reglas:
 *   - `BREAKING CHANGE:` en el cuerpo, o `!` después del tipo/ámbito → major.
 *     Excepción: en `0.x` sube **minor**, porque un major con la API sin estabilizar
 *     promete más de lo que el proyecto puede sostener.
 *   - `feat` → minor.
 *   - `fix`, `perf`, `revert` → patch.
 *   - `docs`, `test`, `style`, `chore`, `ci`, `build`, `refactor` → no publican.
 *   - Los commits de merge (`Merge pull request #17 …`) no publican.
 */

export type VersionBump = 'major' | 'minor' | 'patch'

/** Tipos que mueven la versión. */
const RELEASE_TYPES = { feat: 'minor', fix: 'patch', perf: 'patch', revert: 'patch' } as const

/** Tipos que no publican pero se aceptan sin ruido. */
const QUIET_TYPES = ['docs', 'test', 'style', 'chore', 'ci', 'build', 'refactor'] as const

/** `type(scope)!: subject` → `{ type, breaking }`. */
const HEADER = /^([a-z]+)(?:\([^)]*\))?(!)?:\s/

interface ParsedCommit {
  type: string
  breaking: boolean
}

/** Separa el encabezado del cuerpo: el primero decide, el cuerpo puede declarar breaking. */
function parseCommit(raw: string): ParsedCommit | null {
  const [first = '', ...rest] = String(raw ?? '').split('\n')
  const body = rest.join('\n')

  if (/^Merge (pull request|branch)\b/.test(first)) return null
  const header = first.match(HEADER)
  if (header == null) return null

  const [, type, bang] = header
  const breaking = bang === '!' || /^BREAKING[ -]CHANGE:/m.test(body)

  return { type, breaking }
}

/** Mayor de dos saltos de versión. */
function strongest(a: VersionBump | null, b: VersionBump | null): VersionBump | null {
  if (a === 'major' || b === 'major') return 'major'
  if (a === 'minor' || b === 'minor') return 'minor'
  if (a === 'patch' || b === 'patch') return 'patch'
  return null
}

export interface NextVersionInput {
  /** Última versión sin la `v` (por ejemplo `0.1.0`). */
  lastVersion?: string
  /** Mensajes completos de los commits. */
  commits?: string[]
}

export interface NextVersionResult {
  version: string
  bump: VersionBump
}

/** Devuelve la próxima versión, o `null` cuando no toca release. */
export function nextVersion({ lastVersion = '0.0.0', commits = [] }: NextVersionInput = {}): NextVersionResult | null {
  const [major, minor, patch] = String(lastVersion).replace(/^v/, '').split('.').map(part => Number.parseInt(part, 10) || 0)

  let bump: VersionBump | null = null
  for (const raw of Array.isArray(commits) ? commits : []) {
    const parsed = parseCommit(raw)
    if (parsed == null || !(parsed.type in RELEASE_TYPES || parsed.breaking)) continue
    if (parsed.breaking) bump = strongest(bump, major === 0 ? 'minor' : 'major')
    else bump = strongest(bump, RELEASE_TYPES[parsed.type as keyof typeof RELEASE_TYPES])
  }

  if (bump == null) return null
  if (bump === 'major') return { version: `${major + 1}.0.0`, bump }
  if (bump === 'minor') return { version: `${major}.${minor + 1}.0`, bump }
  return { version: `${major}.${minor}.${patch + 1}`, bump }
}

export { QUIET_TYPES, RELEASE_TYPES }
