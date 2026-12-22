import assert from 'node:assert/strict'
import test from 'node:test'
import {
  PROJECT_SORT_STORAGE_KEY,
  normalizeProjectSort,
  sortProjects,
} from '../lib/proyectos-sort.ts'

/** Proyecto mínimo: sólo los campos que usa el orden. */
const project = (overrides) => ({
  id: 'p',
  name: 'Proyecto',
  createdAt: 0,
  updatedAt: 0,
  schemaVersion: 1,
  position: 0,
  active: false,
  titular: '',
  emplazamiento: '',
  derivations: 0,
  croquis: {},
  ...overrides,
})

const ids = list => list.map(item => item.id)

test('la clave de storage es la acordada', () => {
  assert.equal(PROJECT_SORT_STORAGE_KEY, 'electrocalc-proyectos-sort')
})

test('recent ordena por updatedAt descendente', () => {
  const list = [
    project({ id: 'viejo', updatedAt: 100 }),
    project({ id: 'nuevo', updatedAt: 300 }),
    project({ id: 'medio', updatedAt: 200 }),
  ]
  assert.deepEqual(ids(sortProjects(list, 'recent')), ['nuevo', 'medio', 'viejo'])
})

test('oldest ordena por updatedAt ascendente', () => {
  const list = [
    project({ id: 'viejo', updatedAt: 100 }),
    project({ id: 'nuevo', updatedAt: 300 }),
    project({ id: 'medio', updatedAt: 200 }),
  ]
  assert.deepEqual(ids(sortProjects(list, 'oldest')), ['viejo', 'medio', 'nuevo'])
})

test('alpha ordena por nombre con numérico y sin distinguir acentos ni mayúsculas', () => {
  const list = [
    project({ id: 'proyecto-10', name: 'Proyecto 10' }),
    project({ id: 'avila', name: 'Ávila' }),
    project({ id: 'proyecto-2', name: 'Proyecto 2' }),
    project({ id: 'avila-minus', name: 'ávila' }),
  ]
  const sorted = sortProjects(list, 'alpha')
  assert.equal(sorted[0].name.toLowerCase(), 'ávila')
  assert.equal(sorted[1].name.toLowerCase(), 'ávila')
  assert.deepEqual(ids(sorted).slice(2), ['proyecto-2', 'proyecto-10'])
})

test('los empates se resuelven por position ascendente en los tres criterios', () => {
  const list = [
    project({ id: 'pos-2', name: 'Igual', updatedAt: 100, position: 2 }),
    project({ id: 'pos-0', name: 'Igual', updatedAt: 100, position: 0 }),
    project({ id: 'pos-1', name: 'Igual', updatedAt: 100, position: 1 }),
  ]
  for (const sort of ['recent', 'oldest', 'alpha']) {
    assert.deepEqual(ids(sortProjects(list, sort)), ['pos-0', 'pos-1', 'pos-2'], sort)
  }
})

test('si también empata position, desempata createdAt y luego id', () => {
  const list = [
    project({ id: 'b', name: 'Igual', updatedAt: 100, position: 0, createdAt: 50 }),
    project({ id: 'a', name: 'Igual', updatedAt: 100, position: 0, createdAt: 50 }),
    project({ id: 'c', name: 'Igual', updatedAt: 100, position: 0, createdAt: 10 }),
  ]
  for (const sort of ['recent', 'oldest', 'alpha']) {
    assert.deepEqual(ids(sortProjects(list, sort)), ['c', 'a', 'b'], sort)
  }
})

test('un valor desconocido o inválido cae en recent', () => {
  assert.equal(normalizeProjectSort('recent'), 'recent')
  assert.equal(normalizeProjectSort('oldest'), 'oldest')
  assert.equal(normalizeProjectSort('alpha'), 'alpha')
  assert.equal(normalizeProjectSort('desconocido'), 'recent')
  assert.equal(normalizeProjectSort(null), 'recent')
  assert.equal(normalizeProjectSort(undefined), 'recent')
  assert.equal(normalizeProjectSort(7), 'recent')
  assert.equal(normalizeProjectSort(''), 'recent')
})

test('lista vacía y de un elemento', () => {
  assert.deepEqual(sortProjects([], 'recent'), [])
  assert.deepEqual(sortProjects([], 'oldest'), [])
  assert.deepEqual(sortProjects([], 'alpha'), [])
  const solo = [project({ id: 'unico', updatedAt: 42 })]
  for (const sort of ['recent', 'oldest', 'alpha']) {
    assert.deepEqual(ids(sortProjects(solo, sort)), ['unico'], sort)
  }
})

test('no muta la lista recibida', () => {
  const list = [
    project({ id: 'viejo', updatedAt: 100 }),
    project({ id: 'nuevo', updatedAt: 300 }),
    project({ id: 'medio', updatedAt: 200 }),
  ]
  const snapshot = ids(list)
  const sorted = sortProjects(list, 'recent')
  assert.deepEqual(ids(list), snapshot)
  assert.notEqual(sorted, list)
})
