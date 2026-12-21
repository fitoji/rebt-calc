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
import {
  loadCalculatorInputs,
  loadDocumentationSnapshot,
  readProjectExport,
  saveCalculatorInputs,
  saveDocumentationSnapshot,
  type CalculatorInputs,
  type StorageLike,
} from '../lib/calculator-storage.ts'
import type { SaveStatus } from './use-project-persistence.ts'
import {
  openDatabase,
  validateDatabaseFile,
  type ProjectContent,
  type ProjectRecord,
  type ProjectSummary,
  type ProjectsDatabase,
} from '../lib/projects-db.ts'
import { migrateLegacyProject } from '../lib/projects-migration.ts'
import { exampleProjects } from '../lib/project-examples.ts'
import {
  createProjectLock,
  type BroadcastChannelFactory,
  type LockManagerLike,
  type ProjectLock,
  type ProjectLockState,
} from '../lib/project-lock.ts'
import { createIndexedDbProjectStore, type ProjectStore } from '../lib/project-store.ts'

export const DEFAULT_PROJECT_NAME = 'Proyecto 1'
export const EXAMPLES_OFFERED_META_KEY = 'examples_offered'
const ACTIVE_EXAMPLE_SLUG = 'edificio-colon-24'
export const BROWSER_WASM_PATH = '/sql-wasm.wasm'
export const AUTOSAVE_DELAY_MS = 500
/** Dueño del espejo síncrono: evita restaurar bajo el proyecto activo el espejo de otro. */
export const MIRROR_OWNER_STORAGE_KEY = 'electrocalc-project-mirror-id'
const MIRROR_PROJECT_INFO_STORAGE_KEY = 'electrocalc-project-info'

export interface AutosaveTimers {
  setTimeout(callback: () => void, delayMs: number): unknown
  clearTimeout(handle: unknown): void
}

export interface AutosaveEventTarget {
  addEventListener(type: string, listener: (event: unknown) => void): void
  removeEventListener(type: string, listener: (event: unknown) => void): void
  readonly visibilityState?: string
}

export interface ProjectsFallbackState {
  active: boolean
  reason: string | null
}

export interface ProjectsState {
  loaded: boolean
  loading: boolean
  error: string | null
  fallback: ProjectsFallbackState
  needsExamplesChoice: boolean
  projects: ProjectSummary[]
  activeProjectId: string | null
  activeProject: ProjectRecord | null
  lock: ProjectLockState
  readOnly: boolean
  saveStatus: SaveStatus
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
  /** Retardo del autosave a la base; por defecto 500 ms. */
  autosaveDelayMs?: number
  timers?: AutosaveTimers
  setTimeout?: AutosaveTimers['setTimeout']
  clearTimeout?: AutosaveTimers['clearTimeout']
  documentTarget?: AutosaveEventTarget | null
  windowTarget?: AutosaveEventTarget | null
  /** Almacenamiento del espejo síncrono; por defecto el `storage` de la sesión. */
  mirrorStorage?: StorageLike | null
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
  scheduleSaveActiveProject(content: ProjectContent): void
  flushSaveActiveProject(content?: ProjectContent): Promise<boolean>
  importDatabase(bytes: Uint8Array): Promise<boolean>
  exportDatabase(): Uint8Array | null
  seedExamples(): Promise<number>
  dismissExamples(): Promise<void>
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
  scheduleSaveActiveProject: ProjectsSession['scheduleSaveActiveProject']
  flushSaveActiveProject: ProjectsSession['flushSaveActiveProject']
  importDatabase: ProjectsSession['importDatabase']
  exportDatabase: ProjectsSession['exportDatabase']
  seedExamples: ProjectsSession['seedExamples']
  dismissExamples: ProjectsSession['dismissExamples']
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

function resolveTimers(options: UseProjectsOptions): AutosaveTimers {
  if (options.timers != null) return options.timers
  const setTimeoutFn = options.setTimeout ?? ((callback: () => void, delayMs: number) => globalThis.setTimeout(callback, delayMs))
  const clearTimeoutFn = options.clearTimeout ?? ((handle: unknown) => {
    globalThis.clearTimeout(handle as ReturnType<typeof globalThis.setTimeout>)
  })
  return { setTimeout: setTimeoutFn, clearTimeout: clearTimeoutFn }
}

function resolveMirrorStorage(options: UseProjectsOptions): StorageLike | null {
  if (options.mirrorStorage !== undefined) return options.mirrorStorage
  if (options.storage !== undefined) return options.storage
  return defaultStorage()
}

function resolveDocumentTarget(options: UseProjectsOptions): AutosaveEventTarget | null {
  if (options.documentTarget !== undefined) return options.documentTarget
  const doc = (globalThis as { document?: unknown }).document
  return doc == null ? null : doc as AutosaveEventTarget
}

function resolveWindowTarget(options: UseProjectsOptions): AutosaveEventTarget | null {
  if (options.windowTarget !== undefined) return options.windowTarget
  const win = (globalThis as { window?: unknown }).window
  return win == null ? null : win as AutosaveEventTarget
}

export function createProjectsSession(options: UseProjectsOptions = {}): ProjectsSession {
  const locateWasm = options.locateWasm ?? defaultLocateWasm
  const lock: ProjectLock = options.lock ?? createProjectLock({
    lockManager: options.lockManager,
    broadcastChannelFactory: options.broadcastChannelFactory,
    lockName: options.lockName,
    channelName: options.channelName,
  })
  const autosaveDelayMs = options.autosaveDelayMs ?? AUTOSAVE_DELAY_MS
  const timers = resolveTimers(options)
  const mirrorStorage = resolveMirrorStorage(options)
  const documentTarget = resolveDocumentTarget(options)
  const windowTarget = resolveWindowTarget(options)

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
    needsExamplesChoice: false,
    projects: [],
    activeProjectId: null,
    activeProject: null,
    lock: lock.getState(),
    readOnly: lock.getState().readOnly,
    saveStatus: { state: 'pendiente', message: '' },
  }

  let pendingSave: { projectId: string; content: ProjectContent; generation: number } | null = null
  let autosaveTimer: unknown = null
  let autosaveGeneration = 0
  let eventsAttached = false
  let detachVisibility: (() => void) | null = null
  let detachPageHide: (() => void) | null = null
  let skipNextMirrorSync = false
  let disposed = false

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
    if (lockState.readOnly) cancelPendingAutosave()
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
    return db != null && store != null && state.loaded && !state.readOnly && !disposed
  }

  async function persist(): Promise<void> {
    if (db == null || store == null || state.readOnly) return
    await store.saveBytes(db.exportBytes())
  }

  /**
   * Espejo síncrono del proyecto activo en localStorage.
   *
   * Las escrituras a IndexedDB son asíncronas y el navegador no garantiza que
   * terminen al cerrar o descargar la página. Guardar las tres claves del
   * proyecto activo en el borde del debounce/flush conserva el último cambio si
   * la pestaña se cierra de golpe; al recargar se reconcilia contra la fila.
   * El dueño guardado junto al espejo impide restaurar el contenido de otro
   * proyecto cuando cambia el activo.
   */
  function writeMirror(projectId: string, content: ProjectContent): void {
    if (mirrorStorage == null || state.readOnly || db == null) return
    if (db.getActiveProjectId() !== projectId) return
    try {
      saveCalculatorInputs(mirrorStorage, content.payload)
      if (content.documentationSnapshot == null) saveDocumentationSnapshot(mirrorStorage, {})
      else saveDocumentationSnapshot(mirrorStorage, content.documentationSnapshot)
      const info = content.projectInfo ?? null
      if (info == null || Object.values(info).every(value => !value)) {
        mirrorStorage.removeItem(MIRROR_PROJECT_INFO_STORAGE_KEY)
      } else {
        mirrorStorage.setItem(MIRROR_PROJECT_INFO_STORAGE_KEY, JSON.stringify(info))
      }
      mirrorStorage.setItem(MIRROR_OWNER_STORAGE_KEY, projectId)
    } catch {
      // El espejo es best-effort: un localStorage lleno no cancela el guardado en la base.
    }
  }

  function readMirror(projectId: string): ProjectContent | null {
    if (mirrorStorage == null) return null
    try {
      if (mirrorStorage.getItem(MIRROR_OWNER_STORAGE_KEY) !== projectId) return null
      const inputs = loadCalculatorInputs(mirrorStorage) ?? createEmptyProjectInputs()
      const rawInfo = mirrorStorage.getItem(MIRROR_PROJECT_INFO_STORAGE_KEY)
      let info: unknown = null
      if (rawInfo != null && rawInfo !== '') {
        try {
          info = JSON.parse(rawInfo)
        } catch {
          info = null
        }
      }
      const exported = readProjectExport(JSON.stringify({ inputs, projectInfo: info ?? undefined }))
      if (!exported.ok) return null
      return {
        payload: exported.project.inputs,
        projectInfo: info == null ? null : exported.project.projectInfo,
        documentationSnapshot: loadDocumentationSnapshot(mirrorStorage),
      }
    } catch {
      return null
    }
  }

  function syncMirrorForActiveProject(): void {
    if (db == null || mirrorStorage == null || state.readOnly) return
    const activeId = db.getActiveProjectId()
    if (activeId == null) return
    const record = db.getProject(activeId)
    if (record == null) return
    writeMirror(activeId, {
      payload: record.payload,
      projectInfo: record.projectInfo,
      documentationSnapshot: record.documentationSnapshot,
    })
  }

  function sameProjectContent(record: ProjectRecord, content: ProjectContent): boolean {
    return JSON.stringify(record.payload) === JSON.stringify(content.payload)
      && JSON.stringify(record.projectInfo ?? null) === JSON.stringify(content.projectInfo ?? null)
      && JSON.stringify(record.documentationSnapshot ?? null) === JSON.stringify(content.documentationSnapshot ?? null)
  }

  function clearAutosaveTimer(): void {
    if (autosaveTimer != null) {
      timers.clearTimeout(autosaveTimer)
      autosaveTimer = null
    }
  }

  function cancelPendingAutosave(): void {
    clearAutosaveTimer()
    pendingSave = null
  }

  async function saveActiveContent(
    projectId: string,
    content: ProjectContent,
    generation: number,
  ): Promise<ProjectRecord | null> {
    if (!canWrite() || db == null) return null
    try {
      const record = db.saveProject(projectId, {
        payload: content.payload,
        projectInfo: content.projectInfo ?? null,
        documentationSnapshot: content.documentationSnapshot ?? null,
      })
      if (record == null) return null
      // El espejo se escribe de forma síncrona antes del await a IndexedDB.
      writeMirror(projectId, content)
      await persist()
      refreshFromDb()
      if (generation === autosaveGeneration) {
        update({ error: null, saveStatus: { state: 'guardado', message: '' } })
      } else {
        update({ error: null })
      }
      return record
    } catch (error) {
      const message = errorMessage(error)
      if (generation === autosaveGeneration) {
        update({ error: message, saveStatus: { state: 'error', message } })
      } else {
        update({ error: message })
      }
      return null
    }
  }

  async function flushPendingAutosave(): Promise<boolean> {
    clearAutosaveTimer()
    const entry = pendingSave
    pendingSave = null
    if (entry == null || !canWrite()) return false
    const saved = await saveActiveContent(entry.projectId, entry.content, entry.generation)
    return saved != null
  }

  function scheduleSaveActiveProject(content: ProjectContent): void {
    if (!canWrite() || db == null) return
    const projectId = db.getActiveProjectId()
    if (projectId == null) return
    const generation = autosaveGeneration + 1
    autosaveGeneration = generation
    pendingSave = { projectId, content, generation }
    clearAutosaveTimer()
    update({ saveStatus: { state: 'pendiente', message: '' } })
    autosaveTimer = timers.setTimeout(() => {
      autosaveTimer = null
      void flushPendingAutosave()
    }, autosaveDelayMs)
  }

  async function flushSaveActiveProject(content?: ProjectContent): Promise<boolean> {
    if (!canWrite() || db == null) return false
    if (content !== undefined) {
      const projectId = db.getActiveProjectId()
      if (projectId == null) return false
      clearAutosaveTimer()
      const generation = autosaveGeneration + 1
      autosaveGeneration = generation
      pendingSave = { projectId, content, generation }
    }
    return flushPendingAutosave()
  }

  function attachAutosaveEvents(): void {
    if (eventsAttached) return
    eventsAttached = true
    if (documentTarget != null) {
      const onVisibilityChange = () => {
        if (documentTarget.visibilityState === 'hidden') void flushPendingAutosave()
      }
      try {
        documentTarget.addEventListener('visibilitychange', onVisibilityChange)
        detachVisibility = () => documentTarget.removeEventListener('visibilitychange', onVisibilityChange)
      } catch {
        detachVisibility = null
      }
    }
    if (windowTarget != null) {
      const onPageHide = () => {
        void flushPendingAutosave()
      }
      try {
        windowTarget.addEventListener('pagehide', onPageHide)
        detachPageHide = () => windowTarget.removeEventListener('pagehide', onPageHide)
      } catch {
        detachPageHide = null
      }
    }
  }

  function detachAutosaveEvents(): void {
    if (detachVisibility != null) {
      try {
        detachVisibility()
      } catch {
        // El target ya puede estar cerrado al descargar la pestaña.
      }
      detachVisibility = null
    }
    if (detachPageHide != null) {
      try {
        detachPageHide()
      } catch {
        // El target ya puede estar cerrado al descargar la pestaña.
      }
      detachPageHide = null
    }
    eventsAttached = false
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
    skipNextMirrorSync = false
    const storage = options.storage === undefined ? defaultStorage() : options.storage
    if (storage != null) {
      const migration = migrateLegacyProject(db, storage)
      if (migration.status !== 'already-migrated') {
        needsPersist = true
        skipNextMirrorSync = true
      }
    }

    let needsExamplesChoice = false
    if (db.getMeta(EXAMPLES_OFFERED_META_KEY) === null) {
      if (db.listProjects().length === 0) {
        needsExamplesChoice = true
      } else {
        db.setMeta(EXAMPLES_OFFERED_META_KEY, '1')
        needsPersist = true
      }
    }
    if (!needsExamplesChoice && ensureAtLeastOneProject()) needsPersist = true
    const activeId = db.getActiveProjectId()
    if (!needsExamplesChoice && activeId != null && !state.readOnly) {
      const mirror = readMirror(activeId)
      if (mirror != null) {
        const active = db.getProject(activeId)
        if (active != null && !sameProjectContent(active, mirror)) {
          db.saveProject(activeId, {
            payload: mirror.payload,
            projectInfo: mirror.projectInfo ?? null,
            documentationSnapshot: mirror.documentationSnapshot ?? null,
          })
          needsPersist = true
        }
      }
    }
    update({ needsExamplesChoice })
    if (!needsExamplesChoice && needsPersist && !state.readOnly) await persist()
  }

  async function runStart(): Promise<void> {
    attachAutosaveEvents()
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
      if (!state.readOnly && !skipNextMirrorSync) syncMirrorForActiveProject()
      update({
        loading: false,
        loaded: true,
        error: null,
        saveStatus: { state: 'guardado', message: '' },
      })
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
        needsExamplesChoice: false,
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
      await flushPendingAutosave()
      const record = db.createProject({
        name,
        payload: content.payload ?? createEmptyProjectInputs(),
        projectInfo: content.projectInfo ?? null,
        documentationSnapshot: content.documentationSnapshot ?? null,
      })
      await persist()
      refreshFromDb()
      syncMirrorForActiveProject()
      update({ error: null, needsExamplesChoice: false })
      return record
    } catch (error) {
      update({ error: errorMessage(error) })
      return null
    }
  }

  async function renameProject(id: string, name: string): Promise<ProjectRecord | null> {
    if (!canWrite() || db == null) return null
    try {
      await flushPendingAutosave()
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
      await flushPendingAutosave()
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
      if (pendingSave?.projectId === id) cancelPendingAutosave()
      else await flushPendingAutosave()
      const changed = db.deleteProject(id)
      if (!changed) return false
      if (ensureAtLeastOneProject()) {
        // El borrado del último proyecto deja siempre uno nuevo vacío.
      }
      await persist()
      refreshFromDb()
      syncMirrorForActiveProject()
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
      await flushPendingAutosave()
      const changed = db.setActiveProject(id)
      if (!changed) return false
      await persist()
      refreshFromDb()
      syncMirrorForActiveProject()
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
    cancelPendingAutosave()
    const generation = autosaveGeneration + 1
    autosaveGeneration = generation
    const target = {
      payload: content.payload,
      projectInfo: content.projectInfo ?? null,
      documentationSnapshot: content.documentationSnapshot ?? null,
    }
    return saveActiveContent(id, target, generation)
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
      cancelPendingAutosave()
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
      if (db.getMeta(EXAMPLES_OFFERED_META_KEY) === null) {
        db.setMeta(EXAMPLES_OFFERED_META_KEY, '1')
      }
      await persist()
      refreshFromDb()
      syncMirrorForActiveProject()
      update({ error: null, needsExamplesChoice: false })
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

  async function seedExamples(): Promise<number> {
    if (!canWrite() || db == null) return 0
    try {
      const existingNames = new Set(db.listProjects().map(project => project.name))
      const missing = exampleProjects().filter(example => !existingNames.has(example.name))
      if (missing.length === 0) {
        if (state.needsExamplesChoice) update({ needsExamplesChoice: false })
        return 0
      }
      cancelPendingAutosave()
      let activeId: string | null = null
      for (const example of missing) {
        const record = db.createProject({
          name: example.name,
          payload: example.payload,
          projectInfo: example.projectInfo,
          documentationSnapshot: null,
        })
        if (example.slug === ACTIVE_EXAMPLE_SLUG) activeId = record.id
      }
      if (activeId != null) db.setActiveProject(activeId)
      db.setMeta(EXAMPLES_OFFERED_META_KEY, '1')
      await persist()
      refreshFromDb()
      syncMirrorForActiveProject()
      update({ error: null, needsExamplesChoice: false })
      return missing.length
    } catch (error) {
      update({ error: errorMessage(error) })
      return 0
    }
  }

  async function dismissExamples(): Promise<void> {
    if (!canWrite() || db == null || !state.needsExamplesChoice) return
    if (db.getMeta(EXAMPLES_OFFERED_META_KEY) !== null || db.listProjects().length > 0) {
      update({ needsExamplesChoice: false })
      return
    }
    try {
      cancelPendingAutosave()
      db.createProject({
        name: DEFAULT_PROJECT_NAME,
        payload: createEmptyProjectInputs(),
        projectInfo: null,
        documentationSnapshot: null,
      })
      db.setMeta(EXAMPLES_OFFERED_META_KEY, '1')
      await persist()
      refreshFromDb()
      syncMirrorForActiveProject()
      update({ error: null, needsExamplesChoice: false })
    } catch (error) {
      update({ error: errorMessage(error) })
    }
  }

  async function takeControl(): Promise<void> {
    try {
      const lockState = await lock.takeControl()
      update({ lock: lockState, readOnly: lockState.readOnly })
      if (lockState.readOnly || store == null) return
      await loadFromStore()
      refreshFromDb()
      if (!skipNextMirrorSync) syncMirrorForActiveProject()
      update({ error: null })
    } catch (error) {
      update({ error: errorMessage(error) })
    }
  }

  async function dispose(): Promise<void> {
    if (disposePromise != null) return disposePromise
    disposePromise = (async () => {
      disposed = true
      cancelPendingAutosave()
      detachAutosaveEvents()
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
    scheduleSaveActiveProject,
    flushSaveActiveProject,
    importDatabase,
    exportDatabase,
    seedExamples,
    dismissExamples,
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
    scheduleSaveActiveProject: session.scheduleSaveActiveProject,
    flushSaveActiveProject: session.flushSaveActiveProject,
    importDatabase: session.importDatabase,
    exportDatabase: session.exportDatabase,
    seedExamples: session.seedExamples,
    dismissExamples: session.dismissExamples,
    takeControl: session.takeControl,
  }
}
