import assert from 'node:assert/strict'
import test from 'node:test'
import { CONDUCTOR_COLORS } from '../lib/line-conductor-colors.ts'

test('every ITC-BT-19 conductor colour carries its name, swatch and panel tone', () => {
  assert.deepEqual(Object.keys(CONDUCTOR_COLORS), ['brown', 'black', 'grey', 'blue', 'greenYellow', 'red'])
  for (const [key, color] of Object.entries(CONDUCTOR_COLORS)) {
    assert.ok(color.name.length > 0, `${key} has a written name`)
    assert.ok(color.swatch.length > 0, `${key} has the physical cable swatch`)
    assert.ok(color.panel.length > 0, `${key} has a tone readable on the dark panel`)
  }
})
