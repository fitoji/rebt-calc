/**
 * Persistencia del binario SQLite. Misma idea que `StorageLike` en
 * `lib/calculator-storage.ts`: la base no sabe dónde vive el archivo, sólo pide
 * leerlo o guardarlo. En el navegador es IndexedDB; en pruebas, memoria.
 */
export interface ProjectStore {
  loadBytes(): Promise<Uint8Array | null>
  saveBytes(bytes: Uint8Array): Promise<void>
  /** Respaldo de un nivel de la base anterior antes de importar otro .db. */
  loadBackupBytes?(): Promise<Uint8Array | null>
  saveBackupBytes?(bytes: Uint8Array): Promise<void>
}

function copyBytes(bytes: Uint8Array): Uint8Array {
  return new Uint8Array(bytes)
}

/**
 * Almacén en memoria para pruebas y para el camino sin IndexedDB. Guarda copias
 * para que mutar el array devuelto o el guardado no altere el contenido.
 */
export function createMemoryProjectStore(initial: Uint8Array | null = null): ProjectStore {
  let bytes = initial == null ? null : copyBytes(initial)
  let backupBytes: Uint8Array | null = null

  return {
    async loadBytes() {
      return bytes == null ? null : copyBytes(bytes)
    },
    async saveBytes(next) {
      bytes = copyBytes(next)
    },
    async loadBackupBytes() {
      return backupBytes == null ? null : copyBytes(backupBytes)
    },
    async saveBackupBytes(next) {
      backupBytes = copyBytes(next)
    },
  }
}

export interface IndexedDbProjectStoreOptions {
  databaseName?: string
  storeName?: string
  key?: string
}

export const PROJECTS_IDB_NAME = 'electrocalc-projects'
export const PROJECTS_IDB_STORE = 'database'
export const PROJECTS_IDB_KEY = 'sqlite'

/**
 * Almacén de navegador: un registro en IndexedDB con el `Uint8Array` completo
 * de `db.export()`. No toca `indexedDB` al importar el módulo, así que el mismo
 * archivo se puede importar en Node sin romper las pruebas.
 */
export function createIndexedDbProjectStore(options: IndexedDbProjectStoreOptions = {}): ProjectStore {
  const databaseName = options.databaseName ?? PROJECTS_IDB_NAME
  const storeName = options.storeName ?? PROJECTS_IDB_STORE
  const key = options.key ?? PROJECTS_IDB_KEY
  let databasePromise: Promise<IDBDatabase> | null = null

  function open(): Promise<IDBDatabase> {
    if (databasePromise != null) return databasePromise
    databasePromise = new Promise((resolve, reject) => {
      const factory = globalThis.indexedDB
      if (factory == null) {
        reject(new Error('IndexedDB no está disponible en este navegador.'))
        return
      }
      const request = factory.open(databaseName, 1)
      request.onupgradeneeded = () => {
        const database = request.result
        if (!database.objectStoreNames.contains(storeName)) database.createObjectStore(storeName)
      }
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error ?? new Error('No se pudo abrir IndexedDB.'))
      request.onblocked = () => reject(new Error('IndexedDB está bloqueado por otra pestaña.'))
    })
    return databasePromise
  }

  const backupKey = `${key}:backup`

  function readAt(storageKey: string): Promise<Uint8Array | null> {
    return open().then(database => new Promise((resolve, reject) => {
      const transaction = database.transaction(storeName, 'readonly')
      const request = transaction.objectStore(storeName).get(storageKey)
      request.onsuccess = () => {
        const value: unknown = request.result
        if (value instanceof Uint8Array) resolve(copyBytes(value))
        else if (value instanceof ArrayBuffer) resolve(new Uint8Array(value))
        else resolve(null)
      }
      request.onerror = () => reject(request.error ?? new Error('No se pudo leer la base de proyectos.'))
    }))
  }

  function writeAt(storageKey: string, bytes: Uint8Array): Promise<void> {
    return open().then(database => new Promise((resolve, reject) => {
      const transaction = database.transaction(storeName, 'readwrite')
      transaction.objectStore(storeName).put(copyBytes(bytes), storageKey)
      transaction.oncomplete = () => resolve()
      transaction.onerror = () => reject(transaction.error ?? new Error('No se pudo guardar la base de proyectos.'))
      transaction.onabort = () => reject(transaction.error ?? new Error('Se canceló el guardado de la base de proyectos.'))
    }))
  }

  return {
    loadBytes() {
      return readAt(key)
    },
    saveBytes(bytes) {
      return writeAt(key, bytes)
    },
    loadBackupBytes() {
      return readAt(backupKey)
    },
    saveBackupBytes(bytes) {
      return writeAt(backupKey, bytes)
    },
  }
}
