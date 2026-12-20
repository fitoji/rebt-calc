'use client'

import { Button } from '@/components/ui/button'

export interface ProjectStatusBannerProps {
  readOnly: boolean
  notice: string | null
  error: string | null
  onTakeControl: () => Promise<void> | void
}

/**
 * Aviso de solo lectura del lock entre pestañas y avisos de la capa de
 * proyectos. Vive aquí desde que la pestaña Proyectos reemplazó al selector
 * del header.
 */
export function ProjectStatusBanner({ readOnly, notice, error, onTakeControl }: ProjectStatusBannerProps) {
  if (!readOnly && notice == null && error == null) return null

  return (
    <div className="flex flex-col gap-2">
      {readOnly && (
        <div role="status" className="flex flex-col gap-3 rounded-card border border-line border-l-4 border-l-warning-mark bg-warning-soft p-4 text-warning-ink sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span aria-hidden="true" className="flex size-6 shrink-0 items-center justify-center rounded-full bg-warning-mark text-xs font-bold text-ink">!</span>
            <div>
              <p className="text-sm font-bold">El proyecto está abierto en otra pestaña</p>
              <p className="text-xs leading-5 text-ink-faint">Esta pestaña está en solo lectura: puedes consultar y exportar, pero los cambios no se guardan hasta que tomes el control.</p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-auto shrink-0 rounded-control px-3 py-2 font-semibold"
            onClick={() => { void onTakeControl() }}
          >
            Tomar control
          </Button>
        </div>
      )}
      {notice != null && (
        <p role="status" className="rounded-card border border-line bg-surface-muted p-3 text-xs leading-5 text-ink-muted">{notice}</p>
      )}
      {error != null && (
        <p role="alert" className="rounded-card border border-line bg-warning-soft p-3 text-xs leading-5 text-warning-ink">{error}</p>
      )}
    </div>
  )
}
