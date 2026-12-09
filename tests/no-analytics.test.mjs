import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = p => readFileSync(path.join(root, p), 'utf8')

test('producción no carga analítica: los datos del proyecto no salen del dispositivo', () => {
  const layout = read('app/layout.tsx')
  assert.doesNotMatch(layout, /@vercel\/analytics/, 'el layout no importa la analítica')
  assert.doesNotMatch(layout, /<Analytics/, 'ni la monta en producción')

  const manifest = JSON.parse(read('package.json'))
  const declared = { ...manifest.dependencies, ...manifest.devDependencies }
  assert.equal(declared['@vercel/analytics'], undefined, 'la dependencia deja de estar declarada')
})

test('la promesa de privacidad de PRODUCT.md no la contradice el código', () => {
  const product = read('PRODUCT.md')
  assert.match(product, /No analytics|No telemetry|sin analítica/i, 'PRODUCT.md declara la ausencia de analítica')
})
