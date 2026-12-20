'use client'

import { useState, type ComponentType, type FormEvent } from 'react'
import { Menu } from '@base-ui/react/menu'
import { Check, ChevronDown, Copy, FolderOpen, FolderPlus, Pencil, ShieldAlert, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import type { ProjectRecord, ProjectSummary } from '../lib/projects-db.ts'

export interface ProjectSwitcherProps {
  projects: ProjectSummary[]
  activeProjectId: string | null
  readOnly: boolean
  error: string | null
  onCreate: (name: string) => Promise<ProjectRecord | null>
  onRename: (id: string, name: string) => Promise<ProjectRecord | null>
  onDuplicate: (id: string) => Promise<ProjectRecord | null>
  onDelete: (id: string) => Promise<boolean>
  onSelect: (id: string) => Promise<boolean>
}

type NameDialogState =
  | { mode: 'create'; name: string }
  | { mode: 'rename'; id: string; name: string }

export interface ProjectStatusBannerProps {
  readOnly: boolean
  notice: string | null
  error: string | null
  onTakeControl: () => Promise<void> | void
}

export function ProjectStatusBanner({ readOnly, notice, error, onTakeControl }: ProjectStatusBannerProps) {
  if (!readOnly && notice == null && error == null) return null

  return (
    <div className="mb-4 flex flex-col gap-2">
      {readOnly && (
        <div role="alert" className="flex flex-col gap-3 rounded-card border border-line bg-warning-soft p-4 text-sm leading-6 text-warning-ink sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-start gap-2">
            <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span><strong className="font-semibold">El proyecto está abierto en otra pestaña.</strong> Esta pestaña queda en solo lectura hasta que tomes el control.</span>
          </p>
          <Button
            type="button"
            variant="outline"
            className="h-auto shrink-0 rounded-control px-4 py-2 font-semibold"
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

export function ProjectSwitcher({
  projects,
  activeProjectId,
  readOnly,
  error,
  onCreate,
  onRename,
  onDuplicate,
  onDelete,
  onSelect,
}: ProjectSwitcherProps) {
  const [nameDialog, setNameDialog] = useState<NameDialogState | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<ProjectSummary | null>(null)
  const active = projects.find(project => project.id === activeProjectId) ?? null
  const activeName = active?.name ?? 'Sin proyecto'

  const selectProject = (value: unknown) => {
    if (readOnly || typeof value !== 'string' || value === activeProjectId) return
    void onSelect(value)
  }

  const submitName = async (name: string): Promise<boolean> => {
    if (nameDialog == null) return false
    if (nameDialog.mode === 'create') {
      const created = await onCreate(name)
      if (created == null) return false
      await onSelect(created.id)
      return true
    }
    const renamed = await onRename(nameDialog.id, name)
    return renamed != null
  }

  const confirmDelete = async (): Promise<boolean> => {
    if (deleteTarget == null) return false
    return onDelete(deleteTarget.id)
  }

  return (
    <>
      <Menu.Root>
        <Menu.Trigger
          render={
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-auto max-w-56 gap-2 rounded-control border-line bg-paper px-3 py-2 font-semibold text-ink shadow-card"
              aria-label={`Cambiar de proyecto. Activo: ${activeName}`}
              title="Cambiar de proyecto"
            />
          }
        >
          <span className="flex min-w-0 items-center gap-2">
            <FolderOpen className="size-3.5 shrink-0 text-ink-faint" aria-hidden="true" />
            <span className="truncate">{activeName}</span>
          </span>
          <ChevronDown className="size-3.5 shrink-0 text-ink-faint" aria-hidden="true" />
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner side="bottom" align="end" sideOffset={6} className="isolate z-50">
            <Menu.Popup
              aria-label="Proyectos"
              className="max-h-(--available-height) w-72 origin-(--transform-origin) overflow-y-auto rounded-panel border border-line bg-paper p-1.5 text-ink shadow-panel outline-none"
            >
              <p className="px-2.5 pb-1 pt-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-faint">Proyectos</p>
              <Menu.RadioGroup
                value={activeProjectId ?? ''}
                onValueChange={selectProject}
                className="flex flex-col gap-0.5"
              >
                {projects.map(project => (
                  <Menu.RadioItem
                    key={project.id}
                    value={project.id}
                    label={project.name}
                    disabled={readOnly}
                    closeOnClick
                    className="flex w-full cursor-default items-center gap-2 rounded-control px-2.5 py-2 text-left text-sm outline-none select-none data-highlighted:bg-control-hover data-disabled:pointer-events-none data-disabled:opacity-50"
                  >
                    <span className="min-w-0 flex-1 truncate">{project.name}</span>
                    {project.id === activeProjectId && <span className="shrink-0 text-[11px] font-semibold text-brand">Activo</span>}
                    <Menu.RadioItemIndicator className="flex size-4 shrink-0 items-center justify-center text-brand">
                      <Check className="size-3.5" aria-hidden="true" />
                    </Menu.RadioItemIndicator>
                  </Menu.RadioItem>
                ))}
              </Menu.RadioGroup>
              {readOnly && (
                <p className="px-2.5 py-1.5 text-xs leading-5 text-ink-faint">Solo lectura: tomá el control para editar proyectos.</p>
              )}
              <hr className="my-1 h-px border-0 bg-line" />
              <div className="flex flex-col gap-0.5">
                <ProjectAction
                  label="Nuevo proyecto"
                  icon={FolderPlus}
                  disabled={readOnly}
                  onSelect={() => setNameDialog({ mode: 'create', name: '' })}
                />
                <ProjectAction
                  label="Renombrar proyecto activo"
                  icon={Pencil}
                  disabled={readOnly || active == null}
                  onSelect={() => { if (active != null) setNameDialog({ mode: 'rename', id: active.id, name: active.name }) }}
                />
                <ProjectAction
                  label="Duplicar proyecto activo"
                  icon={Copy}
                  disabled={readOnly || active == null}
                  onSelect={() => { if (active != null) void onDuplicate(active.id) }}
                />
                <ProjectAction
                  label="Eliminar proyecto activo"
                  icon={Trash2}
                  danger
                  disabled={readOnly || active == null}
                  onSelect={() => { if (active != null) setDeleteTarget(active) }}
                />
              </div>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
      {nameDialog != null && (
        <ProjectNameDialog
          key={`${nameDialog.mode}:${nameDialog.mode === 'rename' ? nameDialog.id : 'new'}`}
          mode={nameDialog.mode}
          initialName={nameDialog.name}
          error={error}
          onClose={() => setNameDialog(null)}
          onSubmit={submitName}
        />
      )}
      {deleteTarget != null && (
        <ProjectDeleteDialog
          key={deleteTarget.id}
          projectName={deleteTarget.name}
          error={error}
          onClose={() => setDeleteTarget(null)}
          onConfirm={confirmDelete}
        />
      )}
    </>
  )
}

function ProjectAction({ label, icon: Icon, danger = false, disabled, onSelect }: {
  label: string
  icon: ComponentType<{ className?: string }>
  danger?: boolean
  disabled: boolean
  onSelect: () => void
}) {
  return (
    <Menu.Item
      label={label}
      disabled={disabled}
      onClick={onSelect}
      className={cn(
        'flex w-full cursor-default items-center gap-2 rounded-control px-2.5 py-2 text-left text-sm outline-none select-none data-highlighted:bg-control-hover data-disabled:pointer-events-none data-disabled:opacity-50',
        danger && 'text-danger',
      )}
    >
      <Icon className="size-4 shrink-0" aria-hidden="true" />
      <span className="min-w-0 flex-1 truncate">{label}</span>
    </Menu.Item>
  )
}

function ProjectNameDialog({ mode, initialName, error, onClose, onSubmit }: {
  mode: 'create' | 'rename'
  initialName: string
  error: string | null
  onClose: () => void
  onSubmit: (name: string) => Promise<boolean>
}) {
  const [name, setName] = useState(initialName)
  const [busy, setBusy] = useState(false)
  const [attempted, setAttempted] = useState(false)
  const title = mode === 'create' ? 'Nuevo proyecto' : 'Renombrar proyecto'
  const submitLabel = mode === 'create' ? 'Crear proyecto' : 'Guardar nombre'

  const close = () => {
    if (!busy) onClose()
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setAttempted(true)
    let ok = false
    try {
      ok = await onSubmit(name)
    } finally {
      setBusy(false)
    }
    if (ok) onClose()
  }

  return (
    <Dialog open onOpenChange={open => { if (!open) close() }}>
      <DialogContent showCloseButton={false} className="gap-0 rounded-panel bg-paper p-6 text-ink shadow-panel ring-0 sm:max-w-md">
        <DialogTitle className="text-xl font-bold text-ink">{title}</DialogTitle>
        <DialogDescription className="mt-1 text-sm text-ink-faint">
          {mode === 'create'
            ? 'El proyecto nuevo se agrega a la lista de este navegador.'
            : 'El nombre se guarda en el proyecto activo y en este navegador.'}
        </DialogDescription>
        <form className="mt-5 flex flex-col gap-4" onSubmit={handleSubmit}>
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-ink-faint">Nombre del proyecto</span>
            <Input
              value={name}
              onChange={event => setName(event.target.value)}
              aria-label="Nombre del proyecto"
              aria-invalid={attempted && error != null ? true : undefined}
              autoFocus
            />
          </label>
          {attempted && error != null && <p role="alert" className="text-sm font-semibold leading-5 text-danger">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={close} disabled={busy}>Cancelar</Button>
            <Button type="submit" variant="default" disabled={busy}>{busy ? 'Guardando…' : submitLabel}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function ProjectDeleteDialog({ projectName, error, onClose, onConfirm }: {
  projectName: string
  error: string | null
  onClose: () => void
  onConfirm: () => Promise<boolean>
}) {
  const [busy, setBusy] = useState(false)
  const [attempted, setAttempted] = useState(false)

  const close = () => {
    if (!busy) onClose()
  }

  const handleConfirm = async () => {
    if (busy) return
    setBusy(true)
    setAttempted(true)
    let ok = false
    try {
      ok = await onConfirm()
    } finally {
      setBusy(false)
    }
    if (ok) onClose()
  }

  return (
    <Dialog open onOpenChange={open => { if (!open) close() }}>
      <DialogContent showCloseButton={false} className="gap-0 rounded-panel bg-paper p-6 text-ink shadow-panel ring-0 sm:max-w-md">
        <DialogTitle className="text-xl font-bold text-ink">Eliminar proyecto</DialogTitle>
        <DialogDescription className="mt-1 text-sm leading-6 text-ink-faint">
          Se eliminará «{projectName}» de este navegador. Esta acción no se puede deshacer.
        </DialogDescription>
        {attempted && error != null && <p role="alert" className="mt-3 text-sm font-semibold leading-5 text-danger">{error}</p>}
        <div className="mt-5 flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={close} disabled={busy}>Cancelar</Button>
          <Button type="button" variant="destructive" onClick={() => { void handleConfirm() }} disabled={busy}>
            {busy ? 'Eliminando…' : 'Eliminar proyecto'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
