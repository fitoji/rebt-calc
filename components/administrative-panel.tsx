'use client'

import { useRef, useState, type ChangeEvent } from 'react'
import { Trash2, Upload } from 'lucide-react'

import { readLogoFile } from '@/lib/logo-file.ts'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Accordion,
  AccordionHeader,
  AccordionItem,
  AccordionPanel,
  AccordionTrigger,
} from '@/components/ui/accordion'
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

/**
 * Datos administrativos del proyecto: la empresa instaladora y lo que la hoja 2
 * del ELEC-3 imprime igual para todas las instalaciones del edificio.
 *
 * La empresa instaladora es una sola (S7): no hay un bloque por vivienda ni un
 * segundo formulario para el membrete. Este archivo es el único editor de
 * `ProjectInfo`; el diálogo «Datos de la memoria técnica» del rail monta las
 * mismas piezas, así que un campo nuevo se declara una vez y aparece en los dos
 * sitios con el mismo guardado.
 *
 * Número, piso, puerta, superficie del local, resistencia de tierra y el titular
 * cuando difiere **no** están acá: son de cada instalación y viajan en su
 * derivación (S5); se editan en la card por vivienda de la pestaña Administrativos.
 * Tampoco se calcula nada: el panel es presentacional y
 * devuelve el cambio de un campo, igual que el resto de los paneles.
 */

/** Claves de `ProjectInfo` que este panel edita. El logo tiene su control en el diálogo. */
export type ProjectInfoField =
  | 'companyName'
  | 'companyNif'
  | 'companyAddress'
  | 'phone'
  | 'email'
  | 'installerNumber'
  | 'logo'
  | 'titularName'
  | 'uso'
  | 'workAddress'
  | 'addressCity'
  | 'addressPostalCode'
  | 'floors'
  | 'distributorName'
  | 'installType'

/** Los datos del proyecto tal como llegan del estado: texto, y el vacío es «sin declarar». */
export type AdministrativeInfo = Partial<Record<ProjectInfoField, string>>

/** Un cambio de campo: la misma firma que `updateProjectInfo` en la calculadora. */
export type AdministrativeChange = (key: ProjectInfoField, value: string) => void

/** Un campo de texto: clave de `ProjectInfo`, rótulo visible y ejemplo de escritura. */
type TextFieldSpec = {
  key: ProjectInfoField
  label: string
  placeholder: string
  type?: 'text' | 'email'
  /** Teclado numérico en móvil para los campos que se leen como cifra (p. ej. plantas). */
  inputMode?: 'numeric'
  /** Ocupa las dos columnas del grid: es un dato largo, no una cifra corta. */
  wide?: boolean
  /** Aclaración debajo del control, cuando el dato es opcional o tiene una regla. */
  hint?: string
}

const INSTALLER_FIELDS: ReadonlyArray<TextFieldSpec> = [
  { key: 'companyName', label: 'Nombre de empresa', placeholder: 'Instalaciones Ejemplo S.L.', wide: true },
  { key: 'companyNif', label: 'NIF de la empresa', placeholder: 'B12345678' },
  { key: 'companyAddress', label: 'Dirección de empresa', placeholder: 'Calle, número, ciudad' },
  { key: 'phone', label: 'Teléfono', placeholder: '+34 900 000 000' },
  { key: 'email', label: 'Correo electrónico', placeholder: 'contacto@empresa.es', type: 'email' },
  { key: 'installerNumber', label: 'Número de instalador autorizado', placeholder: 'Carné o número de autorización' },
]

const PROJECT_TEXT_FIELDS: ReadonlyArray<TextFieldSpec> = [
  // El titular va en un solo campo, como lo modela la hoja 2 (`titularName`):
  // nombre y NIF se escriben juntos tal como los imprime el impreso.
  { key: 'titularName', label: 'Titular del proyecto', placeholder: 'Nombre y NIF del titular', wide: true },
  {
    key: 'uso',
    label: 'Uso',
    placeholder: 'Vivienda habitual',
    wide: true,
    hint: 'Opcional. Si no se declara, el uso de cada instalación se deriva de su tipo de derivación.',
  },
  { key: 'workAddress', label: 'Calle de la obra', placeholder: 'Calle y número del emplazamiento', wide: true },
  {
    key: 'floors',
    label: 'Número de plantas',
    placeholder: '4',
    inputMode: 'numeric',
    hint: 'Total de plantas del croquis; incluye la planta baja si hay local.',
  },
  { key: 'addressCity', label: 'Localidad', placeholder: 'Girona' },
  { key: 'addressPostalCode', label: 'Código postal', placeholder: '17001' },
  { key: 'distributorName', label: 'Empresa distribuidora', placeholder: 'e-Distribución' },
]

/**
 * Los tres tipos de instalación que imprime la hoja 2, con los valores que
 * `lib/elec3.ts` traduce a etiqueta. «Sin declarar» deja la celda pendiente en
 * vez de inventar un tipo (S5).
 */
const INSTALLATION_TYPE_ITEMS = [
  { value: '', label: 'Sin declarar' },
  { value: 'nueva', label: 'Nueva' },
  { value: 'ampliacion', label: 'Ampliación' },
  { value: 'reforma', label: 'Reforma' },
]

/** Un campo de texto con su rótulo asociado por `htmlFor`/`id`. */
function TextField({ field, info, onChange }: { field: TextFieldSpec; info: AdministrativeInfo; onChange: AdministrativeChange }) {
  const id = `admin-${field.key}`
  return (
    <label htmlFor={id} className={field.wide ? 'sm:col-span-2' : undefined}>
      <span className="label">{field.label}</span>
      <Input
        id={id}
        className="w-full"
        type={field.type ?? 'text'}
        value={info[field.key] ?? ''}
        onChange={event => onChange(field.key, event.target.value)}
        placeholder={field.placeholder}
        inputMode={field.inputMode}
      />
      {field.hint && <span className="mt-1 block text-xs leading-5 text-ink-faint">{field.hint}</span>}
    </label>
  )
}

/** La empresa instaladora del proyecto: nombre, NIF, dirección, contacto y carné. */
export function InstallerFields({ info, onChange }: { info: AdministrativeInfo; onChange: AdministrativeChange }) {
  return (
    <div className="wide-grid grid gap-4 sm:grid-cols-2">
      {INSTALLER_FIELDS.map(field => <TextField key={field.key} field={field} info={info} onChange={onChange} />)}
    </div>
  )
}

/** Titular, uso, emplazamiento de la obra, distribuidora y tipo de instalación. */
export function ProjectDataFields({ info, onChange }: { info: AdministrativeInfo; onChange: AdministrativeChange }) {
  return (
    <div className="wide-grid grid gap-4 sm:grid-cols-2">
      {PROJECT_TEXT_FIELDS.map(field => <TextField key={field.key} field={field} info={info} onChange={onChange} />)}
      <div>
        <label htmlFor="admin-install-type" className="label">Tipo de instalación</label>
        <Select value={info.installType ?? ''} onValueChange={value => onChange('installType', String(value ?? ''))}>
          <SelectTrigger id="admin-install-type" className="w-full">
            <SelectValue>{(selected: string | null) => INSTALLATION_TYPE_ITEMS.find(item => item.value === (selected ?? ''))?.label ?? 'Sin declarar'}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {INSTALLATION_TYPE_ITEMS.map(item => <SelectItem key={item.value || 'sin-declarar'} value={item.value}>{item.label}</SelectItem>)}
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>
    </div>
  )
}

/**
 * El tab «Datos administrativos»: los dos bloques del proyecto y la nota de
 * firma. Cada texto escrito acá sale por el mismo `onChange` que ya persiste
 * `ProjectInfo` en el navegador y en el JSON exportado; no hay otro almacén.
 */
export function AdministrativePanel({ info, onChange }: { info: AdministrativeInfo; onChange: AdministrativeChange }) {
  const [logoError, setLogoError] = useState<string | null>(null)
  const logoInputRef = useRef<HTMLInputElement>(null)

  const handleLogo = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget
    const file = input.files?.[0]
    if (!file) {
      input.value = ''
      return
    }
    const result = await readLogoFile(file)
    if (result.ok) {
      setLogoError(null)
      onChange('logo', result.dataUrl)
    } else {
      setLogoError(result.error)
    }
    input.value = ''
  }

  const clearLogo = () => {
    setLogoError(null)
    onChange('logo', '')
  }

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <section className="rounded-card border border-line bg-paper shadow-card">
        <Accordion defaultValue={['empresa']}>
          <AccordionItem value="empresa">
            <AccordionHeader>
              <AccordionTrigger className="px-5 py-4 text-sm font-bold text-ink sm:text-base">
                <span className="flex items-center gap-2">
                  <span className="rounded-tab border border-brand-line bg-brand-soft px-1.5 py-0.5 font-mono text-[11px] leading-none tracking-[0.08em] text-brand-ink">ITC-BT-03</span>{' '}
                  Empresa instaladora
                </span>
              </AccordionTrigger>
            </AccordionHeader>
            <AccordionPanel>
              <div className="border-t border-line-soft px-5 py-5">
                <p className="text-sm text-ink-faint">Un solo bloque para todo el proyecto: es la misma empresa en cada una de sus instalaciones.</p>
                <div className="mb-5 mt-4">
                  <span className="label">Logo de empresa</span>
                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    {info.logo ? (
                      <span className="flex h-14 w-20 shrink-0 items-center justify-center rounded-lg border border-line bg-paper p-1.5">
                        <img src={info.logo} alt="Logo de la empresa instaladora" className="max-h-full w-auto max-w-full object-contain" />
                      </span>
                    ) : (
                      <span className="flex h-14 w-20 shrink-0 items-center justify-center rounded-lg border border-dashed border-line bg-surface-muted/40 text-[11px] font-semibold uppercase tracking-wide text-ink-faint">Sin logo</span>
                    )}
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        ref={logoInputRef}
                        className="sr-only"
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={handleLogo}
                        tabIndex={-1}
                        aria-hidden="true"
                      />
                      <Button type="button" variant="outline" size="sm" className="gap-2" onClick={() => logoInputRef.current?.click()}>
                        <Upload data-icon="inline-start" /> {info.logo ? 'Cambiar logo' : 'Subir logo'}
                      </Button>
                      {info.logo && (
                        <Button type="button" variant="link" size="sm" className="gap-1 px-0 text-xs font-semibold text-danger" onClick={clearLogo}>
                          <Trash2 data-icon="inline-start" /> Quitar logo
                        </Button>
                      )}
                    </div>
                  </div>
                  {logoError && <p role="alert" className="mt-2 text-xs font-semibold text-danger">{logoError}</p>}
                  <p className="mt-2 text-xs leading-5 text-ink-faint">PNG, JPEG o WebP · hasta 512 KB. Se guarda en este navegador y viaja con el proyecto.</p>
                </div>
                <InstallerFields info={info} onChange={onChange} />
              </div>
            </AccordionPanel>
          </AccordionItem>
        </Accordion>
      </section>

      <section className="rounded-card border border-line bg-paper shadow-card">
        <Accordion defaultValue={['proyecto']}>
          <AccordionItem value="proyecto">
            <AccordionHeader>
              <AccordionTrigger className="px-5 py-4 text-sm font-bold text-ink sm:text-base">
                <span className="flex items-center gap-2">
                  <span className="rounded-tab border border-brand-line bg-brand-soft px-1.5 py-0.5 font-mono text-[11px] leading-none tracking-[0.08em] text-brand-ink">Hoja 2</span>{' '}
                  Datos del proyecto
                </span>
              </AccordionTrigger>
            </AccordionHeader>
            <AccordionPanel>
              <div className="border-t border-line-soft px-5 py-5">
                <p className="mb-5 text-sm text-ink-faint">Lo que la hoja 2 imprime en común: el titular, el emplazamiento de la obra, la distribuidora y el tipo de instalación. El número, el piso, la puerta, la superficie del local y la tierra se declaran en la pestaña Administrativos, en la card que se navega por vivienda.</p>
                <ProjectDataFields info={info} onChange={onChange} />
              </div>
            </AccordionPanel>
          </AccordionItem>
        </Accordion>
      </section>
    </div>
  )
}
