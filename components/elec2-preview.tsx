'use client'

import { X } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'

/**
 * Vista del modelo ELEC-2: el formulario oficial del esquema unifilar, en blanco.
 *
 * El dibujo vive en `public/elec2_esquema_unifilar_v3.svg` y se sirve como imagen
 * estática: no es un documento del proyecto, así que el diálogo no recibe estado,
 * no recalcula nada y no rellena el impreso. Se abre desde Cuadros para cotejar a
 * mano el esquema del edificio contra el modelo.
 */
const ELEC2_MODEL_SRC = '/elec2_esquema_unifilar_v3.svg'

export function Elec2PreviewDialog({ open, onOpenChange }: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        id="elec2-dialog"
        showCloseButton={false}
        className="flex max-h-[88dvh] w-full flex-col gap-0 overflow-hidden rounded-panel bg-paper p-6 shadow-panel ring-0 sm:max-w-[min(1100px,95vw)]"
      >
        <div className="mb-4 flex shrink-0 items-start justify-between gap-4">
          <div className="min-w-0">
            <DialogTitle id="elec2-title" className="text-xl font-bold text-ink">Modelo ELEC-2 · esquema unifilar</DialogTitle>
            <DialogDescription id="elec2-description" className="mt-1 max-w-[80ch] text-sm text-ink-faint">
              Formulario oficial en blanco. La calculadora no rellena este impreso: sirve para cotejar a mano el esquema unifilar del edificio.
            </DialogDescription>
          </div>
          <DialogClose render={<Button type="button" variant="ghost" size="icon-sm" aria-label="Cerrar vista ELEC-2" />}><X /></DialogClose>
        </div>

        <figure className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden">
          <img src={ELEC2_MODEL_SRC} alt="Modelo ELEC-2: formulario del esquema unifilar, en blanco" className="block h-auto w-full max-w-full rounded-card border border-line bg-paper" />
        </figure>
      </DialogContent>
    </Dialog>
  )
}
