'use client'

import { useState } from 'react'
import { TriangleAlert, X } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Elec2Sheet } from '@/components/elec2-sheet'
import { buildElec2Sheet } from '@/lib/elec2-sheet.mjs'

/**
 * Vista del modelo ELEC-2: el impreso del esquema unifilar relleno con la vivienda
 * abierta.
 *
 * La plantilla (`public/elec2_esquema_unifilar_v3.svg`) se muestra tal cual y la
 * capa de `Elec2Sheet` escribe encima los valores del proyecto. Sin documento se
 * ve el modelo en blanco, que es lo que el instalador completa a mano.
 */
const ELEC2_MODEL_SRC = '/elec2_esquema_unifilar_v3.svg'

type Elec2Document = Parameters<typeof buildElec2Sheet>[0]

export function Elec2PreviewDialog({ open, onOpenChange, document, dwellingLabel, onSurgeTypeChange }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** El mismo documento ELEC-3 de la vivienda: el esquema no lee otra fuente. */
  document?: Elec2Document
  /** El nombre de la vivienda a la que pertenece el esquema. */
  dwellingLabel?: string | null
  /** Declara el tipo del protector cuando la vivienda lo tiene activado pero sin tipo. */
  onSurgeTypeChange?: (type: 'tipo1' | 'tipo2' | 'tipo3') => void
}) {
  const sheet = buildElec2Sheet(document ?? null)
  const label = dwellingLabel?.trim() || null
  const [fullSize, setFullSize] = useState(false)
  const missingSurgeType = sheet != null && sheet.surge.present && sheet.surge.label == null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        id="elec2-dialog"
        showCloseButton={false}
        className="flex max-h-[88dvh] w-full flex-col gap-0 overflow-hidden rounded-panel bg-paper p-6 shadow-panel ring-0 sm:max-w-[min(1100px,95vw)]"
      >
        <div className="mb-4 flex shrink-0 items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <DialogTitle id="elec2-title" className="text-xl font-bold text-ink">Modelo ELEC-2 · esquema unifilar</DialogTitle>
              {label && <span className="rounded-control bg-brand-soft px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-brand-ink">{label}</span>}
            </div>
            <DialogDescription id="elec2-description" className="mt-1 max-w-[80ch] text-sm text-ink-faint">
              {sheet == null
                ? 'Formulario oficial en blanco: todavía no hay una vivienda con líneas que dibujar.'
                : 'El esquema de la vivienda sobre el impreso oficial: potencias, receptores, secciones, PIA, diferenciales, IGA e ICP salen de la calculadora. Las celdas con guion quedan pendientes.'}
            </DialogDescription>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Button type="button" variant="outline" className="h-8 shrink-0 px-3 text-xs font-semibold" onClick={() => setFullSize(current => !current)}>
              {fullSize ? 'Ajustar al ancho' : 'Ver a tamaño real'}
            </Button>
            <DialogClose render={<Button type="button" variant="ghost" size="icon-sm" aria-label="Cerrar vista ELEC-2" />}><X /></DialogClose>
          </div>
        </div>

        {missingSurgeType && (
          <div className="mb-3 flex shrink-0 flex-wrap items-center gap-3 rounded-control bg-warning-soft p-3 text-xs leading-5 text-warning-ink">
            <TriangleAlert className="size-4 shrink-0" aria-hidden="true" />
            <span className="min-w-0 flex-1">La vivienda declara protección contra sobretensiones pero no eligió el tipo, y el impreso lo pide (ITC-BT-23).</span>
            <span className="flex shrink-0 items-center gap-2">
              {(['tipo1', 'tipo2', 'tipo3'] as const).map(type => (
                <Button key={type} type="button" variant="outline" className="h-7 px-2 text-xs font-semibold" disabled={!onSurgeTypeChange} onClick={() => onSurgeTypeChange?.(type)}>
                  Tipo {type.slice(-1)}
                </Button>
              ))}
            </span>
          </div>
        )}

        <figure className="min-h-0 flex-1 overflow-auto overflow-x-hidden">
          <div className="relative w-full" style={fullSize ? { width: 1628 } : undefined}>
            <img src={ELEC2_MODEL_SRC} alt="Modelo ELEC-2: esquema unifilar del edificio" className="block h-auto w-full rounded-card border border-line bg-paper" />
            <Elec2Sheet sheet={sheet} />
          </div>
        </figure>
      </DialogContent>
    </Dialog>
  )
}
