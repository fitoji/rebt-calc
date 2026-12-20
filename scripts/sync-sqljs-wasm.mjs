// Copia el binario WASM de sql.js desde node_modules a public/ para servirlo
// desde el propio origen en lugar de una URL de CDN fija.
// Se ejecuta en postinstall y antes de dev/build (ver scripts en package.json).
import { copyFileSync, existsSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const source = join(root, 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm')
const publicDir = join(root, 'public')
const target = join(publicDir, 'sql-wasm.wasm')

if (!existsSync(source)) {
  console.error(
    `[sync-sqljs] No se encontró ${source}. Ejecutá "pnpm install" primero.`,
  )
  process.exit(1)
}

mkdirSync(publicDir, { recursive: true })
copyFileSync(source, target)
console.log('[sync-sqljs] public/sql-wasm.wasm sincronizado desde sql.js.')
