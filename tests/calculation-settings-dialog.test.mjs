import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dialog = readFileSync(path.join(root, 'components/calculation-settings-dialog.tsx'), 'utf8')

test('S3: el diálogo de parámetros es un Dialog controlado con su contrato accesible', () => {
  assert.match(dialog, /export function CalculationSettingsDialog\(\{ open, onOpenChange, settings, setSettings \}: CalculationSettingsDialogProps\)/)
  assert.match(dialog, /<Dialog open=\{open\} onOpenChange=\{onOpenChange\}>/)
  assert.match(dialog, /<DialogContent showCloseButton=\{false\}/)
  assert.match(dialog, /<DialogTitle id="settings-title"[^>]*>Parámetros de cálculo<\/DialogTitle>/)
  assert.match(dialog, /<DialogDescription id="settings-description"[^>]*>Ajusta los valores utilizados en las previsiones\. Los cambios se guardan en este navegador\.<\/DialogDescription>/)
  assert.match(dialog, /<DialogClose render=\{<Button type="button" variant="ghost" size="icon-sm" aria-label="Cerrar parámetros de cálculo" \/>\}/)
  assert.match(dialog, /className="w-full h-auto gap-2 rounded-control px-4 py-3 font-semibold sm:min-w-28" onClick=\{\(\) => onOpenChange\(false\)\}>Listo<\/Button>/)
})

test('el diálogo conserva las secciones y los campos de todos los parámetros', () => {
  for (const heading of [
    'Unidades de potencia',
    'Viviendas y suministros',
    'Locales, oficinas e industrias',
    'Garajes',
    'Leyendas de normativa',
    'Alumbrado de zonas comunes',
    'Coeficientes y equipos',
  ]) {
    assert.ok(dialog.includes(heading), `la sección «${heading}» sigue en el diálogo`)
  }

  for (const label of [
    'Vivienda básica',
    'Vivienda elevada',
    'Comercial/oficina por superficie',
    'Comercial/oficina mínimo',
    'Industria por superficie',
    'Industria mínimo',
    'Ventilación forzada',
    'Ventilación natural',
    'Portal · incandescencia',
    'Portal · fluorescencia/LED',
    'Escalera · incandescencia',
    'Escalera · fluorescencia/LED',
    'Coeficiente lámparas de descarga',
    'Coeficiente de ascensores',
    'Coeficiente del motor mayor',
    'Potencia del cargador IRVE',
    'Conversión de CV',
  ]) {
    assert.ok(dialog.includes(`label="${label}"`), `el campo «${label}» conserva su rótulo`)
  }

  for (const key of [
    'basicHousingPower',
    'elevatedHousingPower',
    'localPowerPerM2',
    'minimumSupplyPower',
    'industrialPowerPerM2',
    'industrialMinimumSupplyPower',
    'forcedGaragePowerPerM2',
    'naturalGaragePowerPerM2',
    'portalLightPowerPerM2',
    'portalLightLedPowerPerM2',
    'stairLightPowerPerM2',
    'stairLightLedPowerPerM2',
    'dischargeLampCoefficient',
    'elevatorCoefficient',
    'motorCoefficient',
    'evChargerPower',
    'cvToWatts',
  ]) {
    assert.ok(dialog.includes(`updateSetting('${key}'`), `${key} sigue escribiendo los parámetros`)
  }
})

test('la unidad de potencia se valida y los campos de potencia usan storePower', () => {
  assert.match(dialog, /items=\{\[\{ value: 'W', label: 'Vatios \(W\)' \}, \{ value: 'kW', label: 'Kilovatios \(kW\)' \}\]\}/)
  assert.match(dialog, /onChange=\{value => \{ if \(isPowerUnit\(value\)\) setSettings\(current => \(\{ \.\.\.current, powerUnit: value \}\)\) \}\}/)
  assert.match(dialog, /storePower\(value, powerUnit\)/, 'los campos de potencia guardan en vatios')
  assert.match(dialog, /Number\.isFinite\(value\) \? value : 0/, 'un valor no finito vuelve a cero')
})

test('las leyendas de normativa conservan su interruptor y su ayuda', () => {
  assert.match(dialog, /<Checkbox checked=\{settings\.showSourceNotes\} id="source-notes-toggle"/)
  assert.match(dialog, /onCheckedChange=\{checked => setSettings\(current => \(\{ \.\.\.current, showSourceNotes: checked \}\)\)\}/)
  assert.match(dialog, /aria-describedby="source-notes-help"/)
  assert.match(dialog, /<span id="source-notes-help"[^>]*>Muestra el apartado del BOE del que sale cada cálculo\. Desactivalo si preferís una vista más limpia\.<\/span>/)
  assert.ok(dialog.includes('Leyendas en el pie de cada card'))
})

test('restaurar usa los valores de fábrica compartidos y el diálogo no toca el almacenamiento', () => {
  assert.match(dialog, /import \{ DEFAULT_CALCULATION_SETTINGS, type CalculationSettings \} from '\.\.\/lib\/calculation-settings\.ts'/)
  assert.match(dialog, /onClick=\{\(\) => setSettings\(DEFAULT_CALCULATION_SETTINGS\)\}><RotateCcw data-icon="inline-start" \/> Restaurar valores predeterminados<\/Button>/)
  assert.doesNotMatch(dialog, /localStorage|calculator-storage/, 'el diálogo sólo entrega el cambio al componente')
})

test('ChoiceSelect conserva el wrapper tipado y el trigger accesible', () => {
  assert.match(dialog, /export function ChoiceSelect\(\{ id, className, value, onChange, items, label \}/)
  assert.match(dialog, /onValueChange=\{next => onChange\(next == null \? value : String\(next\)\)\}/)
  assert.match(dialog, /<SelectTrigger id=\{id\} aria-label=\{label\} className=\{className\}>/)
})
