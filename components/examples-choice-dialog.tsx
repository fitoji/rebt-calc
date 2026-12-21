'use client'

import { useState, type ReactElement } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { exampleProjects } from '../lib/project-examples.ts'

export type ExamplesChoiceDialogProps = {
  open: boolean
  onSeedExamples: () => void | Promise<void>
  onDismissExamples: () => void | Promise<void>
}

/**
 * Elección del primer arranque: cargar los cuatro proyectos de ejemplo o
 * empezar con un proyecto vacío. Cerrar por Escape o clic fuera equivale a
 * «Empezar vacío» (D6); ninguna de las dos acciones se repite mientras está
 * pendiente.
 */
export function ExamplesChoiceDialog({ open, onSeedExamples, onDismissExamples }: ExamplesChoiceDialogProps): ReactElement {
  const [pending, setPending] = useState<'seed' | 'dismiss' | null>(null)

  const run = async (kind: 'seed' | 'dismiss', action: () => void | Promise<void>) => {
    if (pending != null) return
    setPending(kind)
    try {
      await action()
    } finally {
      setPending(null)
    }
  }

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen || pending != null) return
    void run('dismiss', onDismissExamples)
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent showCloseButton={false} className="max-h-[90dvh] w-full overflow-y-auto rounded-panel bg-paper p-6 shadow-panel ring-0 gap-0 sm:max-w-lg">
        <div className="mb-5">
          <DialogTitle id="examples-choice-title" className="text-xl font-bold text-ink">¿Cargar proyectos de ejemplo?</DialogTitle>
          <DialogDescription id="examples-choice-description" className="mt-1 text-sm leading-6 text-ink-faint">
            Son cuatro proyectos listos para explorar la aplicación: previsión de cargas, LGA, DI, Cuadros, Esquema y Administrativos. La elección se hace una sola vez; después puedes crear tus propios proyectos.
          </DialogDescription>
        </div>
        <ul className="grid gap-2" aria-label="Proyectos de ejemplo">
          {exampleProjects().map(example => (
            <li key={example.slug} className="rounded-control border border-line bg-paper px-4 py-3">
              <p className="text-sm font-semibold text-ink">{example.name}</p>
              {example.description != null && <p className="mt-0.5 text-xs leading-5 text-ink-faint">{example.description}</p>}
            </li>
          ))}
        </ul>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-end">
          <Button type="button" variant="default" disabled={pending != null} className="h-auto w-full gap-2 rounded-control px-4 py-3 font-semibold sm:w-auto" onClick={() => { void run('seed', onSeedExamples) }}>Cargar 4 proyectos de ejemplo</Button>
          <Button type="button" variant="outline" disabled={pending != null} className="h-auto w-full gap-2 rounded-control px-4 py-3 font-semibold sm:w-auto" onClick={() => { void run('dismiss', onDismissExamples) }}>Empezar vacío</Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
