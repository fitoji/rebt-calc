'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowUpRight, CircleAlert, FileText, Plus } from 'lucide-react'
import { Accordion, AccordionHeader, AccordionItem, AccordionPanel, AccordionTrigger } from '@/components/ui/accordion'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { cn } from '@/lib/utils'
import type { ProjectIssue } from '../lib/project-warnings.ts'

/*
 * Vista de conjunto del proyecto. No calcula: recibe los mismos valores que ya
 * produjeron `lib/` para las pestañas y el informe. Lo esencial queda a la vista;
 * el detalle se pliega en un acordeón dentro de la misma pantalla.
 */

export type SummaryLoad = { code: string; label: string; watts: number; color: string }
export type SummaryDerivation = { label: string; section: string; drop: string; protection: string }
export type SummaryDocumentationRow = { id: string; title: string; comparison: string; requiresProject: boolean; deciding: boolean }
export type SummaryCriterion = { label: string; value: string }

export type ProjectSummaryProps = {
  projectTitle: string
  power: (watts: number) => string
  totalW: number
  loads: SummaryLoad[]
  cs: number
  hasLga: boolean
  lgaSectionText: string
  lgaLengthM: number
  lgaDropText: string
  derivationCount: number
  derivations: SummaryDerivation[]
  /** Rótulo de la columna del calibre: «IGA» sólo si todas las derivaciones son viviendas. */
  deviceLabel: string
  issues: ProjectIssue[]
  onNavigateTab: (tab: string) => void
  documentKind: string
  documentReason: string | null
  documentationRows: SummaryDocumentationRow[]
  declaredCriteria: SummaryCriterion[]
  onGenerateDerivations: () => void
}

const CS_VALUE_FORMAT = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 2 })
const PERCENT_FORMAT = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 1 })
const csValue = (value: number) => CS_VALUE_FORMAT.format(value)
const pct = (value: number) => PERCENT_FORMAT.format(value)

const TAB_LABEL: Record<string, string> = {
  cargas: 'Previsión',
  lga: 'LGA',
  di: 'DI',
  interiores: 'Cuadros',
  esquema: 'Esquema',
  administrativos: 'Administrativos',
}

const SEVERITY_MARK: Record<ProjectIssue['severity'], string> = {
  error: 'var(--danger)',
  warning: 'var(--warning-mark)',
  info: 'var(--tab-resumen)',
}

type SummaryMetric = { label: string; value: string; note: string; mark: string; tab: string }

function SummaryDocumentKind({ documentKind, documentReason }: { documentKind: string; documentReason: string | null }) {
  return (
    <section className="flex flex-wrap items-center justify-between gap-4 rounded-card border border-brand-line bg-brand-soft p-4 shadow-card sm:p-5" aria-label="Tipo de documento exigible">
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-brand-ink">Tipo de documento · ITC-BT-04 §3 y §4</p>
        <p className="mt-1.5 flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <span className="text-xl font-bold tracking-tight text-ink">{documentKind}</span>
          {documentReason && <span className="text-sm text-ink-subtle">· {documentReason}</span>}
        </p>
      </div>
      <Link href="/requisitos" className="inline-flex h-auto items-center gap-2 rounded-control border border-brand-line bg-paper px-3 py-2 text-sm font-semibold text-brand-ink transition-colors hover:bg-control-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
        Ver requisitos
        <ArrowUpRight aria-hidden="true" className="size-3.5" />
      </Link>
    </section>
  )
}

function SummaryMetrics({ metrics, onOpenMetric }: { metrics: SummaryMetric[]; onOpenMetric: (tab: string) => void }) {
  return (
    <div className="overflow-hidden rounded-card border border-line bg-paper shadow-card">
      <div className="grid grid-cols-2 lg:grid-cols-4">
        {metrics.map((metric, index) => (
          <button
            key={metric.label}
            type="button"
            onClick={() => onOpenMetric(metric.tab)}
            aria-label={`Ver ${metric.label.toLowerCase()}`}
            className={cn(
              'p-5 text-left transition-colors hover:bg-control-hover focus-visible:z-10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:p-6',
              index < 2 && 'border-b lg:border-b-0',
              index === 0 && 'border-r',
              index === 2 && 'border-r',
              index === 1 && 'lg:border-r',
            )}
          >
            <span className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-faint">
              <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full" style={{ background: metric.mark }} />
              {metric.label}
            </span>
            <span className="mt-3 block text-[1.75rem] font-bold tracking-tight tabular-nums text-ink-strong sm:text-[2rem]">{metric.value}</span>
            <span className="mt-1.5 block text-xs text-ink-subtle">{metric.note}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

function SummaryPowerDistribution({ totalW, loads, power, cs, selected, active, onSelect, onNavigateTab }: {
  totalW: number
  loads: SummaryLoad[]
  power: (watts: number) => string
  cs: number
  selected: number
  active: SummaryLoad
  onSelect: (index: number) => void
  onNavigateTab: (tab: string) => void
}) {
  return (
    <section className="rounded-card border border-line bg-paper p-5 shadow-card sm:p-6">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h4 className="text-lg font-bold tracking-tight text-ink">Distribución de potencia</h4>
          <p className="mt-1 text-sm text-ink-faint">Previsión por bloque · ITC-BT-10</p>
        </div>
        <div className="flex items-center gap-3">
          <p className="text-sm text-ink-faint">
            Total <span className="ml-1 font-bold tabular-nums text-ink">{power(totalW)}</span>
          </p>
          <Button type="button" variant="ghost" size="sm" className="h-auto gap-1.5 px-0 text-xs font-semibold text-brand-ink hover:text-ink" onClick={() => onNavigateTab('cargas')}>
            Ver previsión
            <ArrowUpRight aria-hidden="true" className="size-3.5" />
          </Button>
        </div>
      </div>

      {totalW > 0 ? (
        <>
          <div aria-label="Distribución de potencia por bloque" className="flex h-9 w-full overflow-hidden rounded-control border border-line bg-surface-muted">
            {loads.map((item, index) => (
              <button
                key={item.code}
                type="button"
                onClick={() => onSelect(index)}
                aria-pressed={selected === index}
                aria-label={`${item.code} · ${item.label}: ${power(item.watts)}`}
                title={`${item.code} · ${item.label} — ${power(item.watts)}`}
                style={{ width: `${(item.watts / totalW) * 100}%`, background: item.color }}
                className={cn(
                  'h-full border-r border-paper/60 transition-opacity duration-150 last:border-r-0',
                  'hover:opacity-100 focus-visible:z-10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
                  selected !== index && 'opacity-70',
                )}
              />
            ))}
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-control bg-surface-muted px-3 py-2 text-xs">
            <span className="font-semibold text-ink">{active.code} · {active.label}</span>
            <span className="tabular-nums text-ink-soft">{power(active.watts)} · {pct((active.watts / totalW) * 100)} % del total</span>
          </div>

          <ul className="mt-5 grid gap-px overflow-hidden rounded-control border border-line bg-line">
            {loads.map((item, index) => (
              <li key={item.code}>
                <button
                  type="button"
                  onClick={() => onSelect(index)}
                  aria-pressed={selected === index}
                  className={cn(
                    'flex w-full items-center justify-between gap-3 bg-paper px-4 py-3 text-left transition-colors hover:bg-control-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
                    selected === index && 'bg-brand-soft',
                  )}
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <span aria-hidden="true" className="size-2.5 shrink-0 rounded-sm" style={{ background: item.color }} />
                    <span className="text-sm font-semibold text-ink">{item.code}</span>
                    <span className="truncate text-sm text-ink-subtle">· {item.label}</span>
                  </span>
                  <span className="shrink-0 text-sm font-bold tabular-nums text-ink">{power(item.watts)}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="rounded-control bg-surface-muted p-4 text-sm text-ink-faint">Todavía no hay potencia prevista en el proyecto.</p>
      )}

      <p className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line-soft pt-4 text-xs text-ink-faint">
        <span>Coeficiente de simultaneidad aplicado a viviendas</span>
        <span className="font-semibold tabular-nums text-ink">{csValue(cs)}</span>
      </p>
    </section>
  )
}

function SummaryLgaDetail({ hasLga, lgaSectionText, lgaLengthM, lgaDropText, onNavigateTab }: {
  hasLga: boolean
  lgaSectionText: string
  lgaLengthM: number
  lgaDropText: string
  onNavigateTab: (tab: string) => void
}) {
  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-2">
        <p className="text-sm font-bold text-ink">LGA · Línea general de alimentación</p>
        <Button type="button" variant="ghost" size="sm" className="h-auto gap-1.5 px-0 text-xs font-semibold text-brand-ink hover:text-ink" onClick={() => onNavigateTab('lga')}>
          Ir a LGA
          <ArrowUpRight aria-hidden="true" className="size-3.5" />
        </Button>
      </div>
      {hasLga ? (
        <dl className="wide-grid grid grid-cols-2 gap-x-4 gap-y-4">
          {[
            ['Sección adoptada', lgaSectionText],
            ['Conductor', 'Cobre · XLPE'],
            ['Sistema', 'Trifásica'],
            ['Longitud', `${String(lgaLengthM)} m`],
            ['Caída de tensión', lgaDropText],
            ['Referencia', 'ITC-BT-14'],
          ].map(([label, value]) => (
            <div key={label}>
              <dt className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">{label}</dt>
              <dd className="mt-1 text-sm font-semibold tabular-nums text-ink">{value}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="rounded-control bg-brand-soft p-4 text-sm leading-6 text-brand-ink">
          <b>Sin LGA.</b> Con uno o dos suministros la medida va en caja de protección y medida: no hay LGA que dimensionar.
        </p>
      )}
    </div>
  )
}

function SummaryDerivationsDetail({ derivations, derivationCount, deviceLabel, onNavigateTab, onGenerateDerivations }: {
  derivations: SummaryDerivation[]
  derivationCount: number
  deviceLabel: string
  onNavigateTab: (tab: string) => void
  onGenerateDerivations: () => void
}) {
  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-2">
        <p className="text-sm font-bold text-ink">Derivaciones individuales</p>
        <Button type="button" variant="ghost" size="sm" className="h-auto gap-1.5 px-0 text-xs font-semibold text-brand-ink hover:text-ink" onClick={() => onNavigateTab('di')}>
          Ir a DI
          <ArrowUpRight aria-hidden="true" className="size-3.5" />
        </Button>
      </div>
      {derivations.length === 0 ? (
        <div className="rounded-control border border-line bg-surface-muted p-4">
          <p className="text-sm text-ink-soft">Todavía no hay derivaciones generadas desde la previsión.</p>
          <Button type="button" variant="outline" className="mt-4 h-auto w-full gap-2 rounded-control px-4 py-3 font-semibold" onClick={onGenerateDerivations}>
            <Plus data-icon="inline-start" />
            Generar desde previsión
          </Button>
        </div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <Table className="text-xs">
              <TableHeader>
                <TableRow className="border-b border-line text-left text-ink-faint">
                  <TableHead className="pb-2">Derivación</TableHead>
                  <TableHead className="pb-2 text-right">Sección</TableHead>
                  <TableHead className="pb-2 text-right">Caída</TableHead>
                  <TableHead className="pb-2 text-right">{deviceLabel}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {derivations.map(row => (
                  <TableRow key={row.label} className="border-b border-line-soft">
                    <TableCell className="py-2.5 font-medium text-ink">{row.label}</TableCell>
                    <TableCell className="py-2.5 text-right tabular-nums text-ink">{row.section}</TableCell>
                    <TableCell className="py-2.5 text-right tabular-nums text-ink">{row.drop}</TableCell>
                    <TableCell className="py-2.5 text-right tabular-nums text-ink">{row.protection}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <p className="mt-4 text-xs text-ink-faint">
            {derivationCount} derivaciones en el proyecto · se muestran las primeras {derivations.length}
          </p>
        </>
      )}
    </div>
  )
}

function SummaryReviewPanel({ pending, issues, onNavigateTab }: { pending: number; issues: ProjectIssue[]; onNavigateTab: (tab: string) => void }) {
  return (
    <div className="border-t border-line-soft px-5 py-5 sm:px-6">
      {pending === 0 ? (
        <p className="rounded-control bg-brand-soft p-4 text-sm text-brand-ink">
          No hay avisos pendientes. Se recogen aquí los avisos de previsión, contadores, LGA y derivaciones.
        </p>
      ) : (
        <ul className="grid gap-3">
          {issues.map(issue => (
            <li key={`${issue.code}|${issue.subject ?? ''}`} className="flex flex-wrap items-start gap-3 rounded-control border border-line bg-surface-muted p-4">
              <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" style={{ color: SEVERITY_MARK[issue.severity] }} />
              <div className="min-w-0 flex-1">
                <p className="text-sm leading-5 text-ink-soft">
                  {issue.subject && <span className="font-semibold text-ink">{issue.subject}: </span>}
                  {issue.message}
                </p>
                <p className="mt-1 text-xs text-ink-faint">{issue.source}</p>
              </div>
              <Button type="button" variant="ghost" size="sm" className="h-auto gap-1.5 px-0 text-xs font-semibold text-brand-ink hover:text-ink" onClick={() => onNavigateTab(issue.targetTab)}>
                Ir a {TAB_LABEL[issue.targetTab] ?? issue.targetTab}
              </Button>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-5 flex items-center gap-2 border-t border-line-soft pt-4 text-xs text-ink-faint">
        <FileText aria-hidden="true" className="size-3.5" />
        Criterio de documento: ITC-BT-04 §3 y §4 · detalle completo en Requisitos
      </p>
    </div>
  )
}

function SummaryDeclaredCriteria({ declaredCriteria }: { declaredCriteria: SummaryCriterion[] }) {
  return (
    <div className="mt-5 border-t border-line-soft pt-4">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">Declarado manualmente</p>
      {declaredCriteria.length === 0 ? (
        <p className="mt-2 text-xs text-ink-subtle">Sin criterios declarados: el veredicto sale de la previsión.</p>
      ) : (
        <ul className="mt-2 grid gap-1.5">
          {declaredCriteria.map(row => (
            <li key={row.label} className="flex items-center justify-between gap-3 text-xs">
              <span className="text-ink-subtle">{row.label}</span>
              <span className="font-semibold tabular-nums text-ink">{row.value}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function SummaryDocumentationRows({ documentationRows }: { documentationRows: SummaryDocumentationRow[] }) {
  if (documentationRows.length === 0) {
    return <p className="rounded-control bg-surface-muted p-4 text-sm text-ink-soft">Ningún criterio de documentación aplica a esta instalación.</p>
  }
  return (
    <ul className="grid gap-px overflow-hidden rounded-control border border-line bg-line">
      {documentationRows.map(row => (
        <li key={row.id} className="bg-paper px-4 py-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <span className="text-sm font-semibold text-ink">{row.title}</span>
            <span className="flex shrink-0 flex-wrap items-center gap-1.5">
              {row.deciding && <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-bold text-brand-ink">Decide</span>}
              <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-semibold', row.requiresProject ? 'bg-warning-soft text-warning-ink' : 'bg-surface-muted text-ink-faint')}>
                {row.requiresProject ? 'Obliga a proyecto' : 'No obliga'}
              </span>
            </span>
          </div>
          <p className="mt-1 text-xs tabular-nums text-ink-subtle">{row.comparison}</p>
        </li>
      ))}
    </ul>
  )
}

function SummaryDetail({
  openPanels, onOpenPanelsChange, hasLga, lgaSectionText, lgaLengthM, lgaDropText,
  derivations, derivationCount, deviceLabel, pending, issues, documentationRows, declaredCriteria,
  onNavigateTab, onGenerateDerivations,
}: {
  openPanels: string[]
  onOpenPanelsChange: (value: string[]) => void
  hasLga: boolean
  lgaSectionText: string
  lgaLengthM: number
  lgaDropText: string
  derivations: SummaryDerivation[]
  derivationCount: number
  deviceLabel: string
  pending: number
  issues: ProjectIssue[]
  documentationRows: SummaryDocumentationRow[]
  declaredCriteria: SummaryCriterion[]
  onNavigateTab: (tab: string) => void
  onGenerateDerivations: () => void
}) {
  return (
    <section className="rounded-card border border-line bg-paper shadow-card" aria-label="Detalle del proyecto">
      <Accordion value={openPanels} onValueChange={value => onOpenPanelsChange(value as string[])}>
        <AccordionItem value="lines" className="border-b border-line">
          <AccordionHeader>
            <AccordionTrigger className="px-5 py-4 text-sm font-bold text-ink sm:text-base">
              <span className="flex items-center gap-2">
                <span aria-hidden="true" className="size-2 rounded-full bg-tab-lga" />
                Líneas
                <span className="text-xs font-normal text-ink-faint">· LGA y derivaciones</span>
              </span>
            </AccordionTrigger>
          </AccordionHeader>
          <AccordionPanel>
            <div className="grid gap-6 border-t border-line-soft px-5 py-5 sm:px-6 lg:grid-cols-2">
              <SummaryLgaDetail hasLga={hasLga} lgaSectionText={lgaSectionText} lgaLengthM={lgaLengthM} lgaDropText={lgaDropText} onNavigateTab={onNavigateTab} />
              <SummaryDerivationsDetail derivations={derivations} derivationCount={derivationCount} deviceLabel={deviceLabel} onNavigateTab={onNavigateTab} onGenerateDerivations={onGenerateDerivations} />
            </div>
          </AccordionPanel>
        </AccordionItem>

        <AccordionItem value="review" id="summary-review" className="border-b border-line">
          <AccordionHeader>
            <AccordionTrigger className="px-5 py-4 text-sm font-bold text-ink sm:text-base">
              <span className="flex items-center gap-2">
                <span aria-hidden="true" className="size-2 rounded-full" style={{ background: pending === 0 ? 'var(--tab-resumen)' : 'var(--warning-mark)' }} />
                Revisión
                <span className="rounded-full bg-surface-muted px-2 py-0.5 text-xs font-bold tabular-nums text-ink-soft">{pending}</span>
              </span>
            </AccordionTrigger>
          </AccordionHeader>
          <AccordionPanel>
            <SummaryReviewPanel pending={pending} issues={issues} onNavigateTab={onNavigateTab} />
          </AccordionPanel>
        </AccordionItem>

        <AccordionItem value="documentation">
          <AccordionHeader>
            <AccordionTrigger className="px-5 py-4 text-sm font-bold text-ink sm:text-base">
              <span className="flex items-center gap-2">
                <FileText aria-hidden="true" className="size-3.5 text-brand-ink" />
                Documentación
                <span className="text-xs font-normal text-ink-faint">· {documentationRows.length} criterios aplicables</span>
              </span>
            </AccordionTrigger>
          </AccordionHeader>
          <AccordionPanel>
            <div className="border-t border-line-soft px-5 py-5 sm:px-6">
              <p className="mb-4 text-xs leading-5 text-ink-faint">
                Criterios de ITC-BT-04 §3.1 que aplican a esta instalación. El veredicto lo decide el más exigente.
              </p>
              <SummaryDocumentationRows documentationRows={documentationRows} />
              <SummaryDeclaredCriteria declaredCriteria={declaredCriteria} />
              <Link href="/requisitos" className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-brand-ink underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
                Tabla completa de grupos
                <ArrowUpRight aria-hidden="true" className="size-3.5" />
              </Link>
            </div>
          </AccordionPanel>
        </AccordionItem>
      </Accordion>
    </section>
  )
}

export function ProjectSummary({
  projectTitle,
  power,
  totalW,
  loads,
  cs,
  hasLga,
  lgaSectionText,
  lgaLengthM,
  lgaDropText,
  derivationCount,
  derivations,
  deviceLabel,
  issues,
  onNavigateTab,
  documentKind,
  documentReason,
  documentationRows,
  declaredCriteria,
  onGenerateDerivations,
}: ProjectSummaryProps) {
  const [selected, setSelected] = useState(0)
  const [openPanels, setOpenPanels] = useState<string[]>([])
  const active = loads[selected] ?? loads[0]
  const pending = issues.length

  const openMetric = (target: string) => {
    if (target !== 'review') {
      onNavigateTab(target)
      return
    }
    setOpenPanels(current => current.includes('review') ? [] : ['review'])
    window.requestAnimationFrame(() => {
      const panel = document.getElementById('summary-review')
      if (!panel) return
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      panel.scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' })
    })
  }

  const metrics: SummaryMetric[] = [
    { label: 'Potencia prevista', value: power(totalW), note: 'ITC-BT-10', mark: 'var(--tab-cargas)', tab: 'cargas' },
    { label: 'LGA adoptada', value: hasLga ? lgaSectionText : 'Sin LGA', note: hasLga ? 'Cobre · XLPE' : 'Sin LGA', mark: 'var(--tab-lga)', tab: 'lga' },
    { label: 'Derivaciones', value: String(derivationCount), note: derivationCount > 0 ? 'Generadas desde la previsión' : 'Sin generar', mark: 'var(--tab-di)', tab: 'di' },
    {
      label: 'Revisión',
      value: `${pending} ${pending === 1 ? 'aviso' : 'avisos'}`,
      note: pending === 0 ? 'Sin avisos pendientes' : 'De todos los módulos',
      mark: pending === 0 ? 'var(--tab-resumen)' : 'var(--warning-mark)',
      tab: 'review',
    },
  ]

  return (
    <section className="flex flex-col gap-6" aria-label="Resumen del proyecto">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h3 className="text-2xl font-bold tracking-tight text-ink">Electro-cálculos</h3>
          <p className="mt-1 text-sm text-ink-faint">{projectTitle}</p>
        </div>
        <div className="flex max-w-xs flex-col items-start gap-2">
          <p className="text-xs leading-5 text-ink-faint">
            Vista de conjunto con los valores ya calculados. Las cifras salen de las mismas funciones que el informe.
          </p>
          <Button type="button" variant="ghost" size="sm" className="h-auto gap-1.5 px-0 text-xs font-semibold text-brand-ink hover:text-ink" onClick={() => onNavigateTab('administrativos')}>
            Datos del proyecto
            <ArrowUpRight aria-hidden="true" className="size-3.5" />
          </Button>
        </div>
      </header>

      <SummaryDocumentKind documentKind={documentKind} documentReason={documentReason} />
      <SummaryMetrics metrics={metrics} onOpenMetric={openMetric} />
      <SummaryPowerDistribution totalW={totalW} loads={loads} power={power} cs={cs} selected={selected} active={active} onSelect={setSelected} onNavigateTab={onNavigateTab} />
      <SummaryDetail
        openPanels={openPanels}
        onOpenPanelsChange={setOpenPanels}
        hasLga={hasLga}
        lgaSectionText={lgaSectionText}
        lgaLengthM={lgaLengthM}
        lgaDropText={lgaDropText}
        derivations={derivations}
        derivationCount={derivationCount}
        deviceLabel={deviceLabel}
        pending={pending}
        issues={issues}
        documentationRows={documentationRows}
        declaredCriteria={declaredCriteria}
        onNavigateTab={onNavigateTab}
        onGenerateDerivations={onGenerateDerivations}
      />
    </section>
  )
}

export default ProjectSummary
