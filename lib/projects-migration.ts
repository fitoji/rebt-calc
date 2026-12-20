import {
  loadCalculatorInputs,
  loadDocumentationSnapshot,
  readProjectExport,
} from './calculator-storage.ts'
import type { ProjectInfo, StorageLike } from './calculator-storage.ts'
import type { ProjectsDatabase } from './projects-db.ts'

export const LEGACY_MIGRATION_META_KEY = 'migrated_from_v1'
export const LEGACY_MIGRATION_PROJECT_NAME = 'Proyecto 1'
export const LEGACY_PROJECT_INFO_STORAGE_KEY = 'electrocalc-project-info'

export type LegacyMigrationStatus =
  | 'migrated'
  | 'already-migrated'
  | 'existing-projects'
  | 'no-valid-inputs'

export interface LegacyMigrationResult {
  migrated: boolean
  status: LegacyMigrationStatus
  projectId: string | null
}

/**
 * Lee el membrete legado de forma tolerante: la clave ausente o un JSON roto
 * se tratan como «sin membrete» y nunca impiden migrar las entradas.
 */
function readLegacyProjectInfo(storage: StorageLike): unknown {
  try {
    const raw = storage.getItem(LEGACY_PROJECT_INFO_STORAGE_KEY)
    if (raw == null || raw === '') return undefined
    return JSON.parse(raw)
  } catch {
    return undefined
  }
}

function isProjectInfoObject(value: unknown): boolean {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * Migración one-shot del proyecto único guardado en localStorage a la fila
 * «Proyecto 1» de la base SQLite.
 *
 * - Si la bandera ya está puesta, no hace nada.
 * - Si la base ya tiene proyectos, no migra y solo marca la bandera.
 * - Si las entradas faltan o son inválidas, no crea nada y marca la bandera
 *   para no reintentar en cada arranque.
 * - Nunca borra ni modifica las tres claves de localStorage.
 */
export function migrateLegacyProject(
  database: ProjectsDatabase,
  storage: StorageLike,
): LegacyMigrationResult {
  if (database.getMeta(LEGACY_MIGRATION_META_KEY) !== null) {
    return { migrated: false, status: 'already-migrated', projectId: null }
  }

  if (database.listProjects().length > 0) {
    database.setMeta(LEGACY_MIGRATION_META_KEY, '1')
    return { migrated: false, status: 'existing-projects', projectId: null }
  }

  const inputs = loadCalculatorInputs(storage)
  if (inputs == null) {
    database.setMeta(LEGACY_MIGRATION_META_KEY, '1')
    return { migrated: false, status: 'no-valid-inputs', projectId: null }
  }

  const projectInfoInput = readLegacyProjectInfo(storage)
  const exported = readProjectExport(JSON.stringify({
    inputs,
    projectInfo: projectInfoInput,
  }))
  if (!exported.ok) {
    database.setMeta(LEGACY_MIGRATION_META_KEY, '1')
    return { migrated: false, status: 'no-valid-inputs', projectId: null }
  }

  const projectInfo: ProjectInfo | null = isProjectInfoObject(projectInfoInput)
    ? exported.project.projectInfo
    : null

  const project = database.createProject({
    name: LEGACY_MIGRATION_PROJECT_NAME,
    payload: exported.project.inputs,
    projectInfo,
    documentationSnapshot: loadDocumentationSnapshot(storage),
  })
  database.setMeta(LEGACY_MIGRATION_META_KEY, '1')

  return { migrated: true, status: 'migrated', projectId: project.id }
}
