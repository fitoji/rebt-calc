import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { resolveAppVersion } from '../lib/app-version.mjs'
import { nextVersion } from '../lib/release-version.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = p => readFileSync(path.join(root, p), 'utf8')

test('la versión del pie la resuelve el build y cae al manifiesto', () => {
  const footer = read('components/site-footer.tsx')
  const { version } = JSON.parse(read('package.json'))

  assert.match(footer, /process\.env\.NEXT_PUBLIC_APP_VERSION/, 'el pie usa la versión que publica el build')
  assert.match(footer, /import \{ version \} from '\.\.\/package\.json'/, 'y el manifiesto queda como respaldo')
  assert.match(footer, /\{appVersion\}/, 'imprime el valor resuelto')
  // El valor concreto no puede estar escrito: sería el número que envejece solo.
  assert.ok(!footer.includes(version), `la versión ${version} no aparece escrita a mano`)
})

test('el build deriva la versión del tag de git', () => {
  const config = read('next.config.mjs')

  assert.match(config, /resolveAppVersion\(\{/, 'la resolución vive en lib/app-version.mjs')
  assert.match(config, /'describe', '--tags', '--always', '--dirty'/, 'un tag marca el release exacto')
  assert.match(config, /NEXT_PUBLIC_APP_VERSION: appVersion/, 'y se publica al bundle')
})

test('el manifiesto declara una versión semántica', () => {
  const pkg = JSON.parse(read('package.json'))
  assert.match(pkg.version, /^\d+\.\d+\.\d+(?:-[\w.]+)?$/, 'la versión es semver, que es lo que se lee en el pie')
})

test('la versión mostrada prefiere el tag y nunca queda vacía', () => {
  assert.equal(resolveAppVersion({ describe: 'v0.2.0', packageVersion: '0.1.0' }), 'v0.2.0')
  assert.equal(resolveAppVersion({ describe: 'v0.2.0-3-gabc1234', packageVersion: '0.1.0' }), 'v0.2.0-3-gabc1234')
  assert.equal(resolveAppVersion({ describe: '0.2.0', packageVersion: '0.1.0' }), 'v0.2.0', 'sin la v se agrega')
  assert.equal(resolveAppVersion({ describe: 'v0.2.0-dirty', packageVersion: '0.1.0' }), 'v0.2.0-dirty')
})

test('sin tags, la versión base lleva el commit del build', () => {
  assert.equal(resolveAppVersion({ describe: 'abc1234', packageVersion: '0.1.0' }), 'v0.1.0+abc1234')
  assert.equal(resolveAppVersion({ describe: '', packageVersion: '0.1.0', commitSha: 'deadbeefcafe' }), 'v0.1.0+deadbee')
  assert.equal(resolveAppVersion({ describe: '', packageVersion: '0.1.0' }), 'v0.1.0', 'nunca devuelve «vundefined»')
})

test('sólo publican los commits que cambian el producto', () => {
  assert.equal(nextVersion({ lastVersion: '0.1.0', commits: [] }), null)
  assert.equal(nextVersion({ lastVersion: '0.1.0', commits: ['docs(readme): typos'] }), null)
  assert.equal(nextVersion({ lastVersion: '0.1.0', commits: ['chore(deps): bump'] }), null)
  assert.equal(nextVersion({ lastVersion: '0.1.0', commits: ['Merge pull request #17 from fitoji/feat/x'] }), null)
  assert.equal(nextVersion({ lastVersion: '0.1.0', commits: ['un mensaje sin tipo'] }), null)
})

test('fix sube patch, feat sube minor y breaking sube major', () => {
  assert.deepEqual(nextVersion({ lastVersion: '0.1.0', commits: ['fix(irve): sin plazas no hay previsión'] }), { version: '0.1.1', bump: 'patch' })
  assert.deepEqual(nextVersion({ lastVersion: '0.1.1', commits: ['feat(unifilar): escena'] }), { version: '0.2.0', bump: 'minor' })
  assert.deepEqual(nextVersion({ lastVersion: '1.2.3', commits: ['feat(api)!: cambia el contrato'] }), { version: '2.0.0', bump: 'major' })
  assert.deepEqual(
    nextVersion({ lastVersion: '1.2.3', commits: ['fix(core): algo\n\nBREAKING CHANGE: cambia la firma'] }),
    { version: '2.0.0', bump: 'major' },
    'el breaking se puede declarar en el cuerpo',
  )
})

test('en 0.x un breaking sube minor, no major', () => {
  assert.deepEqual(
    nextVersion({ lastVersion: '0.1.0', commits: ['feat(api)!: todavía no hay contrato estable'] }),
    { version: '0.2.0', bump: 'minor' },
  )
})

test('gana el salto más fuerte del conjunto', () => {
  assert.deepEqual(
    nextVersion({ lastVersion: '0.3.4', commits: ['fix(a): uno', 'feat(b): dos', 'fix(c): tres'] }),
    { version: '0.4.0', bump: 'minor' },
  )
})
