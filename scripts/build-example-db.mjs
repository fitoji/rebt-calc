// Genera public/ejemplos/demo.db con los cuatro proyectos de ejemplo, el #2
// activo y la bandera examples_offered. Se ejecuta antes de dev/build
// (ver scripts en package.json) y acepta una ruta de salida opcional.
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { openDatabase, validateDatabaseFile } from '../lib/projects-db.ts'
import { exampleProjects } from '../lib/project-examples.ts'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const locateWasm = () => join(root, 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm')
const EXAMPLES_OFFERED_META_KEY = 'examples_offered'
const ACTIVE_EXAMPLE_SLUG = 'edificio-colon-24'

async function main() {
  const outputArg = process.argv[2]
  const target = outputArg == null
    ? join(root, 'public', 'ejemplos', 'demo.db')
    : resolve(process.cwd(), outputArg)
  const displayPath = outputArg ?? 'public/ejemplos/demo.db'
  const examples = exampleProjects()

  const db = await openDatabase(null, locateWasm)
  let bytes
  try {
    let activeId = null
    for (const example of examples) {
      const record = db.createProject({
        name: example.name,
        payload: example.payload,
        projectInfo: example.projectInfo,
        documentationSnapshot: null,
      })
      if (example.slug === ACTIVE_EXAMPLE_SLUG) activeId = record.id
    }
    if (activeId == null) throw new Error('No se encontró el proyecto de ejemplo activo esperado.')
    if (!db.setActiveProject(activeId)) throw new Error('No se pudo activar el proyecto de ejemplo.')
    db.setMeta(EXAMPLES_OFFERED_META_KEY, '1')
    bytes = db.exportBytes()
  } finally {
    db.close()
  }

  const validation = await validateDatabaseFile(bytes, locateWasm)
  if (!validation.ok) throw new Error(validation.error)

  mkdirSync(dirname(target), { recursive: true })
  writeFileSync(target, bytes)
  console.log(`[build-example-db] Base de ejemplos generada en ${displayPath} (${examples.length} proyectos de ejemplo).`)
}

try {
  await main()
} catch (error) {
  const detail = error instanceof Error ? error.message : String(error)
  console.error(`[build-example-db] No se pudo generar la base de ejemplos: ${detail}`)
  process.exit(1)
}
