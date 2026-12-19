'use client'

import type { ComponentType, ReactElement } from 'react'
import { FileCode2, FileJson, FileText, FileType, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'

export type DownloadDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  documentKind: string
  onDownloadReport: () => void
  onDownloadJson: () => void
  onDownloadMarkdown: () => void
  onDownloadText: () => void
}

function DownloadOption({ label, hint, icon: Icon, onClick }: { label: string; hint: string; icon: ComponentType<{ className?: string }>; onClick: () => void }) { return <Button type="button" variant="outline" className="h-auto w-full justify-start gap-3 whitespace-normal rounded-control px-4 py-3 text-left font-semibold" onClick={onClick}><span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand"><Icon className="size-4" /></span><span className="flex min-w-0 flex-col items-start"><span>{label}</span><span className="whitespace-normal text-xs font-normal text-ink-faint">{hint}</span></span></Button> }

export function DownloadDialog({
  open,
  onOpenChange,
  documentKind,
  onDownloadReport,
  onDownloadJson,
  onDownloadMarkdown,
  onDownloadText,
}: DownloadDialogProps): ReactElement {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent id="download-dialog" showCloseButton={false} className="max-h-[85dvh] w-full overflow-y-auto rounded-panel bg-paper p-6 shadow-panel ring-0 gap-0 sm:max-w-xl">
        <div className="mb-5 flex items-start justify-between gap-4"><div><DialogTitle id="download-title" className="text-xl font-bold text-ink">Descargar datos</DialogTitle><DialogDescription id="download-description" className="mt-1 text-sm text-ink-faint">Los cuatro formatos incluyen los mismos datos del proyecto, el desglose P1–P5 y el dimensionado de LGA y DI.</DialogDescription></div><DialogClose render={<Button type="button" variant="ghost" size="icon-sm" aria-label="Cerrar descarga de datos" />}><X /></DialogClose></div>
        <div className="grid gap-2">
          <DownloadOption label="PDF" hint={`${documentKind === 'PROYECTO' ? 'Proyecto' : 'Memoria técnica de diseño'} paginado, listo para firmar`} icon={FileText} onClick={onDownloadReport} />
          <DownloadOption label="JSON" hint="Datos crudos del proyecto y los cálculos, para volver a cargarlos con «Cargar proyecto»" icon={FileJson} onClick={onDownloadJson} />
          <DownloadOption label="Markdown" hint="Texto estructurado con tablas, para pegar en un issue o un README" icon={FileCode2} onClick={onDownloadMarkdown} />
          <DownloadOption label="Texto simple" hint="Notas de obra sin formato, se abre en cualquier editor" icon={FileType} onClick={onDownloadText} />
        </div>
      </DialogContent>
    </Dialog>
  )
}
