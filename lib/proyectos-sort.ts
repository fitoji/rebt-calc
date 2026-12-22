import type { ProjectSummary } from './projects-db.ts'

/** Orden de la lista de proyectos guardado en este navegador. */
export const PROJECT_SORT_STORAGE_KEY = 'electrocalc-proyectos-sort'

export type ProjectSort = 'recent' | 'oldest' | 'alpha'

const SORTS: readonly ProjectSort[] = ['recent', 'oldest', 'alpha']

/** Valida un orden guardado; cualquier valor desconocido cae en 'recent'. */
export function normalizeProjectSort(raw: unknown): ProjectSort {
  return typeof raw === 'string' && (SORTS as readonly string[]).includes(raw)
    ? (raw as ProjectSort)
    : 'recent'
}

/**
 * Clave del orden visible de la lista: depende solo del criterio, de los ids y
 * de los nombres. El autoguardado que toca `updatedAt` al abrir un proyecto no
 * la cambia, así la tarjeta recién abierta no salta al principio.
 */
export function projectOrderKey(projects: ProjectSummary[], sort: ProjectSort): string {
  const entries = projects.map(project => `${project.id}\u0000${project.name}`).sort()
  return `${sort}\u0002${entries.join('\u0001')}`
}

/**
 * Ordena una copia de la lista de proyectos según D1–D3: por última
 * modificación (reciente/antiguo) o por nombre alfabético en español, con
 * empate por position, createdAt e id. No muta la lista recibida.
 */
export function sortProjects(projects: ProjectSummary[], sort: ProjectSort): ProjectSummary[] {
  const tieBreak = (left: ProjectSummary, right: ProjectSummary): number =>
    left.position - right.position ||
    left.createdAt - right.createdAt ||
    left.id.localeCompare(right.id)

  return [...projects].sort((left, right) => {
    if (sort === 'alpha') {
      const byName = left.name.localeCompare(right.name, 'es', {
        numeric: true,
        sensitivity: 'base',
      })
      if (byName !== 0) return byName
    } else if (sort === 'oldest') {
      if (left.updatedAt !== right.updatedAt) return left.updatedAt - right.updatedAt
    } else if (left.updatedAt !== right.updatedAt) {
      return right.updatedAt - left.updatedAt
    }
    return tieBreak(left, right)
  })
}
