/**
 * Estado headless de proyectos (T4) y hook React para la UI (T5).
 *
 * `createProjectsSession` concentra la lógica: abre la base SQLite con
 * `openDatabase(bytes, locateWasm)`, corre la migración one-shot con el
 * `StorageLike` inyectado, expone lista/activo/acciones persistentes y refleja
 * el estado del lock entre pestañas. `useProjects` es el enlace React: crea la
 * sesión una vez y se suscribe a sus cambios.
 *
 * API para T5:
 * - `useProjects(options)` devuelve `ProjectsState` + acciones:
 *   `createProject(name, content?)`, `renameProject(id, name)`,
 *   `duplicateProject(id, newName?)`, `deleteProject(id)`,
 *   `setActiveProject(id)`, `takeControl()`.
 * - `readOnly` es verdadero mientras otra pestaña tiene el lock; las acciones
 *   devuelven `null`/`false` sin tocar el almacén en solo lectura.
 * - `fallback.active` avisa que IndexedDB no está disponible (el camino
 *   localStorage completo llega en F5); no se lanza.
 * - Nunca se persiste antes de `loaded` (StrictMode): las acciones esperan a
 *   que la carga y la migración terminen.
 */

import { useEffect, useState } from 'react'
import type { CalculatorInputs, StorageLike } from '../lib/calculator-storage.ts'
import {
  openDatabase,
  validateDatabaseFile,
  type ProjectContent,
  type ProjectRecord,
  type ProjectSummary,
  type ProjectsDatabase,
} from '../lib/projects-db.ts'
import { migrateLegacyProject } from '../lib/projects-migration.ts'
import {
  createProjectLock,
  type BroadcastChannelFactory,
  type LockManagerLike,
  type ProjectLock,
  type ProjectLockState,
} from '../lib/project-lock.ts'
import { createIndexedDbProjectStore, type ProjectStore } from '../lib/project-store.ts'

export const DEFAULT_PROJECT_NAME = 'Proyecto 1'
export const BROWSER_WASM_PATH = '/sql-wasm.wasm'

export interface ProjectsFallbackState {
  active: boolean
  reason: string | null
}

export interface ProjectsState {
  loaded: boolean
  loading: boolean
  error: string | null
  fallback: ProjectsFallbackState
  projects: ProjectSummary[]
  activeProjectId: string | null
  activeProject: ProjectRecord | null
  lock: ProjectLockState
  readOnly: boolean
}

export interface UseProjectsOptions {
  store?: ProjectStore
  locateWasm?: () => string
  /** `undefined` lee `window.localStorage`; `null` omite la migración. */
  storage?: StorageLike | null
  lock?: ProjectLock
  lockManager?: LockManagerLike | null
  broadcastChannelFactory?: BroadcastChannelFactory | null
  lockName?: string
  channelName?: string
}

export interface ProjectsSession {
  getState(): ProjectsState
  subscribe(listener: () => void): () => void
  start(): Promise<void>
  createProject(name: string, content?: Partial<ProjectContent>): Promise<ProjectRecord | null>
  renameProject(id: string, name: string): Promise<ProjectRecord | null>
  duplicateProject(id: string, newName?: string): Promise<ProjectRecord | null>
  deleteProject(id: string): Promise<boolean>
  setActiveProject(id: string): Promise<boolean>
  saveActiveProject(content: ProjectContent): Promise<ProjectRecord | null>
  importDatabase(bytes: Uint8Array): Promise<boolean>
  exportDatabase(): Uint8Array | null
  takeControl(): Promise<void>
  dispose(): Promise<void>
}

export interface UseProjectsResult extends ProjectsState {
  createProject: ProjectsSession['createProject']
  renameProject: ProjectsSession['renameProject']
  duplicateProject: ProjectsSession['duplicateProject']
  deleteProject: ProjectsSession['deleteProject']
  setActiveProject: ProjectsSession['setActiveProject']
  saveActiveProject: ProjectsSession['saveActiveProject']
  importDatabase: ProjectsSession['importDatabase']
  exportDatabase: ProjectsSession['exportDatabase']
  takeControl: ProjectsSession['takeControl']
}

export function createEmptyProjectInputs(): CalculatorInputs {
  return {
    housing: [],
    locals: [],
    garages: [],
    elevators: [],
    motors: [],
    otherLoads: [],
    parking: 0,
    irveOption: 1,
  }
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

function defaultLocateWasm(): string {
  return BROWSER_WASM_PATH
}

function defaultStorage(): StorageLike | null {
  try {
    const win = (globalThis as { window?: { localStorage?: StorageLike } }).window
    return win?.localStorage ?? null
  } catch {
    // En navegación privada el simple acceso a localStorage puede lanzar.
    return null
  }
}

export function createProjectsSession(options: UseProjectsOptions = {}): ProjectsSession {
  const locateWasm = options.locateWasm ?? defaultLocateWasm
  const lock: ProjectLock = options.lock ?? createProjectLock({
    lockManager: options.lockManager,
    broadcastChannelFactory: options.broadcastChannelFactory,
    lockName: options.lockName,
    channelName: options.channelName,
  })

  let db: ProjectsDatabase | null = null
  let store: ProjectStore | null = null
  let startPromise: Promise<void> | null = null
  let disposePromise: Promise<void> | null = null
  const listeners = new Set<() => void>()

  let state: ProjectsState = {
    loaded: false,
    loading: false,
    error: null,
    fallback: { active: false, reason: null },
    projects: [],
    activeProjectId: null,
    activeProject: null,
    lock: lock.getState(),
    readOnly: lock.getState().readOnly,
  }

  function notify(): void {
    for (const listener of listeners) listener()
  }

  function update(patch: Partial<ProjectsState>): void {
    state = { ...state, ...patch }
    if (patch.lock !== undefined && patch.readOnly === undefined) {
      state = { ...state, readOnly: patch.lock.readOnly }
    }
    notify()
  }

  const unsubscribeLock = lock.subscribe(lockState => {
    update({ lock: lockState, readOnly: lockState.readOnly })
  })

  function refreshFromDb(): void {
    if (db == null) {
      update({ projects: [], activeProjectId: null, activeProject: null })
      return
    }
    const projects = db.listProjects()
    const activeProjectId = db.getActiveProjectId()
    let activeProject: ProjectRecord | null = null
    if (activeProjectId != null) {
      try {
        activeProject = db.getProject(activeProjectId)
      } catch (error) {
        update({ error: errorMessage(error) })
      }
    }
    update({ projects, activeProjectId, activeProject })
  }

  function canWrite(): boolean {
    return db != null && store != null && state.loaded && !state.readOnly
  }

  async function persist(): Promise<void> {
    if (db == null || store == null || state.readOnly) return
    await store.saveBytes(db.exportBytes())
  }

  function ensureAtLeastOneProject(): boolean {
    if (db == null || db.listProjects().length > 0) return false
    db.createProject({
      name: DEFAULT_PROJECT_NAME,
      payload: createEmptyProjectInputs(),
      projectInfo: null,
      documentationSnapshot: null,
    })
    return true
  }

  async function loadFromStore(): Promise<void> {
    if (store == null) return
    const bytes = await store.loadBytes()
    const nextDb = await openDatabase(bytes, locateWasm)
    const previous = db
    db = nextDb
    if (previous != null) {
      try {
        previous.close()
      } catch {
        // La base anterior ya no se usa.
      }
    }

    let needsPersist = false
    const storage = options.storage === undefined ? defaultStorage() : options.storage
    if (storage != null) {
      const migration = migrateLegacyProject(db, storage)
      if (migration.status !== 'already-migrated') needsPersist = true
    }
    if (ensureAtLeastOneProject()) needsPersist = true
    if (needsPersist && !state.readOnly) await persist()
  }

  async function runStart(): Promise<void> {
    update({ loading: true, error: null })
    try {
      const lockState = await lock.start()
      update({ lock: lockState, readOnly: lockState.readOnly })
    } catch (error) {
      update({ loading: false, loaded: true, error: errorMessage(error) })
      return
    }

    store = options.store ?? createIndexedDbProjectStore()
    try {
      await loadFromStore()
      refreshFromDb()
      update({ loading: false, loaded: true, error: null })
    } catch (error) {
      if (db != null) {
        try {
          db.close()
        } catch {
          // La base a medio abrir no bloquea el reporte de fallback.
        }
        db = null
      }
      const message = errorMessage(error)
      const fallbackReason = /indexeddb/i.test(message)
        ? message
        : null
      update({
        loading: false,
        loaded: true,
        error: fallbackReason == null ? message : null,
        fallback: fallbackReason == null
          ? state.fallback
          : { active: true, reason: fallbackReason },
        projects: [],
        activeProjectId: null,
        activeProject: null,
      })
    }
  }

  function start(): Promise<void> {
    if (startPromise != null) return startPromise
    startPromise = runStart()
    return startPromise
  }

  async function createProject(name: string, content: Partial<ProjectContent> = {}): Promise<ProjectRecord | null> {
    if (!canWrite() || db == null) return null
    try {
      const record = db.createProject({
        name,
        payload: content.payload ?? createEmptyProjectInputs(),
        projectInfo: content.projectInfo ?? null,
        documentationSnapshot: content.documentationSnapshot ?? null,
      })
      await persist()
      refreshFromDb()
      update({ error: null })
      return record
    } catch (error) {
      update({ error: errorMessage(error) })
      return null
    }
  }

  async function renameProject(id: string, name: string): Promise<ProjectRecord | null> {
    if (!canWrite() || db == null) return null
    try {
      const record = db.renameProject(id, name)
      if (record == null) return null
      await persist()
      refreshFromDb()
      update({ error: null })
      return record
    } catch (error) {
      update({ error: errorMessage(error) })
      return null
    }
  }

  async function duplicateProject(id: string, newName?: string): Promise<ProjectRecord | null> {
    if (!canWrite() || db == null) return null
    try {
      const record = db.duplicateProject(id, newName)
      if (record == null) return null
      await persist()
      refreshFromDb()
      update({ error: null })
      return record
    } catch (error) {
      update({ error: errorMessage(error) })
      return null
    }
  }

  async function deleteProject(id: string): Promise<boolean> {
    if (!canWrite() || db == null) return false
    try {
      const changed = db.deleteProject(id)
      if (!changed) return false
      if (ensureAtLeastOneProject()) {
        // El borrado del último proyecto deja siempre uno nuevo vacío.
      }
      await persist()
      refreshFromDb()
      update({ error: null })
      return true
    } catch (error) {
      update({ error: errorMessage(error) })
      return false
    }
  }

  async function setActiveProject(id: string): Promise<boolean> {
    if (!canWrite() || db == null) return false
    try {
      const changed = db.setActiveProject(id)
      if (!changed) return false
      await persist()
      refreshFromDb()
      update({ error: null })
      return true
    } catch (error) {
      update({ error: errorMessage(error) })
      return false
    }
  }

  async function saveActiveProject(content: ProjectContent): Promise<ProjectRecord | null> {
    if (!canWrite() || db == null) return null
    const id = db.getActiveProjectId()
    if (id == null) return null
    try {
      const record = db.saveProject(id, {
        payload: content.payload,
        projectInfo: content.projectInfo ?? null,
        documentationSnapshot: content.documentationSnapshot ?? null,
      })
      if (record == null) return null
      await persist()
      refreshFromDb()
      update({ error: null })
      return record
    } catch (error) {
      update({ error: errorMessage(error) })
      return null
    }
  }

  async function importDatabase(bytes: Uint8Array): Promise<boolean> {
    if (!canWrite() || db == null || store == null) return false
    try {
      const validation = await validateDatabaseFile(bytes, locateWasm)
      if (!validation.ok) {
        update({ error: validation.error })
        return false
      }
      const previousBytes = await store.loadBytes()
      if (previousBytes != null && typeof store.saveBackupBytes === 'function') {
        await store.saveBackupBytes(previousBytes)
      }
      const nextDb = await openDatabase(bytes, locateWasm)
      const previous = db
      db = nextDb
      if (previous != null) {
        try {
          previous.close()
        } catch {
          // La base anterior ya no se usa tras reemplazarla.
        }
      }
      ensureAtLeastOneProject()
      await persist()
      refreshFromDb()
      update({ error: null })
      return true
    } catch (error) {
      update({ error: errorMessage(error) })
      return false
    }
  }

  function exportDatabase(): Uint8Array | null {
    if (db == null) return null
    try {
      return db.exportBytes()
    } catch {
      return null
    }
  }

  async function takeControl(): Promise<void> {
    try {
      const lockState = await lock.takeControl()
      update({ lock: lockState, readOnly: lockState.readOnly })
      if (lockState.readOnly || store == null) return
      await loadFromStore()
      refreshFromDb()
      update({ error: null })
    } catch (error) {
      update({ error: errorMessage(error) })
    }
  }

  async function dispose(): Promise<void> {
    if (disposePromise != null) return disposePromise
    disposePromise = (async () => {
      unsubscribeLock()
      if (db != null) {
        try {
          db.close()
        } catch {
          // Cerrar una base ya cerrada no es un error.
        }
        db = null
      }
      await lock.dispose()
      listeners.clear()
    })()
    return disposePromise
  }

  return {
    getState() {
      return state
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    start,
    createProject,
    renameProject,
    duplicateProject,
    deleteProject,
    setActiveProject,
    saveActiveProject,
    importDatabase,
    exportDatabase,
    takeControl,
    dispose,
  }
}

export function useProjects(options: UseProjectsOptions = {}): UseProjectsResult {
  const [session] = useState<ProjectsSession>(() => createProjectsSession(options))
  const [state, setState] = useState<ProjectsState>(() => session.getState())

  useEffect(() => {
    const unsubscribe = session.subscribe(() => setState(session.getState()))
    setState(session.getState())
    void session.start()
    return unsubscribe
  }, [session])

  return {
    ...state,
    createProject: session.createProject,
    renameProject: session.renameProject,
    duplicateProject: session.duplicateProject,
    deleteProject: session.deleteProject,
    setActiveProject: session.setActiveProject,
    saveActiveProject: session.saveActiveProject,
    importDatabase: session.importDatabase,
    exportDatabase: session.exportDatabase,
    takeControl: session.takeControl,
  }
}
