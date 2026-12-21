'use client'

import { useState, type ChangeEvent, type ReactElement } from 'react'
import { Check, Trash2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { InstallerFields, ProjectDataFields } from '@/components/administrative-panel'
import { readLogoFile } from '@/lib/logo-file.ts'

export type ProjectInfo = {
  companyName: string
  /** NIF de la empresa instaladora: es una sola para todo el proyecto (S7). */
  companyNif: string
  companyAddress: string
  workAddress: string
  phone: string
  email: string
  /** Número de instalador autorizado o carné, tal como lo imprime la hoja 2. */
  installerNumber: string
  logo: string
  // Hoja 2 del ELEC-3: los datos administrativos del edificio que la hoja imprime.
  // Número, piso, puerta, superficie del local y resistencia de tierra no están
  // aquí: son de cada instalación y viajan en su derivación.
  titularName?: string
  uso?: string
  addressCity?: string
  addressPostalCode?: string
  /** Número de plantas declarado en Datos administrativos para el croquis (S2). */
  floors?: string
  installType?: string
  distributorName?: string
}

export type ProjectInfoDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  projectInfo: ProjectInfo
  onChange: (key: keyof ProjectInfo, value: string) => void
}

export function ProjectInfoDialog({ open, onOpenChange, projectInfo, onChange }: ProjectInfoDialogProps): ReactElement {
  const [logoError, setLogoError] = useState<string | null>(null)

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

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent showCloseButton={false} className="max-h-[90vh] w-full overflow-y-auto rounded-panel bg-paper p-6 shadow-panel ring-0 gap-0 sm:max-w-2xl">
        <div className="mb-5 flex items-start justify-between gap-4"><div><DialogTitle id="project-info-title" className="text-xl font-bold text-ink">Datos de la memoria técnica</DialogTitle><DialogDescription className="mt-1 text-sm text-ink-faint">Estos datos aparecerán en la cabecera del PDF y en la hoja 2 del ELEC-3, y se guardan en este navegador.</DialogDescription></div><DialogClose render={<Button type="button" variant="ghost" size="icon-sm" aria-label="Cerrar diálogo" />}><X /></DialogClose></div>
        {/* Mismo editor que el tab «Datos administrativos»: los campos se declaran
            una sola vez en components/administrative-panel.tsx. */}
        <div className="flex flex-col gap-4">
          <InstallerFields info={projectInfo} onChange={onChange} />
          <ProjectDataFields info={projectInfo} onChange={onChange} />
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="sm:col-span-2"><span className="label">Logo de empresa</span><Input className="w-full" type="file" accept="image/png,image/jpeg,image/webp" onChange={handleLogo} />{projectInfo.logo && <div className="mt-3 flex items-center gap-3"><img src={projectInfo.logo} alt="Vista previa del logo" className="size-14 rounded-lg border border-line object-contain p-1" /><Button type="button" variant="link" className="gap-2 px-0 text-sm font-semibold text-danger" onClick={() => onChange('logo', '')}><Trash2 data-icon="inline-start" /> Quitar logo</Button></div>}</label>
            {logoError && <p role="alert" className="sm:col-span-2 -mt-2 text-xs font-semibold text-danger">{logoError}</p>}
          </div>
        </div>
        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end"><Button type="button" variant="outline" className="w-full h-auto gap-2 rounded-control px-4 py-3 font-semibold sm:w-auto" onClick={() => onOpenChange(false)}>Cerrar</Button><Button type="button" variant="default" className="w-full h-auto gap-2 rounded-control px-4 py-3 font-semibold sm:w-auto" onClick={() => onOpenChange(false)}><Check data-icon="inline-start" /> Guardar datos</Button></div>
      </DialogContent>
    </Dialog>
  )
}
