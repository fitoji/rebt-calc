'use client'

import { useMemo, useRef, useState, type FormEvent, type RefObject } from 'react'
import { Copy, Download, FileJson, Pencil, Plus, RotateCcw, Save, Sparkles, Trash2, Upload } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { CroquisSeal } from '@/components/croquis-seal'
import { ProjectStatusBanner } from '@/components/project-switcher'
import type { SaveStatus } from '@/components/use-project-persistence'
import { croquisSpec } from '../lib/croquis.ts'
import { normalizeProjectSort, projectOrderKey, sortProjects, type ProjectSort } from '../lib/proyectos-sort.ts'
import {
  formatProjectUpdatedAt,
  nextProjectName,
  type ProjectRecord,
  type ProjectSummary,
} from '../lib/projects-db.ts'

export interface ProyectosTabProps {
  projects: ProjectSummary[]
  activeProjectId: string | null
  activeProject: ProjectRecord | null
  readOnly: boolean
  notice: string | null
  error: string | null
  saveStatus: SaveStatus
  onTakeControl: () => Promise<void> | void
  onCreate: (name: string) => Promise<ProjectRecord | null>
  onRename: (id: string, name: string) => Promise<ProjectRecord | null>
  onDuplicate: (id: string) => Promise<ProjectRecord | null>
  onDelete: (id: string) => Promise<boolean>
  onSelect: (id: string) => Promise<boolean>
  onSaveNow: () => Promise<boolean>
  onImportJsonFile: (file: File) => Promise<boolean>
  onImportDatabase: (bytes: Uint8Array) => Promise<boolean>
  onDownloadDatabase: () => void
  onExportJson: () => void
  projectLoad: { kind: 'ok' | 'error'; message: string } | null
  onReset: () => void
  onClear: () => void
  onLoadExamples: () => Promise<number>
  onShowDownload: () => void
  sort: ProjectSort
  onSortChange: (sort: ProjectSort) => void
}

type ActionStatus = { kind: 'ok' | 'error'; message: string } | null

function formatSavedAgo(updatedAt: number, now: number): string {
  const minutes = Math.max(0, Math.floor((now - updatedAt) / 60_000))
  if (minutes < 1) return 'hace un momento'
  if (minutes < 60) return `hace ${minutes} min`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `hace ${hours} h`
  const days = Math.floor(hours / 24)
  return `hace ${days} ${days === 1 ? 'día' : 'días'}`
}

function projectCountLabel(count: number): string {
  return `${count} ${count === 1 ? 'proyecto' : 'proyectos'}`
}

function projectSubtitle(project: ProjectSummary): string {
  const parts = [project.titular, project.emplazamiento].filter(part => part !== '')
  return parts.length > 0 ? parts.join(' · ') : 'Sin titular ni emplazamiento'
}

function panelButtonClass(extra?: string): string {
  return `h-auto rounded-control border border-panel-muted bg-transparent px-3 py-2 font-semibold text-panel-foreground hover:bg-panel-edge/60 hover:text-paper${extra ? ` ${extra}` : ''}`
}

export function ProyectosTab({
  projects,
  activeProjectId,
  activeProject,
  readOnly,
  notice,
  error,
  saveStatus,
  onTakeControl,
  onCreate,
  onRename,
  onDuplicate,
  onDelete,
  onSelect,
  onSaveNow,
  onImportJsonFile,
  onImportDatabase,
  onDownloadDatabase,
  onExportJson,
  projectLoad,
  onReset,
  onClear,
  onLoadExamples,
  onShowDownload,
  sort,
  onSortChange,
}: ProyectosTabProps) {
  const fileInput = useRef<HTMLInputElement>(null)
  const [actionStatus, setActionStatus] = useState<ActionStatus>(null)
  const [manualSaveError, setManualSaveError] = useState<string | null>(null)
  const [now] = useState(() => Date.now())

  const activeSummary = projects.find(project => project.id === activeProjectId) ?? null
  const activeName = activeSummary?.name ?? activeProject?.name ?? 'Sin proyecto'
  const failureMessage = saveStatus.state === 'error' ? (saveStatus.message || 'error de almacenamiento') : manualSaveError

  const report = (ok: boolean, okMessage: string, errorMessage: string): boolean => {
    setActionStatus(ok ? { kind: 'ok', message: okMessage } : { kind: 'error', message: errorMessage })
    return ok
  }

  const handleCreate = async () => {
    if (readOnly) return
    const name = nextProjectName(projects.map(project => project.name))
    const created = await onCreate(name)
    if (created == null) {
      report(false, '', 'No se pudo crear el proyecto.')
      return
    }
    const selected = await onSelect(created.id)
    report(selected, `Proyecto «${created.name}» creado y activo.`, 'El proyecto se creó, pero no se pudo activar.')
  }

  const handleSaveNow = async () => {
    if (readOnly) return
    setManualSaveError(null)
    const ok = await onSaveNow()
    if (!ok) setManualSaveError('no se pudo guardar en la base local')
    report(ok, 'Proyecto guardado en la base local.', 'No se pudo guardar el proyecto en la base local.')
  }

  const handleProjectFile = async (file: File | undefined) => {
    if (file == null) return
    setActionStatus(null)
    if (/\.db$/i.test(file.name)) {
      const bytes = new Uint8Array(await file.arrayBuffer())
      const ok = await onImportDatabase(bytes)
      report(ok, `Base de datos cargada desde ${file.name}. Se guardó una copia de la anterior.`, `No se pudo cargar ${file.name}. Revisa que sea una base de datos de Electro-cálculos.`)
      return
    }
    const ok = await onImportJsonFile(file)
    report(ok, `Proyecto cargado desde ${file.name}.`, `No se pudo cargar ${file.name}.`)
  }

  const handleOpen = async (project: ProjectSummary) => {
    const ok = await onSelect(project.id)
    return report(ok, `Proyecto «${project.name}» activo.`, 'No se pudo abrir el proyecto.')
  }

  const handleRename = async (project: ProjectSummary, name: string) => {
    const renamed = await onRename(project.id, name)
    return report(renamed != null, `Proyecto renombrado a «${renamed?.name ?? name}».`, 'No se pudo renombrar el proyecto.')
  }

  const handleDuplicate = async (project: ProjectSummary) => {
    const copy = await onDuplicate(project.id)
    return report(copy != null, `Proyecto duplicado como «${copy?.name ?? ''}».`, 'No se pudo duplicar el proyecto.')
  }

  const handleDelete = async (project: ProjectSummary) => {
    const ok = await onDelete(project.id)
    return report(ok, `Proyecto «${project.name}» eliminado de este navegador.`, 'No se pudo eliminar el proyecto.')
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-2">
        <h2 className="text-lg font-bold tracking-tight">Proyectos</h2>
        <p className="text-xs text-ink-faint">Elige, carga, guarda y administra los proyectos guardados en este navegador.</p>
      </div>

      <ProjectStatusBanner readOnly={readOnly} notice={notice} error={error} onTakeControl={onTakeControl} />

      <ActiveProjectPanel
        activeName={activeName}
        activeSummary={activeSummary}
        projectCount={projects.length}
        readOnly={readOnly}
        failureMessage={failureMessage}
        saveStatus={saveStatus}
        now={now}
        onCreate={() => { void handleCreate() }}
        onSaveNow={() => { void handleSaveNow() }}
        onDownloadDatabase={onDownloadDatabase}
        onExportJson={onExportJson}
      />

      {actionStatus != null && (
        <p role={actionStatus.kind === 'error' ? 'alert' : 'status'} className={actionStatus.kind === 'error' ? 'text-xs leading-5 text-danger' : 'text-xs leading-5 text-ink-faint'}>
          {actionStatus.message}
        </p>
      )}

      <SavedProjectsSection
        projects={projects}
        activeProjectId={activeProjectId}
        readOnly={readOnly}
        now={now}
        onOpen={handleOpen}
        onRename={handleRename}
        onDuplicate={handleDuplicate}
        onDelete={handleDelete}
        sort={sort}
        onSortChange={onSortChange}
      />

      <ProjectOutputsSection
        readOnly={readOnly}
        fileInput={fileInput}
        projectLoad={projectLoad}
        onPickFile={() => fileInput.current?.click()}
        onShowDownload={onShowDownload}
        onReset={onReset}
        onClear={onClear}
        onLoadExamples={onLoadExamples}
        onFileChange={file => { void handleProjectFile(file) }}
      />
    </div>
  )
}

function ProjectOutputsSection({
  readOnly, fileInput, projectLoad, onPickFile, onShowDownload, onReset, onClear, onLoadExamples, onFileChange,
}: {
  readOnly: boolean
  fileInput: RefObject<HTMLInputElement | null>
  projectLoad: { kind: 'ok' | 'error'; message: string } | null
  onPickFile: () => void
  onShowDownload: () => void
  onReset: () => void
  onClear: () => void
  onLoadExamples: () => Promise<number>
  onFileChange: (file: File | undefined) => void
}) {
  const [loadingExamples, setLoadingExamples] = useState(false)
  const [examplesStatus, setExamplesStatus] = useState<ActionStatus>(null)

  const handleLoadExamples = async () => {
    if (readOnly || loadingExamples) return
    setLoadingExamples(true)
    setExamplesStatus(null)
    try {
      const created = await onLoadExamples()
      setExamplesStatus({
        kind: 'ok',
        message: created > 0
          ? (created === 1 ? 'Se agregó 1 proyecto de ejemplo.' : `Se agregaron ${created} proyectos de ejemplo.`)
          : 'Los proyectos de ejemplo ya están en la lista.',
      })
    } catch {
      setExamplesStatus({ kind: 'error', message: 'No se pudieron cargar los proyectos de ejemplo.' })
    } finally {
      setLoadingExamples(false)
    }
  }

  return (
    <section aria-labelledby="proyectos-outputs-title" className="rounded-card border border-line bg-paper p-5 shadow-card">
      <h3 id="proyectos-outputs-title" className="text-sm font-bold">Proyecto y salidas</h3>
      <p className="mt-1 text-xs leading-5 text-ink-faint">Carga un proyecto, descarga los datos, empieza con el ejemplo o limpia los datos guardados.</p>
      <div role="group" aria-label="Proyecto y salidas" className="mt-3 flex flex-wrap gap-2">
        <Button type="button" variant="outline" className="h-auto rounded-control px-3 py-2 font-semibold" disabled={readOnly} onClick={onPickFile}>
          <Upload aria-hidden="true" className="size-3.5" />
          Cargar proyecto… (.db o .json)
        </Button>
        <Input
          ref={fileInput}
          type="file"
          accept=".db,.json,application/json,application/vnd.sqlite3,application/octet-stream"
          className="hidden"
          aria-label="Cargar proyecto (.db o .json)"
          onChange={event => {
            const file = event.target.files?.[0]
            event.target.value = ''
            onFileChange(file)
          }}
        />
        <Button type="button" variant="outline" className="h-auto rounded-control px-3 py-2 font-semibold" onClick={onShowDownload}>
          <Download aria-hidden="true" className="size-3.5" />
          Descargar datos
        </Button>
        <Button type="button" variant="outline" className="h-auto rounded-control px-3 py-2 font-semibold" onClick={onReset}>
          <RotateCcw aria-hidden="true" className="size-3.5" />
          Cargar ejemplo
        </Button>
        <Button type="button" variant="outline" className="h-auto rounded-control px-3 py-2 font-semibold" disabled={readOnly || loadingExamples} onClick={() => { void handleLoadExamples() }}>
          <Sparkles aria-hidden="true" className="size-3.5" />
          Cargar proyectos de ejemplo
        </Button>
        <Button
          variant="outline"
          className="h-auto rounded-control px-3 py-2 font-semibold"
          nativeButton={false}
          render={<a href="/ejemplos/demo.db" download><Download aria-hidden="true" className="size-3.5" />Descargar ejemplos (.db)</a>}
        />
        <Button type="button" variant="destructive" className="h-auto rounded-control px-3 py-2 font-semibold" aria-label="Limpiar datos del proyecto y memoria técnica" disabled={readOnly} onClick={onClear}>
          <Trash2 aria-hidden="true" className="size-3.5" />
          Limpiar
        </Button>
      </div>
      {examplesStatus != null && (
        <p role={examplesStatus.kind === 'error' ? 'alert' : 'status'} className={`text-xs leading-5 ${examplesStatus.kind === 'error' ? 'text-danger' : 'text-ink-faint'}`}>
          {examplesStatus.message}
        </p>
      )}
      {projectLoad && (
        <p role={projectLoad.kind === 'error' ? 'alert' : 'status'} className={`text-xs leading-5 ${projectLoad.kind === 'error' ? 'text-danger' : 'text-ink-faint'}`}>
          {projectLoad.message}
        </p>
      )}
    </section>
  )
}

function ActiveProjectPanel({
  activeName, activeSummary, projectCount, readOnly, failureMessage, saveStatus, now,
  onCreate, onSaveNow, onDownloadDatabase, onExportJson,
}: {
  activeName: string
  activeSummary: ProjectSummary | null
  projectCount: number
  readOnly: boolean
  failureMessage: string | null
  saveStatus: SaveStatus
  now: number
  onCreate: () => void
  onSaveNow: () => void
  onDownloadDatabase: () => void
  onExportJson: () => void
}) {
  const saveTitle = saveStatus.state === 'guardado'
    ? `Guardado ${formatSavedAgo(activeSummary?.updatedAt ?? now, now)}`
    : saveStatus.state === 'error'
      ? 'No se pudo guardar'
      : 'Guardando…'
  return (
    <section aria-labelledby="proyectos-active-title" className="relative isolate overflow-hidden rounded-panel bg-panel p-6 text-panel-foreground shadow-panel">
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-brand-on-panel" />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-on-panel">Proyecto activo</p>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h3 id="proyectos-active-title" className="text-[1.75rem] font-bold leading-tight tracking-tight text-paper">{activeName}</h3>
            <span className="inline-flex items-center gap-1.5 rounded-tab border border-brand-on-panel px-1.5 py-0.5 text-[11px] font-semibold uppercase leading-none tracking-[0.08em] text-brand-on-panel">
              <span aria-hidden="true" className="size-1.5 rounded-full bg-brand-on-panel" />
              Activo
            </span>
          </div>
          <dl className="mt-4 grid gap-x-6 gap-y-3 border-t border-panel-line pt-4 sm:grid-cols-2">
            <div className="min-w-0">
              <dt className="text-[11px] font-semibold uppercase tracking-[0.12em] text-panel-muted">Titular</dt>
              <dd className="mt-0.5 text-sm font-semibold text-paper">{activeSummary?.titular || '—'}</dd>
            </div>
            <div className="min-w-0">
              <dt className="text-[11px] font-semibold uppercase tracking-[0.12em] text-panel-muted">Emplazamiento</dt>
              <dd className="mt-0.5 text-sm">{activeSummary?.emplazamiento || '—'}</dd>
            </div>
            <div className="min-w-0">
              <dt className="text-[11px] font-semibold uppercase tracking-[0.12em] text-panel-muted">Última modificación</dt>
              <dd className="mt-0.5 text-sm font-semibold text-paper">
                {activeSummary == null ? '—' : formatProjectUpdatedAt(activeSummary.updatedAt, now)}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-[11px] font-semibold uppercase tracking-[0.12em] text-panel-muted">Derivaciones</dt>
              <dd className="mt-0.5 text-lg font-bold tabular-nums text-brand-on-panel">{activeSummary?.derivations ?? 0}</dd>
            </div>
          </dl>
        </div>
        <div>
          <p className="flex items-center gap-2 text-xs font-semibold text-paper">
            <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-brand-on-panel" />
            {saveTitle}
          </p>
          <p className="mt-0.5 text-[11px] text-panel-muted">
            Autoguardado activo · {projectCountLabel(projectCount)} en la base local
          </p>
          {failureMessage != null && (
            <div role="status" className="mt-3 rounded-card bg-panel-edge/60 p-3 text-xs leading-5 text-panel-foreground">
              <h4 className="text-xs font-bold text-warning-on-panel">No se pudo guardar: {failureMessage}</h4>
              <p className="mt-0.5">Los cambios siguen en esta pestaña. Descarga una copia (.db) o libera espacio en el navegador y vuelve a intentarlo.</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <Button type="button" variant="ghost" size="sm" className={panelButtonClass()} disabled={readOnly} onClick={onSaveNow}>
                  Reintentar guardado
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>

      <div role="group" aria-label="Acciones de la base de datos" className="mt-5 flex flex-wrap gap-2 border-t border-panel-line pt-4">
        <Button type="button" variant="default" className="h-auto rounded-control px-3 py-2 font-semibold" disabled={readOnly} onClick={onCreate}>
          <Plus aria-hidden="true" className="size-3.5" />
          Nuevo proyecto
        </Button>
        <Button type="button" variant="ghost" className={panelButtonClass()} disabled={readOnly || activeSummary == null} onClick={onSaveNow}>
          <Save aria-hidden="true" className="size-3.5" />
          Guardar ahora
        </Button>
        <Button type="button" variant="ghost" className={panelButtonClass()} disabled={activeSummary == null} onClick={onDownloadDatabase}>
          <Download aria-hidden="true" className="size-3.5" />
          Descargar copia (.db)
        </Button>
        <Button type="button" variant="ghost" className={panelButtonClass()} onClick={onExportJson}>
          <FileJson aria-hidden="true" className="size-3.5" />
          Exportar JSON
        </Button>
      </div>
    </section>
  )
}

function SavedProjectsSection({
  projects, activeProjectId, readOnly, now, onOpen, onRename, onDuplicate, onDelete, sort, onSortChange,
}: {
  projects: ProjectSummary[]
  activeProjectId: string | null
  readOnly: boolean
  now: number
  onOpen: (project: ProjectSummary) => Promise<boolean>
  onRename: (project: ProjectSummary, name: string) => Promise<boolean>
  onDuplicate: (project: ProjectSummary) => Promise<boolean>
  onDelete: (project: ProjectSummary) => Promise<boolean>
  sort: ProjectSort
  onSortChange: (sort: ProjectSort) => void
}) {
  // El orden visible se congela mientras no cambien el criterio, los ids y los
  // nombres: abrir un proyecto dispara el autoguardado, que toca `updatedAt` y
  // con «Más recientes» movería la tarjeta recién abierta al principio.
  const orderKey = projectOrderKey(projects, sort)
  const orderedIds = useMemo(
    () => sortProjects(projects, sort).map(project => project.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- la clave ya resume criterio, ids y nombres
    [orderKey],
  )
  const byId = new Map(projects.map(project => [project.id, project]))
  const sortedProjects = orderedIds
    .map(id => byId.get(id))
    .filter((project): project is ProjectSummary => project != null)
  const activeCount = projects.filter(project => project.active).length

  return (
    <section aria-labelledby="proyectos-list-title">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h3 id="proyectos-list-title" className="text-sm font-bold">Proyectos guardados</h3>
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-xs text-ink-faint">
            {projectCountLabel(projects.length)} · {activeCount} activo
          </p>
          <span className="flex items-center gap-1.5">
            <label htmlFor="proyectos-sort" className="text-xs text-ink-faint">Ordenar por</label>
            <select
              id="proyectos-sort"
              className="h-8 rounded-control border border-line bg-transparent px-2.5 text-sm text-ink-strong"
              value={sort}
              onChange={event => onSortChange(normalizeProjectSort(event.target.value))}
            >
              <option value="recent">Más recientes</option>
              <option value="oldest">Más antiguos</option>
              <option value="alpha">A–Z</option>
            </select>
          </span>
        </div>
      </div>

      {sortedProjects.length === 0 ? (
        <p className="mt-3 rounded-card border border-line bg-paper p-5 text-sm text-ink-faint shadow-card">Todavía no hay proyectos guardados.</p>
      ) : (
        <div className="mt-3 grid gap-4 lg:grid-cols-3">
          {sortedProjects.map(project => (
            <ProjectCard
              key={project.id}
              project={project}
              isActive={project.id === activeProjectId || project.active}
              readOnly={readOnly}
              now={now}
              onOpen={() => onOpen(project)}
              onRename={name => onRename(project, name)}
              onDuplicate={() => onDuplicate(project)}
              onDelete={() => onDelete(project)}
            />
          ))}
        </div>
      )}
    </section>
  )
}

function ProjectCard({
  project, isActive, readOnly, now, onOpen, onRename, onDuplicate, onDelete,
}: {
  project: ProjectSummary
  isActive: boolean
  readOnly: boolean
  now: number
  onOpen: () => Promise<boolean>
  onRename: (name: string) => Promise<boolean>
  onDuplicate: () => Promise<boolean>
  onDelete: () => Promise<boolean>
}) {
  const [renaming, setRenaming] = useState(false)
  const [draft, setDraft] = useState(project.name)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const headingId = `proyecto-card-${project.id}`

  const startRename = () => {
    setConfirmingDelete(false)
    setDraft(project.name)
    setRenaming(true)
  }

  const submitRename = async (event: FormEvent) => {
    event.preventDefault()
    if (draft.trim() === '') return
    const ok = await onRename(draft.trim())
    if (ok) setRenaming(false)
  }

  const confirmDelete = async () => {
    const ok = await onDelete()
    if (ok) setConfirmingDelete(false)
  }

  return (
    <article
      aria-labelledby={headingId}
      className={`relative flex min-w-0 flex-col gap-2 rounded-card border bg-paper px-5 py-4 shadow-card${isActive ? ' border-brand ring-1 ring-brand' : ' border-line transition-colors hover:border-brand-line hover:bg-brand-soft/40'}`}
    >
      <div className="flex items-start justify-between gap-2">
        {renaming ? (
          <form className="relative z-10 flex min-w-0 flex-1 flex-col gap-2" onSubmit={event => { void submitRename(event) }}>
            <Input
              value={draft}
              onChange={event => setDraft(event.target.value)}
              aria-label={`Nuevo nombre para ${project.name}`}
              autoFocus
            />
            <div className="flex flex-wrap gap-2">
              <Button type="submit" size="sm" variant="default" className="h-auto rounded-control px-2.5 py-1.5">Guardar</Button>
              <Button type="button" size="sm" variant="outline" className="h-auto rounded-control px-2.5 py-1.5" onClick={() => setRenaming(false)}>Cancelar</Button>
            </div>
          </form>
        ) : (
          <h4 id={headingId} className="min-w-0 text-sm font-bold leading-snug">
            <button
              type="button"
              className="rounded-control text-left after:absolute after:inset-0 after:content-[''] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
              disabled={isActive || readOnly || renaming || confirmingDelete}
              onClick={() => { void onOpen() }}
            >
              {project.name}
            </button>
          </h4>
        )}
        <div className="flex shrink-0 items-center gap-1.5">
          {isActive && (
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-tab border border-brand bg-brand-soft px-1.5 py-0.5 text-[11px] font-semibold uppercase leading-none tracking-[0.08em] text-brand-ink">
              <span aria-hidden="true" className="size-1.5 rounded-full bg-brand" />
              Activo
            </span>
          )}
          <CroquisSeal spec={croquisSpec(project.croquis)} />
        </div>
      </div>

      <p className="flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-ink-faint tabular-nums">
        <span>Última modificación <b className="font-semibold text-ink">{formatProjectUpdatedAt(project.updatedAt, now)}</b></span>
        <span><b className="font-semibold text-ink">{project.derivations}</b> {project.derivations === 1 ? 'derivación' : 'derivaciones'}</span>
      </p>
      <p className="text-[11px] text-ink-faint">{projectSubtitle(project)}</p>

      {confirmingDelete ? (
        <div role="group" aria-label="Confirmar eliminación de proyecto" className="relative z-10 mt-auto rounded-card border border-danger bg-warning-soft p-3">
          <p className="text-xs leading-5">
            <strong className="font-bold">¿Eliminar «{project.name}»?</strong> Se borra de este navegador y no se puede deshacer.
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button type="button" size="sm" variant="destructive" className="h-auto rounded-control px-2.5 py-1.5" disabled={readOnly} onClick={() => { void confirmDelete() }}>
              Eliminar proyecto
            </Button>
            <Button type="button" size="sm" variant="outline" className="h-auto rounded-control px-2.5 py-1.5" onClick={() => setConfirmingDelete(false)}>
              Cancelar
            </Button>
          </div>
        </div>
      ) : (
        <div className="relative z-10 mt-auto flex flex-wrap gap-1.5 pt-2">
          <Button type="button" size="sm" variant="outline" className="h-auto rounded-control px-2.5 py-1.5" disabled={isActive || readOnly} onClick={() => { void onOpen() }}>
            Abrir
          </Button>
          <Button type="button" size="sm" variant="ghost" className="h-auto rounded-control px-2.5 py-1.5" disabled={readOnly} onClick={startRename}>
            <Pencil aria-hidden="true" className="size-3" />
            Renombrar
          </Button>
          <Button type="button" size="sm" variant="ghost" className="h-auto rounded-control px-2.5 py-1.5" disabled={readOnly} onClick={() => { void onDuplicate() }}>
            <Copy aria-hidden="true" className="size-3" />
            Duplicar
          </Button>
          <Button type="button" size="sm" variant="ghost" className="h-auto rounded-control px-2.5 py-1.5 text-danger" disabled={readOnly} onClick={() => { setRenaming(false); setConfirmingDelete(true) }}>
            <Trash2 aria-hidden="true" className="size-3" />
            Eliminar
          </Button>
        </div>
      )}
    </article>
  )
}
