import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = file => readFileSync(path.join(root, file), 'utf8')

const calc = read('components/load-calculator.tsx')
const panel = read('components/administrative-panel.tsx')
const projectDialog = read('components/project-info-dialog.tsx')
const elec3 = read('components/elec3-preview.tsx')
const elec2 = read('components/elec2-preview.tsx')
const elec2Sheet = read('components/elec2-sheet.tsx')

test('S5: el panel administrativo usa el helper compartido, muestra el error y limpia el input', () => {
  assert.match(panel, /import \{ readLogoFile \} from '@\/lib\/logo-file\.ts'/)
  assert.match(panel, /const result = await readLogoFile\(file\)/)
  assert.match(panel, /setLogoError\(result\.error\)/)
  assert.match(panel, /input\.value = ''/, 'el input se limpia para reelegir el mismo archivo')
  assert.match(panel, /<p role="alert"[^>]*>\{logoError\}<\/p>/, 'el error se anuncia junto al control')
  assert.doesNotMatch(panel, /new FileReader\(\)/, 'la lectura vive en el helper')
})

test('S5: el diálogo del membrete usa el mismo helper, muestra el error y limpia el input', () => {
  assert.match(projectDialog, /import \{ readLogoFile \} from '@\/lib\/logo-file\.ts'/)
  assert.match(projectDialog, /const result = await readLogoFile\(file\)/)
  assert.match(projectDialog, /setLogoError\(result\.error\)/)
  assert.match(projectDialog, /input\.value = ''/)
  assert.match(projectDialog, /<p role="alert"[^>]*>\{logoError\}<\/p>/)
  assert.doesNotMatch(projectDialog, /new FileReader\(\)/)
})

test('S2: el diálogo ELEC-3 recibe el logo y muestra el toggle solo si hay logo', () => {
  assert.match(elec3, /logo\?: string \| null/)
  assert.match(elec3, /const \[includeLogo, setIncludeLogo\] = useState\(true\)/, 'por defecto incluido')
  assert.match(elec3, /const hasLogo = logoData != null/)
  assert.match(elec3, /\{hasLogo && \(/, 'sin logo el botón no se muestra')
  assert.match(elec3, /aria-pressed=\{includeLogo\}/)
  assert.match(elec3, /Incluir logo/)
  assert.match(elec3, /bg-control-hover text-ink/, 'el toggle activo usa el mismo tratamiento que los demás')
})

test('S3: la vista ELEC-3 muestra el logo cuando está incluido y lo apaga con el toggle', () => {
  assert.match(elec3, /const activeLogo = hasLogo && includeLogo \? logoData : null/)
  assert.match(elec3, /\{activeLogo && <img src=\{activeLogo\} alt="Logo de la empresa instaladora"/)
})

test('S2: el diálogo ELEC-2 recibe el logo y muestra el toggle solo si hay logo', () => {
  assert.match(elec2, /logo\?: string \| null/)
  assert.match(elec2, /const \[includeLogo, setIncludeLogo\] = useState\(true\)/)
  assert.match(elec2, /const hasLogo = logoData != null/)
  assert.match(elec2, /\{hasLogo && \(/, 'sin logo el botón no se muestra')
  assert.match(elec2, /aria-label="Incluir logo"/)
  assert.match(elec2, /aria-pressed=\{includeLogo\}/)
  assert.match(elec2, /bg-control-hover text-ink/)
})

test('S4: la lámina ELEC-2 dibuja el logo dentro del cajetín y solo cuando se pasa', () => {
  assert.match(elec2, /const activeLogo = hasLogo && includeLogo \? logoData : null/)
  assert.match(elec2, /<Elec2Sheet sheet=\{sheet\} fontScale=\{fontScale\} logo=\{logo\} \/>/)

  assert.match(elec2Sheet, /logo\?: string \| null/)
  assert.match(elec2Sheet, /\{logo && \(/, 'sin logo o con el toggle apagado no se dibuja nada')
  assert.match(elec2Sheet, /<image/)
  assert.match(elec2Sheet, /href=\{logo\}/)
  assert.match(elec2Sheet, /preserveAspectRatio="xMidYMid meet"/)
  assert.match(elec2Sheet, /public\/elec2_esquema_unifilar_v3\.svg/, 'la coordenada cita la evidencia de la plantilla')

  const box = elec2Sheet.match(/const ELEC2_LOGO_BOX = \{ x: (\d+), y: (\d+), width: (\d+), height: (\d+) \}/)
  assert.ok(box, 'la caja del logo es una constante explícita')
  const [x, y, width, height] = box.slice(1).map(Number)
  // Columna derecha del cajetín: x 1180..1615,5; y 1828,6..2127.
  assert.ok(x >= 1180, 'arranca dentro de la columna derecha del cajetín')
  assert.ok(x + width <= 1615.5, 'termina antes del borde derecho del cajetín')
  assert.ok(y >= 1828.6, 'arranca debajo de la banda de sellos')
  assert.ok(y + height <= 2127, 'termina encima de la banda de fecha y firma')
})

test('S4: el PDF de ELEC-2 hereda el logo al serializar la capa del dibujo', () => {
  assert.ok(elec2.includes('const markup = template.replace(/<\\/svg>\\s*$/, `${overlay.innerHTML}</svg>`'))
  assert.match(elec2, /no se dibuja otra vez sobre el canvas/, 'un solo mecanismo: la imagen viaja en la capa serializada')
})

test('S2: la calculadora pasa el logo del proyecto a los dos diálogos', () => {
  const mountAt = calc.indexOf('<LoadCalculatorDialogs')
  const mountTag = calc.slice(mountAt, calc.indexOf('/>', mountAt))
  assert.match(mountTag, /projectInfo=\{projectInfo\}/, 'los diálogos reciben el ProjectInfo vivo')
  assert.match(calc, /projectInfo: ProjectInfo/, 'LoadCalculatorDialogs declara la prop')

  for (const name of ['Elec3PreviewDialog', 'Elec2PreviewDialog']) {
    const start = calc.indexOf(`<${name}`)
    const tag = calc.slice(start, calc.indexOf('/>', start))
    assert.match(tag, /logo=\{projectInfo\.logo\}/, `${name} recibe projectInfo.logo`)
  }
})
