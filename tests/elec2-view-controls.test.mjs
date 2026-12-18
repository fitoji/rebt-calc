import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = file => readFileSync(path.join(root, file), 'utf8')
const preview = read('components/elec2-preview.tsx')

test('el diálogo ELEC-2 tiene estado de rotación y de cajetín oculto', () => {
  assert.match(preview, /const \[rotated, setRotated\] = useState\(false\)/)
  assert.match(preview, /const \[hideCajetin, setHideCajetin\] = useState\(false\)/)
})

test('los dos botones viven al lado del zoom de texto', () => {
  const zoomAt = preview.indexOf('Aumentar el tamaño de las letras')
  const rotateAt = preview.indexOf('aria-label="Rotar el esquema 90 grados"')
  const hideAt = preview.indexOf('aria-label="Ocultar el cajetín del impreso"')
  const realSizeAt = preview.indexOf("'Ver a tamaño real'")
  assert.ok(zoomAt > 0 && rotateAt > zoomAt, 'el botón de rotar va después del zoom')
  assert.ok(hideAt > rotateAt, 'el de cajetín va a su lado')
  assert.ok(realSizeAt > hideAt, 'y antes del tamaño real')
  assert.match(preview, /aria-pressed=\{rotated\}/)
  assert.match(preview, /aria-pressed=\{hideCajetin\}/)
  assert.match(preview, /<RotateCw aria-hidden="true"/)
  assert.match(preview, /<PanelBottomClose aria-hidden="true"/)
})

test('rotar 90° gira la lámina con su proporción intercambiada', () => {
  assert.match(preview, /const ELEC2_SHEET_ASPECT = '1628 \/ 2323'/)
  assert.match(preview, /const ELEC2_ROTATED_WIDTH = '70\.0818%'/)
  assert.match(preview, /rotate\(90deg\)/)
  assert.match(preview, /width: fullSize \? \(hideCajetin \? 1759\.5 : 2323\) : '100%'/)
  assert.match(preview, /aspectRatio: hideCajetin \? '1759\.5 \/ 1628' : '2323 \/ 1628'/)
})

test('ocultar el cajetín recorta al diagrama en la vista', () => {
  assert.match(preview, /const ELEC2_DIAGRAM_ASPECT = '1628 \/ 1759\.5'/)
  assert.match(preview, /const ELEC2_ROTATED_DIAGRAM_WIDTH = '92\.526%'/)
  assert.match(preview, /hideCajetin && 'overflow-hidden'/)
  assert.match(preview, /aspectRatio: hideCajetin \? ELEC2_DIAGRAM_ASPECT : ELEC2_SHEET_ASPECT/)
  assert.match(preview, /querySelector\('#elec2-sheet-layer'\)/)
})

test('el PDF respeta la rotación y el cajetín oculto como la vista', () => {
  const start = preview.indexOf('const downloadPdf = async')
  const block = preview.slice(start, preview.indexOf('return (', start))
  assert.ok(start > 0, 'existe downloadPdf')

  assert.match(preview, /const ELEC2_DIAGRAM_HEIGHT = 1759\.5/)
  assert.match(block, /const full = window\.document\.createElement\('canvas'\)/)
  assert.match(block, /hideCajetin \? Math\.round\(ELEC2_DIAGRAM_HEIGHT \* scale\) : full\.height/)
  assert.match(block, /if \(rotated\)/, 'el PDF gira la hoja')
  assert.match(block, /rotate\(Math\.PI \/ 2\)/)
  assert.match(block, /const landscape = output\.width > output\.height/)
  assert.match(block, /orientation: landscape \? 'landscape' : 'portrait'/)
  assert.match(block, /output\.toDataURL\('image\/png'\), 'PNG'/)
})
