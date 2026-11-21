import assert from 'node:assert/strict'
import test from 'node:test'
import { collectProjectIssues, issue } from '../lib/project-warnings.mjs'

test('reúne los avisos de todos los módulos en orden', () => {
  const project = issue({ code: 'A', message: 'Sin derivaciones.', source: 'ITC-BT-15' })
  const housing = issue({ code: 'B', message: 'Superficie.', source: 'ITC-BT-25' })
  const meter = issue({ code: 'C', message: 'Interruptor insuficiente.', source: 'ITC-BT-16' })
  const line = issue({ code: 'D', message: 'Caída superior al límite.', source: 'ITC-BT-14' })

  assert.deepEqual(collectProjectIssues({
    projectIssues: [project],
    housingIssues: [housing],
    meterIssues: [meter],
    lineIssues: [line],
  }), [project, housing, meter, line])
})

test('los avisos estructurados se deduplican por código y asunto, no por texto', () => {
  const first = issue({ code: 'SWITCH-RATING', message: 'El interruptor debe ser de 160 A.', source: 'ITC-BT-16', targetTab: 'lga' })
  const second = issue({ code: 'SWITCH-RATING', message: 'El interruptor debe ser de 250 A.', source: 'ITC-BT-16', targetTab: 'lga' })
  const otherSubject = issue({ code: 'SWITCH-RATING', message: 'El interruptor debe ser de 160 A.', source: 'ITC-BT-16', targetTab: 'lga', subject: 'Vivienda 2' })

  assert.deepEqual(collectProjectIssues({ meterIssues: [first, second, otherSubject] }), [first, otherSubject])
})

test('los avisos estructurados conservan gravedad, origen y destino', () => {
  const found = collectProjectIssues({
    projectIssues: [issue({ code: 'NO_DERIVATIONS', message: 'Sin derivaciones.', source: 'ITC-BT-15', targetTab: 'di', severity: 'error' })],
  })
  assert.equal(found.length, 1)
  assert.equal(found[0].severity, 'error')
  assert.equal(found[0].source, 'ITC-BT-15')
  assert.equal(found[0].targetTab, 'di')
})

test('los avisos estructurados ignoran entradas inválidas y no mutan las listas', () => {
  const valid = issue({ code: 'X', message: 'Aviso.', source: 'lib' })
  const original = [valid]
  assert.deepEqual(collectProjectIssues({ lineIssues: [null, undefined, {}, { code: 'Y' }, 'texto', ...original] }), [valid])
  assert.deepEqual(original, [valid])
})
