import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dialog = readFileSync(path.join(root, 'components/project-info-dialog.tsx'), 'utf8')

test('S3: el diálogo del membrete es un Dialog controlado con su contrato accesible', () => {
  assert.match(dialog, /export function ProjectInfoDialog\(\{ open, onOpenChange, projectInfo, onChange \}: ProjectInfoDialogProps\)/)
  assert.match(dialog, /<Dialog open=\{open\} onOpenChange=\{onOpenChange\}>/)
  assert.match(dialog, /<DialogContent showCloseButton=\{false\}/)
  assert.match(dialog, /<DialogTitle id="project-info-title"[^>]*>Datos de la memoria técnica<\/DialogTitle>/)
  assert.match(dialog, /<DialogDescription className="mt-1 text-sm text-ink-faint">Estos datos aparecerán en la cabecera del PDF y en la hoja 2 del ELEC-3, y se guardan en este navegador\.<\/DialogDescription>/)
  assert.match(dialog, /<DialogClose render=\{<Button type="button" variant="ghost" size="icon-sm" aria-label="Cerrar diálogo" \/>\}/)
})

test('S7: monta el mismo editor del panel administrativo, no una copia', () => {
  assert.match(dialog, /<InstallerFields info=\{projectInfo\} onChange=\{onChange\} \/>/)
  assert.match(dialog, /<ProjectDataFields info=\{projectInfo\} onChange=\{onChange\} \/>/)
  for (const key of ['companyName', 'phone', 'workAddress']) {
    assert.doesNotMatch(dialog, new RegExp(`updateProjectInfo\\('${key}'`), `${key} no se vuelve a escribir a mano`)
  }
  assert.doesNotMatch(dialog, /<TextField\b/, 'los campos siguen declarados una sola vez en el panel')
})

test('S2: ProjectInfo declara floors como texto opcional para el croquis', () => {
  assert.match(dialog, /floors\?: string/, 'el número de plantas es texto opcional como addressCity')
})

test('S5: el logo acepta imágenes, valida el helper compartido, se previsualiza y se puede quitar', () => {
  assert.match(dialog, /import \{ readLogoFile \} from '@\/lib\/logo-file\.ts'/)
  assert.match(dialog, /<Input className="w-full" type="file" accept="image\/png,image\/jpeg,image\/webp" onChange=\{handleLogo\} \/>/)
  assert.match(dialog, /const result = await readLogoFile\(file\)/)
  assert.match(dialog, /setLogoError\(result\.error\)/)
  assert.match(dialog, /input\.value = ''/)
  assert.match(dialog, /<p role="alert"[^>]*>\{logoError\}<\/p>/)
  assert.match(dialog, /<img src=\{projectInfo\.logo\} alt="Vista previa del logo"/)
  assert.match(dialog, /onClick=\{\(\) => onChange\('logo', ''\)\}><Trash2 data-icon="inline-start" \/> Quitar logo<\/Button>/)
})

test('las acciones del diálogo cierran y no persisten por su cuenta', () => {
  assert.match(dialog, /onClick=\{\(\) => onOpenChange\(false\)\}>Cerrar<\/Button>/)
  assert.match(dialog, /onClick=\{\(\) => onOpenChange\(false\)\}><Check data-icon="inline-start" \/> Guardar datos<\/Button>/)
  assert.match(dialog, /className="w-full h-auto gap-2 rounded-control px-4 py-3 font-semibold sm:w-auto" onClick=\{\(\) => onOpenChange\(false\)\}>Cerrar<\/Button>/)
  assert.doesNotMatch(dialog, /localStorage|calculator-storage/, 'el diálogo sólo entrega el cambio al componente')
})
