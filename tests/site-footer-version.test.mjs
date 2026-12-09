import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = p => readFileSync(path.join(root, p), 'utf8')

test('la versión del pie sale de package.json, sin copiarse a mano', () => {
  const footer = read('components/site-footer.tsx')
  const { version } = JSON.parse(read('package.json'))

  assert.match(footer, /import \{ version \} from '\.\.\/package\.json'/, 'el pie lee la versión del manifiesto')
  assert.match(footer, /\{version\}/, 'y la imprime')
  // El valor concreto no puede estar escrito: sería el número que envejece solo.
  assert.ok(!footer.includes(version), `la versión ${version} no aparece escrita a mano`)
})

test('package.json declara una versión semántica', () => {
  const pkg = JSON.parse(read('package.json'))
  assert.match(pkg.version, /^\d+\.\d+\.\d+(?:-[\w.]+)?$/, 'la versión es semver, que es lo que se lee en el pie')
})
