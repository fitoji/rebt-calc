import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildUnifilarScene, unifilarIssueCounts } from '../lib/unifilar.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const diagram = readFileSync(path.join(root, 'components/unifilar-diagram.tsx'), 'utf8')
const sizing = readFileSync(path.join(root, 'lib/line-sizing.mjs'), 'utf8')

const lga = {
  powerW: 70_000,
  voltageV: 400,
  lengthM: 20,
  cosPhi: 0.9,
  protectionA: 125,
  result: { effectiveSection: 95, protection: 160, ok: true },
}

const derivation = (id, issues = []) => ({
  id,
  kind: 'dwelling',
  label: `Vivienda ${id}`,
  powerW: 9_200,
  voltageV: 230,
  lengthM: 15,
  cosPhi: 0.9,
  protectionA: 40,
  system: 'single-phase',
  interior: { circuits: 5, contractedPowerW: 9_200, hasSurge: false, differentials: 1 },
  result: { effectiveSection: 10, protection: 40, ok: issues.length === 0, issues },
})

const scene = (...derivations) => buildUnifilarScene({ lga, derivations })

/** Un aviso tal como lo emite el motor de líneas, ya con su elemento. */
const warning = (elementId, code = 'DROP-ABOVE-LIMIT') => ({
  code,
  message: 'La caída de tensión supera el límite.',
  elementId,
})

test('un aviso sin elemento no se pinta en ningún nodo', () => {
  const counts = unifilarIssueCounts(scene(derivation('a')), [{ code: 'X', message: 'sin elemento' }])
  assert.deepEqual(counts, {}, 'sin elementId no hay nodo al que culpar')
})

test('el aviso de la LGA cae en la acometida', () => {
  const counts = unifilarIssueCounts(scene(derivation('a')), [warning('origin'), warning('origin', 'OTRO')])
  assert.deepEqual(counts, { origin: 2 })
})

test('el aviso de una derivación cae en su protección y en su receptor', () => {
  const counts = unifilarIssueCounts(scene(derivation('a'), derivation('b')), [warning('b')])
  assert.deepEqual(counts, { 'protection:b': 1, 'load:b': 1 }, 'los dos nodos de la derivación b, y solo esos')
})

test('varios avisos del mismo elemento se cuentan juntos', () => {
  const counts = unifilarIssueCounts(scene(derivation('a')), [warning('a'), warning('a', 'OTRO')])
  assert.equal(counts['protection:a'], 2)
  assert.equal(counts['load:a'], 2)
})

test('un elemento que no está en la escena se ignora', () => {
  const counts = unifilarIssueCounts(scene(derivation('a')), [warning('fantasma')])
  assert.deepEqual(counts, {}, 'un aviso huérfano no inventa un nodo')
})

test('el motor de líneas pone el elemento en cada aviso', () => {
  assert.match(sizing, /elementId: input\.elementId/, 'el aviso hereda el elemento de la línea')
  const state = readFileSync(path.join(root, 'lib/line-state.mjs'), 'utf8')
  assert.match(state, /elementId: role === 'lga' \? 'origin' : state\.id/, 'la LGA es el origen y la DI se identifica con su id')
})

test('la lámina pinta el aviso sobre el nodo y lo dice en su nombre', () => {
  assert.match(diagram, /unifilarIssueCounts\(/, 'la cuenta sale de la función pura')
  assert.match(diagram, /aria-label=\{nameFor\(node\)\}/, 'el control conserva su nombre accesible')
  assert.match(diagram, /aviso/, 'el nombre accesible y la marca hablan de avisos')
  assert.match(diagram, /<circle/, 'la marca es visible, no solo texto')
})
