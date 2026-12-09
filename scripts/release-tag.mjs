#!/usr/bin/env node
/**
 * Crea el tag de release que los commits describen.
 *
 * Sin `--apply` sólo informa qué haría: es el modo por defecto para poder correrlo
 * a mano sin miedo. Con `--apply` crea el tag anotado y lo empuja.
 *
 * No escribe `package.json` ni el lockfile a propósito: un commit automático en
 * cada merge a `main` genera conflictos en las ramas abiertas, y fueron el
 * `package.json` y `pnpm-lock.yaml` los que ya rompieron un CI acá.
 *
 * Uso:
 *   node scripts/release-tag.mjs            # informa
 *   node scripts/release-tag.mjs --apply    # taggea y empuja
 */
import { execFileSync } from 'node:child_process'
import { nextVersion } from '../lib/release-version.mjs'

/** @param {string[]} args */
function git(args) {
  return execFileSync('git', args, { encoding: 'utf8' }).trim()
}

const apply = process.argv.includes('--apply')

const tags = git(['tag', '--list', 'v*', '--sort=-v:refname'])
  .split('\n')
  .map(line => line.trim())
  .filter(Boolean)
const lastTag = tags[0] ?? null

// `%x00` separa commits: el mensaje puede tener saltos de línea.
const raw = git(['log', lastTag == null ? 'HEAD' : `${lastTag}..HEAD`, '--pretty=%B%x00'])
const commits = raw.split('\0').map(entry => entry.trim()).filter(Boolean)

const result = nextVersion({
  lastVersion: lastTag == null ? '0.0.0' : lastTag.replace(/^v/, ''),
  commits,
})

if (result == null) {
  console.log(`Sin cambios que merezcan release desde ${lastTag ?? 'el inicio'}.`)
  process.exit(0)
}

const tag = `v${result.version}`
if (!apply) {
  console.log(`Próximo tag: ${tag} (${result.bump}, desde ${lastTag ?? 'el inicio'})`)
  process.exit(0)
}

const existing = git(['tag', '--list', tag])
if (existing === tag) {
  console.log(`El tag ${tag} ya existe: nada que hacer.`)
  process.exit(0)
}

git(['tag', '-a', tag, '-m', `Release ${tag}`])
git(['push', 'origin', tag])
console.log(`Tag ${tag} creado y empujado.`)
