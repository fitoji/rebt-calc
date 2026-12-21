import assert from 'node:assert/strict'
import test from 'node:test'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  openDatabase,
  validateDatabaseFile,
} from '../lib/projects-db.ts'
import { exampleProjects } from '../lib/project-examples.ts'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const locateWasm = () => path.join(root, 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm')

const EXAMPLE_NAMES = [
  'Vivienda unifamiliar aislada',
  'Edificio Colón 24 · 11 viviendas',
  'Comunidad Rambla Nova · garaje + IRVE',
  'Nave industrial Polígon Nord · 6 locales',
]
const ACTIVE_EXAMPLE_NAME = 'Edificio Colón 24 · 11 viviendas'

test('scripts/build-example-db.mjs genera una base válida con los cuatro ejemplos, el #2 activo y la bandera', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'electrocalc-example-db-'))
  try {
    const target = path.join(dir, 'demo.db')
    const stdout = execFileSync(process.execPath, ['scripts/build-example-db.mjs', target], {
      cwd: root,
      encoding: 'utf8',
    })

    assert.ok(stdout.includes(target), 'la salida nombra la ruta generada')
    assert.match(stdout, /4 proyectos/, 'la salida informa la cantidad de proyectos')

    const bytes = new Uint8Array(readFileSync(target))
    const validation = await validateDatabaseFile(bytes, locateWasm)
    assert.deepEqual(validation, { ok: true })

    const db = await openDatabase(bytes, locateWasm)
    try {
      assert.deepEqual(db.listProjects().map(project => project.name), EXAMPLE_NAMES)
      assert.deepEqual(db.listProjects().map(project => project.name), exampleProjects().map(example => example.name))
      assert.equal(db.getMeta('examples_offered'), '1')
      const activeId = db.getActiveProjectId()
      assert.ok(activeId, 'hay un proyecto activo')
      assert.equal(db.getProject(activeId)?.name, ACTIVE_EXAMPLE_NAME)
    } finally {
      db.close()
    }
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
