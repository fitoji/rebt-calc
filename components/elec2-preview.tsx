'use client'

import { useState, type CSSProperties } from 'react'
import { Download, Image as ImageIcon, PanelBottomClose, RotateCw, TriangleAlert, X } from 'lucide-react'
import { jsPDF } from 'jspdf'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Elec2Sheet } from '@/components/elec2-sheet'
import { buildElec2Sheet } from '@/lib/elec2-sheet.ts'
import { cn } from '@/lib/utils'

/**
 * Vista del modelo ELEC-2: el impreso del esquema unifilar relleno con la vivienda
 * abierta.
 *
 * La plantilla aporta el marco y la rotulación; Elec2Sheet dibuja el cableado
 * y los valores. Sin documento, sus ramas aparecen punteadas como reserva.
 */
const ELEC2_MODEL_SRC = '/elec2_esquema_unifilar_v3.svg'
/** La lámina completa y el alto del diagrama sin el cajetín (empieza en y = 1759,5). */
const ELEC2_SHEET_ASPECT = '1628 / 2323'
const ELEC2_DIAGRAM_ASPECT = '1628 / 1759.5'
/** Alto del diagrama sin el cajetín, en coordenadas de la plantilla (2323 de alto). */
const ELEC2_DIAGRAM_HEIGHT = 1759.5
/** Ancho de la lámina dentro del marco girado: 1628 / alto visible. */
const ELEC2_ROTATED_WIDTH = '70.0818%'
const ELEC2_ROTATED_DIAGRAM_WIDTH = '92.526%'

type Elec2Document = Parameters<typeof buildElec2Sheet>[0]

type Elec2PdfExportArgs = {
  sheet: ReturnType<typeof buildElec2Sheet>
  label: string | null
  rotated: boolean
  hideCajetin: boolean
}

function useElec2PdfExport({ sheet, label, rotated, hideCajetin }: Elec2PdfExportArgs) {
  const [busy, setBusy] = useState(false)

  const downloadPdf = async () => {
    if (sheet == null) return
    setBusy(true)
    try {
      const overlay = window.document.querySelector('#elec2-sheet-layer')
      if (overlay == null) throw new Error('No se encontró el dibujo del ELEC-2')
      const response = await fetch(ELEC2_MODEL_SRC)
      if (!response.ok) throw new Error('No se pudo cargar la plantilla del ELEC-2')
      const template = await response.text()
      // El logo viaja dentro de `#elec2-sheet-layer` como <image> con data URL y
      // se rasteriza con la lámina; no se dibuja otra vez sobre el canvas.
      const markup = template.replace(/<\/svg>\s*$/, `${overlay.innerHTML}</svg>`)
      const image = new Image()
      image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`
      await image.decode()

      const full = window.document.createElement('canvas')
      // 1,5× de la plantilla: 2442 × 3484 px ≈ 295 ppp sobre A4. Al doble, el PNG
      // superaba lo que el navegador entrega en una sola descarga.
      const scale = 1.6
      full.width = Math.round(1628 * scale)
      full.height = Math.round(2323 * scale)
      const context = full.getContext('2d')
      if (context == null) throw new Error('sin canvas')
      context.fillStyle = '#ffffff'
      context.fillRect(0, 0, full.width, full.height)
      context.drawImage(image, 0, 0, full.width, full.height)

      // El PDF respeta las dos vistas: recorta la hoja al alto del diagrama
      // cuando el cajetín está oculto y gira la lámina cuando la vista está girada.
      const cropped = window.document.createElement('canvas')
      cropped.width = full.width
      cropped.height = hideCajetin ? Math.round(ELEC2_DIAGRAM_HEIGHT * scale) : full.height
      const croppedContext = cropped.getContext('2d')
      if (croppedContext == null) throw new Error('sin canvas')
      croppedContext.drawImage(full, 0, 0, cropped.width, cropped.height, 0, 0, cropped.width, cropped.height)

      let output = cropped
      if (rotated) {
        output = window.document.createElement('canvas')
        output.width = cropped.height
        output.height = cropped.width
        const outputContext = output.getContext('2d')
        if (outputContext == null) throw new Error('sin canvas')
        outputContext.fillStyle = '#ffffff'
        outputContext.fillRect(0, 0, output.width, output.height)
        outputContext.translate(output.width, 0)
        outputContext.rotate(Math.PI / 2)
        outputContext.drawImage(cropped, 0, 0)
      }

      const landscape = output.width > output.height
      const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: landscape ? 'landscape' : 'portrait' })
      const pageWidth = pdf.internal.pageSize.getWidth()
      const pageHeight = pdf.internal.pageSize.getHeight()
      const imageRatio = output.width / output.height
      let width = pageWidth
      let height = width / imageRatio
      if (height > pageHeight) {
        height = pageHeight
        width = height * imageRatio
      }
      // PNG y no JPEG: el JPEG submuestrea el croma y los trazos finos en color
      // salen oscuros y con fantasma. La hoja es casi toda blanca, así que el PNG
      // pesa poco y conserva el color exacto.
      pdf.addImage(output.toDataURL('image/png'), 'PNG', (pageWidth - width) / 2, (pageHeight - height) / 2, width, height, undefined, 'FAST')
      pdf.save(`ELEC-2${label ? ` ${label}` : ''}.pdf`)
    } catch (error) {
      console.error('ELEC-2 PDF', error)
      toast.error('No se pudo generar el PDF del esquema.')
    } finally {
      setBusy(false)
    }
  }

  return { busy, downloadPdf }
}

function Elec2SurgeWarning({ onSurgeTypeChange }: { onSurgeTypeChange?: (type: 'tipo1' | 'tipo2' | 'tipo3') => void }) {
  return (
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
  )
}

type Elec2PreviewToolbarProps = {
  sheet: ReturnType<typeof buildElec2Sheet>
  busy: boolean
  downloadPdf: () => Promise<void>
  fontScale: number
  setFontScale: React.Dispatch<React.SetStateAction<number>>
  rotated: boolean
  setRotated: React.Dispatch<React.SetStateAction<boolean>>
  hideCajetin: boolean
  setHideCajetin: React.Dispatch<React.SetStateAction<boolean>>
  hasLogo: boolean
  includeLogo: boolean
  setIncludeLogo: React.Dispatch<React.SetStateAction<boolean>>
  fullSize: boolean
  setFullSize: React.Dispatch<React.SetStateAction<boolean>>
}

function Elec2PreviewToolbar({ sheet, busy, downloadPdf, fontScale, setFontScale, rotated, setRotated, hideCajetin, setHideCajetin, hasLogo, includeLogo, setIncludeLogo, fullSize, setFullSize }: Elec2PreviewToolbarProps) {
  return (
        <div className="flex shrink-0 items-center gap-2">
          <Button type="button" variant="outline" className="h-8 shrink-0 gap-2 px-3 text-xs font-semibold" disabled={sheet == null || busy} onClick={downloadPdf}>
            <Download className="size-3.5" aria-hidden="true" /> Descargar PDF
          </Button>
          <div className="flex shrink-0 items-center rounded-control border border-line">
            <Button type="button" variant="ghost" className="h-8 rounded-r-none px-2 text-xs font-bold" aria-label="Disminuir el tamaño de las letras" disabled={fontScale <= 0.7} onClick={() => setFontScale(current => Math.round(Math.max(0.7, current - 0.1) * 10) / 10)}>A−</Button>
            <span className="w-10 select-none text-center text-[11px] tabular-nums text-ink-muted" aria-hidden="true">{Math.round(fontScale * 100)}%</span>
            <Button type="button" variant="ghost" className="h-8 rounded-l-none px-2 text-xs font-bold" aria-label="Aumentar el tamaño de las letras" disabled={fontScale >= 1.6} onClick={() => setFontScale(current => Math.round(Math.min(1.6, current + 0.1) * 10) / 10)}>A+</Button>
          </div>
          <div className="flex shrink-0 items-center rounded-control border border-line">
            <Button type="button" variant="ghost" size="icon-sm" aria-label="Rotar el esquema 90 grados" aria-pressed={rotated} title={rotated ? 'Volver a la orientación vertical' : 'Rotar 90°'} onClick={() => setRotated(current => !current)} className={rotated ? 'bg-control-hover text-ink' : undefined}>
              <RotateCw aria-hidden="true" />
            </Button>
            <Button type="button" variant="ghost" size="icon-sm" aria-label="Ocultar el cajetín del impreso" aria-pressed={hideCajetin} title={hideCajetin ? 'Mostrar el cajetín' : 'Ocultar el cajetín'} onClick={() => setHideCajetin(current => !current)} className={hideCajetin ? 'bg-control-hover text-ink' : undefined}>
              <PanelBottomClose aria-hidden="true" />
            </Button>
            {hasLogo && (
              <Button type="button" variant="ghost" size="icon-sm" aria-label="Incluir logo" aria-pressed={includeLogo} title={includeLogo ? 'Ocultar el logo' : 'Incluir el logo'} onClick={() => setIncludeLogo(current => !current)} className={includeLogo ? 'bg-control-hover text-ink' : undefined}>
                <ImageIcon aria-hidden="true" />
              </Button>
            )}
          </div>
          <Button type="button" variant="outline" className="h-8 shrink-0 px-3 text-xs font-semibold" onClick={() => setFullSize(current => !current)}>
            {fullSize ? 'Ajustar al ancho' : 'Ver a tamaño real'}
          </Button>
          <DialogClose render={<Button type="button" variant="ghost" size="icon-sm" aria-label="Cerrar vista ELEC-2" />}><X /></DialogClose>
        </div>
  )
}

function stageFrameStyle(rotated: boolean, hideCajetin: boolean, fullSize: boolean): CSSProperties | undefined {
  if (rotated) {
    return {
      width: fullSize ? (hideCajetin ? 1759.5 : 2323) : '100%',
      aspectRatio: hideCajetin ? '1759.5 / 1628' : '2323 / 1628',
    }
  }
  return fullSize ? { width: 1628 } : undefined
}

function sheetLayerStyle(rotated: boolean, hideCajetin: boolean): CSSProperties | undefined {
  if (rotated) {
    return {
      width: hideCajetin ? ELEC2_ROTATED_DIAGRAM_WIDTH : ELEC2_ROTATED_WIDTH,
      aspectRatio: hideCajetin ? ELEC2_DIAGRAM_ASPECT : ELEC2_SHEET_ASPECT,
      transform: 'translate(-50%, -50%) rotate(90deg)',
    }
  }
  return hideCajetin ? { aspectRatio: ELEC2_DIAGRAM_ASPECT } : undefined
}

function Elec2SheetStage({ sheet, fontScale, rotated, hideCajetin, fullSize, logo }: {
  sheet: ReturnType<typeof buildElec2Sheet>
  fontScale: number
  rotated: boolean
  hideCajetin: boolean
  fullSize: boolean
  logo?: string | null
}) {
  return (
    <figure className="min-h-0 flex-1 overflow-auto overflow-x-hidden">
      <div className={cn('relative mx-auto', rotated && 'overflow-hidden')} style={stageFrameStyle(rotated, hideCajetin, fullSize)}>
        <div
          className={cn(
            'relative w-full rounded-card bg-paper ring-1 ring-inset ring-line',
            rotated && 'absolute left-1/2 top-1/2 origin-center',
            hideCajetin && 'overflow-hidden',
          )}
          style={sheetLayerStyle(rotated, hideCajetin)}
        >
          <div className="relative w-full" style={{ aspectRatio: ELEC2_SHEET_ASPECT }}>
            <img src={ELEC2_MODEL_SRC} alt="Modelo ELEC-2: esquema unifilar del edificio" className="block h-full w-full rounded-card" />
            <Elec2Sheet sheet={sheet} fontScale={fontScale} logo={logo} />
          </div>
        </div>
      </div>
    </figure>
  )
}

export function Elec2PreviewDialog({ open, onOpenChange, document, dwellingLabel, logo, onSurgeTypeChange }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** El mismo documento ELEC-3 de la vivienda: el esquema no lee otra fuente. */
  document?: Elec2Document
  /** El nombre de la vivienda a la que pertenece el esquema. */
  dwellingLabel?: string | null
  /** Logo de la empresa instaladora como data URL. */
  logo?: string | null
  /** Declara el tipo del protector cuando la vivienda lo tiene activado pero sin tipo. */
  onSurgeTypeChange?: (type: 'tipo1' | 'tipo2' | 'tipo3') => void
}) {
  const sheet = buildElec2Sheet(document ?? null)
  const label = dwellingLabel?.trim() || null
  const [fullSize, setFullSize] = useState(false)
  const [fontScale, setFontScale] = useState(1)
  const [rotated, setRotated] = useState(false)
  const [hideCajetin, setHideCajetin] = useState(false)
  const [includeLogo, setIncludeLogo] = useState(true)
  const logoData = typeof logo === 'string' && logo.trim() !== '' ? logo : null
  const hasLogo = logoData != null
  const activeLogo = hasLogo && includeLogo ? logoData : null
  const missingSurgeType = sheet != null && sheet.surge.present && sheet.surge.label == null
  const { busy, downloadPdf } = useElec2PdfExport({ sheet, label, rotated, hideCajetin })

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
          <Elec2PreviewToolbar
            sheet={sheet}
            busy={busy}
            downloadPdf={downloadPdf}
            fontScale={fontScale}
            setFontScale={setFontScale}
            rotated={rotated}
            setRotated={setRotated}
            hideCajetin={hideCajetin}
            setHideCajetin={setHideCajetin}
            hasLogo={hasLogo}
            includeLogo={includeLogo}
            setIncludeLogo={setIncludeLogo}
            fullSize={fullSize}
            setFullSize={setFullSize}
          />
        </div>

        {missingSurgeType && <Elec2SurgeWarning onSurgeTypeChange={onSurgeTypeChange} />}

        <Elec2SheetStage sheet={sheet} fontScale={fontScale} rotated={rotated} hideCajetin={hideCajetin} fullSize={fullSize} logo={activeLogo} />
      </DialogContent>
    </Dialog>
  )
}
