import initSqlJs from 'sql.js'
import type { Database } from 'sql.js'
import {
  CALCULATOR_INPUTS_STORAGE_KEY,
  CALCULATOR_SNAPSHOT_VERSION,
  DOCUMENTATION_SNAPSHOT_STORAGE_KEY,
  loadDocumentationSnapshot,
  readProjectExport,
  saveDocumentationSnapshot,
  validatePersistedCalculatorInputs,
} from './calculator-storage.ts'
import type {
  CalculatorInputs,
  DocumentationSnapshot,
  ProjectInfo,
  StorageLike,
} from './calculator-storage.ts'
import { croquisInputsFromProject } from './croquis-inputs.ts'
import type { CroquisInputs } from './croquis.ts'

export const PROJECTS_DB_VERSION = 1

export const PROJECTS_SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS projects (
  id                     TEXT PRIMARY KEY,
  name                   TEXT NOT NULL,
  created_at             INTEGER NOT NULL,
  updated_at             INTEGER NOT NULL,
  schema_version         INTEGER NOT NULL,
  payload                TEXT NOT NULL,
  project_info           TEXT,
  documentation_snapshot TEXT,
  position               INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS app_meta (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
`

const SQLITE_HEADER_BYTES = [
  0x53, 0x51, 0x4c, 0x69, 0x74, 0x65, 0x20, 0x66,
  0x6f, 0x72, 0x6d, 0x61, 0x74, 0x20, 0x33, 0x00,
]

const REQUIRED_TABLES = ['projects', 'app_meta'] as const

const PROJECT_COLUMNS: ReadonlyArray<readonly [string, string]> = [
  ['name', "TEXT NOT NULL DEFAULT ''"],
  ['created_at', 'INTEGER NOT NULL DEFAULT 0'],
  ['updated_at', 'INTEGER NOT NULL DEFAULT 0'],
  ['schema_version', `INTEGER NOT NULL DEFAULT ${CALCULATOR_SNAPSHOT_VERSION}`],
  ['payload', "TEXT NOT NULL DEFAULT '{}'"],
  ['project_info', 'TEXT'],
  ['documentation_snapshot', 'TEXT'],
  ['position', 'INTEGER NOT NULL DEFAULT 0'],
]

type SqlParam = string | number | Uint8Array | null
type Row = Record<string, unknown>

export interface ProjectSummary {
  id: string
  name: string
  createdAt: number
  updatedAt: number
  schemaVersion: number
  position: number
  active: boolean
  /** Titular del proyecto (`project_info.titularName`), vacío si no se declaró. */
  titular: string
  /** Emplazamiento legible: dirección de obra, código postal y localidad. */
  emplazamiento: string
  /** Número de derivaciones guardadas en el payload. */
  derivations: number
  /**
   * Entradas del croquis del proyecto (`CroquisInputs`) para el sello de la
   * tarjeta: viviendas, plantas, locales, garajes, aparcamiento e IRVE. La
   * potencia total no la usa el sello y queda en 0.
   */
  croquis: CroquisInputs
}

export interface ProjectRecord {
  id: string
  name: string
  createdAt: number
  updatedAt: number
  schemaVersion: number
  position: number
  payload: CalculatorInputs
  projectInfo: ProjectInfo | null
  documentationSnapshot: DocumentationSnapshot | null
}

export interface ProjectContent {
  payload: CalculatorInputs
  projectInfo?: ProjectInfo | null
  documentationSnapshot?: DocumentationSnapshot | null
}

export interface SaveProjectContent {
  payload: CalculatorInputs
  projectInfo: ProjectInfo | null
  documentationSnapshot: DocumentationSnapshot | null
}

export interface CreateProjectInput extends ProjectContent {
  name: string
}

export interface ProjectsDatabase {
  getMeta(key: string): string | null
  setMeta(key: string, value: string): void
  listProjects(): ProjectSummary[]
  getProject(id: string): ProjectRecord | null
  getActiveProjectId(): string | null
  createProject(input: CreateProjectInput): ProjectRecord
  saveProject(id: string, content: SaveProjectContent): ProjectRecord | null
  renameProject(id: string, name: string): ProjectRecord | null
  duplicateProject(id: string, newName?: string): ProjectRecord | null
  deleteProject(id: string): boolean
  setActiveProject(id: string): boolean
  exportBytes(): Uint8Array
  close(): void
}

export type DatabaseValidation = { ok: true } | { ok: false, error: string }

const SHORT_MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'] as const

/**
 * Fecha de la última modificación para el panel y las tarjetas: «hoy 12:40»,
 * «ayer 19:05» o «12 dic». `now` se inyecta para que las pruebas sean deterministas.
 */
export function formatProjectUpdatedAt(updatedAt: number, now: number = Date.now()): string {
  const date = new Date(updatedAt)
  const current = new Date(now)
  const dayStart = (value: Date) => new Date(value.getFullYear(), value.getMonth(), value.getDate()).getTime()
  const dayDiff = Math.round((dayStart(current) - dayStart(date)) / 86_400_000)
  const hours = String(date.getHours()).padStart(2, '0')
  const minutes = String(date.getMinutes()).padStart(2, '0')
  if (dayDiff === 0) return `hoy ${hours}:${minutes}`
  if (dayDiff === 1) return `ayer ${hours}:${minutes}`
  return `${date.getDate()} ${SHORT_MONTHS[date.getMonth()]}`
}

/** Siguiente nombre por defecto libre («Proyecto N»), sin repetir los existentes. */
export function nextProjectName(existingNames: readonly string[]): string {
  const used = new Set(existingNames)
  for (let index = 1; index < 100_000; index += 1) {
    const candidate = `Proyecto ${index}`
    if (!used.has(candidate)) return candidate
  }
  return `Proyecto ${existingNames.length + 1}`
}

/** Nombre de archivo seguro para la copia descargada de la base local. */
export function slugifyProjectName(name: string): string {
  const slug = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return slug === '' ? 'proyecto' : slug
}

function readRecord(value: unknown): Record<string, unknown> | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null
  return value as Record<string, unknown>
}

function parseJsonRecord(text: unknown): Record<string, unknown> | null {
  if (typeof text !== 'string') return null
  try {
    return readRecord(JSON.parse(text))
  } catch {
    return null
  }
}

function summarizeRow(payloadText: unknown, projectInfoText: unknown): Pick<ProjectSummary, 'titular' | 'emplazamiento' | 'derivations' | 'croquis'> {
  const info = parseJsonRecord(projectInfoText)
  const titular = typeof info?.titularName === 'string' ? info.titularName.trim() : ''
  const workAddress = typeof info?.workAddress === 'string' ? info.workAddress.trim() : ''
  const postalCode = typeof info?.addressPostalCode === 'string' ? info.addressPostalCode.trim() : ''
  const city = typeof info?.addressCity === 'string' ? info.addressCity.trim() : ''
  const locality = [postalCode, city].filter(Boolean).join(' ')
  const emplazamiento = [workAddress, locality].filter(Boolean).join(', ')

  const payload = parseJsonRecord(payloadText)
  const derivations = Array.isArray(payload?.derivations) ? payload.derivations.length : 0
  return { titular, emplazamiento, derivations, croquis: summarizeCroquis(payload, info) }
}

function safePositiveNumber(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0
}

function sanitizeHousing(value: unknown): Array<{ homes: number }> {
  if (!Array.isArray(value)) return []
  const rows: Array<{ homes: number }> = []
  for (const entry of value) {
    const row = readRecord(entry)
    if (row == null || typeof row.homes !== 'number' || !Number.isFinite(row.homes)) continue
    rows.push({ homes: safePositiveNumber(row.homes) })
  }
  return rows
}

function sanitizeLocals(value: unknown): Array<{ area: number }> {
  if (!Array.isArray(value)) return []
  const rows: Array<{ area: number }> = []
  for (const entry of value) {
    const row = readRecord(entry)
    if (row == null || typeof row.area !== 'number' || !Number.isFinite(row.area)) continue
    rows.push({ area: safePositiveNumber(row.area) })
  }
  return rows
}

function sanitizeGarages(value: unknown): Array<{ ventilation: 'Forzada' | 'Natural'; plazas: number; area: number }> {
  if (!Array.isArray(value)) return []
  const rows: Array<{ ventilation: 'Forzada' | 'Natural'; plazas: number; area: number }> = []
  for (const entry of value) {
    const row = readRecord(entry)
    if (row == null) continue
    const ventilation = row.ventilation === 'Forzada'
      ? 'Forzada'
      : row.ventilation === 'Natural'
        ? 'Natural'
        : null
    if (ventilation == null) continue
    if (typeof row.plazas !== 'number' || !Number.isFinite(row.plazas)) continue
    if (typeof row.area !== 'number' || !Number.isFinite(row.area)) continue
    rows.push({
      ventilation,
      plazas: safePositiveNumber(row.plazas),
      area: safePositiveNumber(row.area),
    })
  }
  return rows
}

function emptyCroquis(): CroquisInputs {
  return {
    homes: 0,
    floors: 1,
    locals: { count: 0, area: 0 },
    parking: 0,
    garages: [],
    irveOption: 1,
    powerW: 0,
  }
}

function summarizeCroquis(payload: Record<string, unknown> | null, info: Record<string, unknown> | null): CroquisInputs {
  const meterCenter = readRecord(payload?.meterCenter)
  const buildingFloors = typeof meterCenter?.buildingFloors === 'number' ? meterCenter.buildingFloors : undefined
  const floors = typeof info?.floors === 'string' ? info.floors : undefined
  const irveOption = typeof payload?.irveOption === 'number' && Number.isFinite(payload.irveOption)
    ? payload.irveOption
    : 1

  try {
    return croquisInputsFromProject(
      {
        housing: sanitizeHousing(payload?.housing),
        locals: sanitizeLocals(payload?.locals),
        garages: sanitizeGarages(payload?.garages),
        parking: Math.floor(safePositiveNumber(payload?.parking)),
        irveOption,
        meterCenter: buildingFloors === undefined ? undefined : { buildingFloors },
      },
      { total: 0 },
      { floors },
    )
  } catch {
    // Un payload corrupto nunca debe tumbar la lista de proyectos.
    return emptyCroquis()
  }
}

function memoryStorage(entries: Record<string, string> = {}): StorageLike {
  const values = new Map(Object.entries(entries))
  return {
    getItem(key) {
      return values.get(key) ?? null
    },
    setItem(key, value) {
      values.set(key, String(value))
    },
    removeItem(key) {
      values.delete(key)
    },
  }
}

function allRows(db: Database, sql: string, params?: SqlParam[]): Row[] {
  const statement = db.prepare(sql)
  try {
    if (params != null) statement.bind(params)
    const rows: Row[] = []
    while (statement.step()) rows.push(statement.getAsObject() as Row)
    return rows
  } finally {
    statement.free()
  }
}

function getRow(db: Database, sql: string, params?: SqlParam[]): Row | null {
  return allRows(db, sql, params)[0] ?? null
}

function runTransaction<T>(db: Database, action: () => T): T {
  db.run('BEGIN IMMEDIATE')
  try {
    const result = action()
    db.run('COMMIT')
    return result
  } catch (error) {
    try {
      db.run('ROLLBACK')
    } catch {
      // La transacción ya está cerrada; se propaga el error original.
    }
    throw error
  }
}

function readMeta(db: Database, key: string): string | null {
  const row = getRow(db, 'SELECT value FROM app_meta WHERE key = ?', [key])
  return row == null ? null : String(row.value)
}

function writeMeta(db: Database, key: string, value: string): void {
  db.run('INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)', [key, value])
}

function removeMeta(db: Database, key: string): void {
  db.run('DELETE FROM app_meta WHERE key = ?', [key])
}

function projectExists(db: Database, id: string): boolean {
  return getRow(db, 'SELECT 1 AS found FROM projects WHERE id = ?', [id]) !== null
}

function nextPosition(db: Database): number {
  const row = getRow(db, 'SELECT COALESCE(MAX(position), -1) + 1 AS next FROM projects')
  return Number(row?.next ?? 0)
}

function createProjectId(): string {
  const bytes = new Uint8Array(8)
  const source = globalThis.crypto
  if (source != null && typeof source.getRandomValues === 'function') source.getRandomValues(bytes)
  else for (let index = 0; index < bytes.length; index += 1) bytes[index] = Math.floor(Math.random() * 256)

  let id = 'p'
  for (const byte of bytes) id += byte.toString(16).padStart(2, '0')
  return id
}

function takeProjectId(db: Database): string {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const id = createProjectId()
    if (!projectExists(db, id)) return id
  }
  throw new Error('No se pudo generar un identificador único para el proyecto.')
}

function normalizeProjectName(name: string): string {
  const trimmed = name.trim()
  if (trimmed === '') throw new Error('El nombre del proyecto no puede estar vacío.')
  return trimmed
}

function serializeDocumentationSnapshot(snapshot: DocumentationSnapshot | null | undefined): string | null {
  if (snapshot == null) return null
  const storage = memoryStorage()
  const result = saveDocumentationSnapshot(storage, snapshot)
  if (!result.ok) throw new Error(result.message)
  return storage.getItem(DOCUMENTATION_SNAPSHOT_STORAGE_KEY)
}

function parseDocumentationSnapshot(text: string | null): DocumentationSnapshot | null {
  if (text == null) return null
  return loadDocumentationSnapshot(memoryStorage({ [DOCUMENTATION_SNAPSHOT_STORAGE_KEY]: text }))
}

function serializeProjectContent(content: ProjectContent): {
  payload: string
  projectInfo: string | null
  documentationSnapshot: string | null
} {
  const exported = readProjectExport(JSON.stringify({
    inputs: content.payload,
    projectInfo: content.projectInfo ?? undefined,
  }))
  if (!exported.ok) throw new Error(exported.error)

  return {
    payload: JSON.stringify({ version: CALCULATOR_SNAPSHOT_VERSION, ...exported.project.inputs }),
    projectInfo: content.projectInfo == null ? null : JSON.stringify(exported.project.projectInfo),
    documentationSnapshot: serializeDocumentationSnapshot(content.documentationSnapshot),
  }
}

function parseProjectRow(row: Row): ProjectRecord {
  const payloadText = String(row.payload)
  const storage = memoryStorage({ [CALCULATOR_INPUTS_STORAGE_KEY]: payloadText })
  const issue = validatePersistedCalculatorInputs(storage)
  if (issue != null) throw new Error(`Campo ${issue.field}: ${issue.reason}.`)

  const parsedPayload: unknown = JSON.parse(payloadText)
  const projectInfoText = row.project_info == null ? null : String(row.project_info)
  let projectInfoValue: unknown
  let projectInfoReadable = false
  if (projectInfoText != null) {
    try {
      projectInfoValue = JSON.parse(projectInfoText)
      projectInfoReadable = true
    } catch {
      projectInfoReadable = false
    }
  }

  const exported = readProjectExport(JSON.stringify({
    inputs: parsedPayload,
    projectInfo: projectInfoReadable ? projectInfoValue : undefined,
  }))
  if (!exported.ok) throw new Error(exported.error)

  return {
    id: String(row.id),
    name: String(row.name),
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
    schemaVersion: Number(row.schema_version),
    position: Number(row.position),
    payload: exported.project.inputs,
    projectInfo: projectInfoReadable ? exported.project.projectInfo : null,
    documentationSnapshot: parseDocumentationSnapshot(row.documentation_snapshot == null ? null : String(row.documentation_snapshot)),
  }
}

function ensureSchema(db: Database): void {
  db.run(PROJECTS_SCHEMA_SQL)

  const columns = new Set(allRows(db, 'PRAGMA table_info(projects)').map(row => String(row.name)))
  for (const [name, definition] of PROJECT_COLUMNS) {
    if (!columns.has(name)) db.run(`ALTER TABLE projects ADD COLUMN ${name} ${definition}`)
  }

  if (readMeta(db, 'db_version') === null) writeMeta(db, 'db_version', String(PROJECTS_DB_VERSION))

  const active = readMeta(db, 'active_project')
  if (active !== null && !projectExists(db, active)) removeMeta(db, 'active_project')
  if (readMeta(db, 'active_project') === null) {
    const first = getRow(db, 'SELECT id FROM projects ORDER BY position ASC, created_at ASC, id ASC LIMIT 1')
    if (first != null) writeMeta(db, 'active_project', String(first.id))
  }
}

export function hasSqliteHeader(bytes: Uint8Array): boolean {
  if (!(bytes instanceof Uint8Array) || bytes.length < SQLITE_HEADER_BYTES.length) return false
  for (let index = 0; index < SQLITE_HEADER_BYTES.length; index += 1) {
    if (bytes[index] !== SQLITE_HEADER_BYTES[index]) return false
  }
  return true
}

export async function validateDatabaseFile(bytes: Uint8Array, locateWasm: () => string): Promise<DatabaseValidation> {
  if (!hasSqliteHeader(bytes)) {
    return { ok: false, error: 'El archivo no es una base de datos SQLite válida.' }
  }

  const SQL = await initSqlJs({ locateFile: () => locateWasm() })
  let db: Database | null = null
  try {
    db = new SQL.Database(bytes)
    const integrity = db.exec('PRAGMA integrity_check')
    const rows = integrity[0]?.values ?? []
    const integrityOk = rows.length === 1 && String(rows[0]?.[0] ?? '').toLowerCase() === 'ok'
    if (!integrityOk) {
      return { ok: false, error: 'La base de datos está dañada: la comprobación de integridad falló.' }
    }

    const tables = allRows(db, "SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('projects', 'app_meta')")
    const names = new Set(tables.map(row => String(row.name)))
    const missing = REQUIRED_TABLES.filter(name => !names.has(name))
    if (missing.length > 0) {
      return { ok: false, error: `La base de datos no contiene las tablas requeridas: ${missing.join(', ')}.` }
    }

    const versionText = readMeta(db, 'db_version')
    if (versionText !== null) {
      const version = Number(versionText)
      if (Number.isFinite(version) && version > PROJECTS_DB_VERSION) {
        return { ok: false, error: `La base de datos pertenece a una versión más nueva (${versionText}) y no se puede abrir.` }
      }
    }

    return { ok: true }
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error)
    return { ok: false, error: `El archivo no es una base de datos SQLite válida: ${detail}` }
  } finally {
    if (db != null) {
      try {
        db.close()
      } catch {
        // La base de validación se cierra sin importar el resultado.
      }
    }
  }
}

export async function openDatabase(bytes: Uint8Array | null, locateWasm: () => string): Promise<ProjectsDatabase> {
  const SQL = await initSqlJs({ locateFile: () => locateWasm() })
  const db = bytes == null ? new SQL.Database() : new SQL.Database(bytes)
  ensureSchema(db)

  function listProjects(): ProjectSummary[] {
    const activeId = getActiveProjectId()
    return allRows(
      db,
      'SELECT id, name, created_at, updated_at, schema_version, position, payload, project_info FROM projects ORDER BY position ASC, created_at ASC, id ASC',
    ).map(row => ({
      id: String(row.id),
      name: String(row.name),
      createdAt: Number(row.created_at),
      updatedAt: Number(row.updated_at),
      schemaVersion: Number(row.schema_version),
      position: Number(row.position),
      active: String(row.id) === activeId,
      ...summarizeRow(row.payload, row.project_info),
    }))
  }

  function getProject(id: string): ProjectRecord | null {
    const row = getRow(
      db,
      'SELECT id, name, created_at, updated_at, schema_version, payload, project_info, documentation_snapshot, position FROM projects WHERE id = ?',
      [id],
    )
    return row == null ? null : parseProjectRow(row)
  }

  function getActiveProjectId(): string | null {
    const value = readMeta(db, 'active_project')
    if (value === null) return null
    return projectExists(db, value) ? value : null
  }

  function getMeta(key: string): string | null {
    return readMeta(db, key)
  }

  function setMeta(key: string, value: string): void {
    runTransaction(db, () => {
      writeMeta(db, key, value)
    })
  }

  function createProject(input: CreateProjectInput): ProjectRecord {
    const name = normalizeProjectName(input.name)
    const serialized = serializeProjectContent(input)
    const id = takeProjectId(db)
    const now = Date.now()
    runTransaction(db, () => {
      const position = nextPosition(db)
      db.run(
        'INSERT INTO projects (id, name, created_at, updated_at, schema_version, payload, project_info, documentation_snapshot, position) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [id, name, now, now, CALCULATOR_SNAPSHOT_VERSION, serialized.payload, serialized.projectInfo, serialized.documentationSnapshot, position],
      )
      if (readMeta(db, 'active_project') === null) writeMeta(db, 'active_project', id)
    })
    const record = getProject(id)
    if (record == null) throw new Error('No se pudo leer el proyecto recién creado.')
    return record
  }

  function saveProject(id: string, content: SaveProjectContent): ProjectRecord | null {
    const serialized = serializeProjectContent(content)
    const changed = runTransaction(db, () => {
      if (!projectExists(db, id)) return false
      db.run(
        'UPDATE projects SET payload = ?, project_info = ?, documentation_snapshot = ?, schema_version = ?, updated_at = ? WHERE id = ?',
        [serialized.payload, serialized.projectInfo, serialized.documentationSnapshot, CALCULATOR_SNAPSHOT_VERSION, Date.now(), id],
      )
      return true
    })
    return changed ? getProject(id) : null
  }

  function renameProject(id: string, name: string): ProjectRecord | null {
    const nextName = normalizeProjectName(name)
    const changed = runTransaction(db, () => {
      if (!projectExists(db, id)) return false
      db.run('UPDATE projects SET name = ?, updated_at = ? WHERE id = ?', [nextName, Date.now(), id])
      return true
    })
    return changed ? getProject(id) : null
  }

  function duplicateProject(id: string, newName?: string): ProjectRecord | null {
    const source = getRow(
      db,
      'SELECT id, name, schema_version, payload, project_info, documentation_snapshot FROM projects WHERE id = ?',
      [id],
    )
    if (source == null) return null

    const name = newName === undefined ? `${String(source.name)} (copia)` : normalizeProjectName(newName)
    const copyId = takeProjectId(db)
    const now = Date.now()
    runTransaction(db, () => {
      const position = nextPosition(db)
      db.run(
        'INSERT INTO projects (id, name, created_at, updated_at, schema_version, payload, project_info, documentation_snapshot, position) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [
          copyId,
          name,
          now,
          now,
          Number(source.schema_version),
          String(source.payload),
          source.project_info == null ? null : String(source.project_info),
          source.documentation_snapshot == null ? null : String(source.documentation_snapshot),
          position,
        ],
      )
    })
    const record = getProject(copyId)
    if (record == null) throw new Error('No se pudo leer el proyecto duplicado.')
    return record
  }

  function deleteProject(id: string): boolean {
    return runTransaction(db, () => {
      const row = getRow(db, 'SELECT id, position FROM projects WHERE id = ?', [id])
      if (row == null) return false
      db.run('DELETE FROM projects WHERE id = ?', [id])
      if (readMeta(db, 'active_project') === id) {
        const position = Number(row.position)
        const next = getRow(
          db,
          'SELECT id FROM projects WHERE position > ? ORDER BY position ASC, created_at ASC, id ASC LIMIT 1',
          [position],
        ) ?? getRow(
          db,
          'SELECT id FROM projects WHERE position < ? ORDER BY position DESC, created_at DESC, id DESC LIMIT 1',
          [position],
        )
        if (next != null) writeMeta(db, 'active_project', String(next.id))
        else removeMeta(db, 'active_project')
      }
      return true
    })
  }

  function setActiveProject(id: string): boolean {
    return runTransaction(db, () => {
      if (!projectExists(db, id)) return false
      writeMeta(db, 'active_project', id)
      return true
    })
  }

  function exportBytes(): Uint8Array {
    return db.export()
  }

  function close(): void {
    db.close()
  }

  return {
    getMeta,
    setMeta,
    listProjects,
    getProject,
    getActiveProjectId,
    createProject,
    saveProject,
    renameProject,
    duplicateProject,
    deleteProject,
    setActiveProject,
    exportBytes,
    close,
  }
}
