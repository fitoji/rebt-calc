import assert from 'node:assert/strict'
import test from 'node:test'

import { fmt } from '../components/line-format.ts'

test('fmt formats numbers with Spanish separators and the requested decimals', () => {
  assert.equal(fmt(95316), '95.316')
  assert.equal(fmt(0.5), '1')
  assert.equal(fmt(1.5), '2')
  assert.equal(fmt(10.5, 1), '10,5')
  assert.equal(fmt(9.2, 2), '9,20')
  assert.equal(fmt(1234.567, 2), '1234,57')
})
