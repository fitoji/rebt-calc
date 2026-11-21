import assert from 'node:assert/strict'
import test from 'node:test'
import { collectProjectWarnings } from '../lib/project-warnings.mjs'

test('reúne los avisos de todos los módulos en orden', () => {
  assert.deepEqual(collectProjectWarnings({
    projectWarnings: ['Sin derivaciones.'],
    housingWarnings: ['Vivienda 2: superficie.'],
    meterProblems: ['Interruptor insuficiente.'],
    lineProblems: ['Caída superior al límite.'],
  }), [
    'Sin derivaciones.',
    'Vivienda 2: superficie.',
    'Interruptor insuficiente.',
    'Caída superior al límite.',
  ])
})

test('un aviso repetido cuenta una sola vez, aunque venga de módulos distintos', () => {
  assert.deepEqual(collectProjectWarnings({
    projectWarnings: ['Protección baja.'],
    meterProblems: ['Protección baja. '],
    lineProblems: ['Protección baja.', 'Otro aviso.'],
  }), ['Protección baja.', 'Otro aviso.'])
})

test('ignora fuentes ausentes, valores no textuales y textos vacíos', () => {
  assert.deepEqual(collectProjectWarnings(), [])
  assert.deepEqual(collectProjectWarnings({
    projectWarnings: null,
    housingWarnings: [null, undefined, '', '   ', 42],
    meterProblems: 'no es una lista',
    lineProblems: ['  Aviso con espacios.  '],
  }), ['Aviso con espacios.'])
})

test('no modifica las listas que recibe', () => {
  const projectWarnings = ['Uno.']
  const lineProblems = ['Dos.']
  const result = collectProjectWarnings({ projectWarnings, lineProblems })
  assert.deepEqual(projectWarnings, ['Uno.'])
  assert.deepEqual(lineProblems, ['Dos.'])
  assert.notEqual(result, projectWarnings)
})
