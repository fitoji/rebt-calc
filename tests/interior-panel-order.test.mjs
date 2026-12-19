import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = file => readFileSync(path.join(root, file), 'utf8')
const panel = read('components/interior-panel.tsx')
const settings = read('components/interior-panel-settings.tsx')
const circuits = read('components/interior-circuits-section.tsx')
const at = (source, text) => source.indexOf(text)

test('Cuadros ordena contratación, protecciones, canalización y circuitos', () => {
  const order = [
    'Contratación y medida',
    'Protección general',
    'Protección contra sobretensiones',
    'Canalización y conductores',
  ]
  for (let index = 1; index < order.length; index += 1) {
    assert.ok(at(settings, order[index - 1]) >= 0 && at(settings, order[index - 1]) < at(settings, order[index]), `${order[index - 1]} va antes de ${order[index]}`)
  }
  assert.match(circuits, /Circuitos de la vivienda ·/)
  assert.ok(at(panel, '<InteriorSettingsSections') < at(panel, '<InteriorCircuitsSection'), 'los circuitos van después de canalización')
})

test('la potencia contratada y su ICP quedan juntos y antes que el IGA', () => {
  assert.ok(at(settings, 'Potencia contratada') < at(settings, 'ICP · calibre de la potencia contratada'), 'el ICP acompaña a la potencia contratada')
  assert.ok(at(settings, 'ICP · calibre de la potencia contratada') < at(settings, 'Protección general'), 'contratación antes que protección general')
  assert.ok(at(settings, 'Protección general') < at(settings, 'IGA<TableButton'), 'el IGA vive en protección general')
})

test('sobretensiones es un bloque propio con su tipo condicionado', () => {
  assert.match(settings, /<PanelSection title="Protección contra sobretensiones">/)
  assert.match(settings, /\{inputs\.hasSurge && \(/)
  assert.match(settings, /id="interior-surge-type"/)
})
