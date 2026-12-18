import assert from 'node:assert/strict'
import test from 'node:test'

// `lib/*.ts` se ejecutan con el type stripping de Node, sin transpilador: sólo
// funciona sin flags desde Node 22.18 (el CI usa node-version: 22).
test('el runner necesita Node 22.18 o superior para ejecutar los .ts', () => {
  const [major, minor] = process.versions.node.split('.').map(Number)
  const ok = major > 22 || (major === 22 && minor >= 18)
  assert.ok(
    ok,
    `Node >= 22.18 requerido (hay ${process.versions.node}): los lib/*.ts dependen del type stripping`,
  )
})
