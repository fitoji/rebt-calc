import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

/**
 * Devuelve el CSS de la app tal como lo recibe Tailwind: `app/globals.css` con
 * cada `@import` local resuelto en su lugar. Los tests que leen el CSS como
 * texto no dependen de en qué archivo quedó cada bloque ni de su orden de carga.
 */
export function readAppCss() {
  return inline(path.join(root, 'app/globals.css'))
}

function inline(file) {
  const source = readFileSync(file, 'utf8')
  return source.replace(/@import\s+'(\.[^']+)';/g, (_match, target) => {
    const partial = path.resolve(path.dirname(file), target)
    return `/* ${path.relative(root, partial)} */\n${inline(partial)}`
  })
}
