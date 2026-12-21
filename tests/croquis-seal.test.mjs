import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

// El sello de croquis del encabezado de cada tarjeta de proyecto (T10,
// artboard `design/proyectos-tab/05-sello-encabezado.html`). Como el resto de
// pines de marcado del repo, estos tests leen el fuente: Node no carga .tsx.

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = file => readFileSync(path.join(root, file), 'utf8')
const sealPath = 'components/croquis-seal.tsx'
const seal = () => read(sealPath)

test('el sello es un SVG compacto sólo con tokens --croquis-* y etiqueta accesible', () => {
  const source = seal()

  assert.doesNotMatch(source, /#[0-9a-f]{3,6}\b/i, 'sin colores hex en el componente')
  assert.doesNotMatch(source, /\brgb\(/i, 'sin rgb() en el componente')
  assert.doesNotMatch(source, /\boklch\(/i, 'sin oklch() en el componente')
  assert.match(source, /var\(--croquis-/, 'los colores salen de los tokens --croquis-*')

  assert.match(source, /role="img"/, 'el SVG se anuncia como imagen')
  assert.match(source, /aria-label=/, 'el SVG lleva etiqueta accesible en español')
  assert.match(source, /<title>/, 'el SVG lleva <title>')
  assert.match(source, /viewBox="0 0 120 84"/, 'el sello usa el viewBox del artboard')
  assert.match(source, /w-14/, 'la caja mide 56 px de ancho')
  assert.match(source, /aspect-\[120\/84\]/, 'la caja conserva la proporción 120/84')
  assert.match(source, /rounded-tab/, 'el marco usa el radio de token de la pestaña')

  assert.doesNotMatch(source, /<text\b/, 'sin texto dentro del SVG')
  assert.doesNotMatch(source, /1:100/, 'sin escala gráfica de plano')
  assert.match(source, /non-scaling-stroke/, 'trazos finos que no escalan con el viewBox')
})

test('el sello describe en español la silueta de cada caso', () => {
  const source = seal()

  for (const phrase of [
    'Croquis del proyecto:',
    'vivienda unifamiliar aislada',
    'cubierta a dos aguas',
    'viviendas adosadas',
    'edificio en bloque',
    'local en planta baja',
    'local comercial en planta baja, sin viviendas',
    'garaje subterráneo',
    'aparcamiento',
    'poste de recarga de vehículo eléctrico',
    'sin datos del edificio todavía',
  ]) {
    assert.ok(source.includes(phrase), `la etiqueta incluye «${phrase}»`)
  }
})

test('el sello dibuja siluetas distintas por tipología y elementos activos', () => {
  const source = seal()

  for (const branch of [
    /tipologia === 'edificio'/,
    /tipologia === 'adosada'/,
    /tipologia === 'aislada'/,
    /hasDwellingWindows/,
    /hasLocals/,
    /hasForcedGarage/,
    /hasSurfaceParking/,
    /hasEv/,
  ]) {
    assert.match(source, branch, `la silueta ramifica por ${branch}`)
  }

  for (const fn of ['croquisSealLabel', 'EdificioSeal', 'AdosadaSeal', 'AisladaSeal', 'ParkingCar', 'EvPost', 'GaragePit']) {
    assert.match(source, new RegExp(`function ${fn}\\(`), `${fn} existe`)
  }

  assert.match(source, /export function CroquisSeal/, 'el componente se exporta')
  assert.match(source, /spec: CroquisSpec/, 'el componente se tipa con CroquisSpec')
})
