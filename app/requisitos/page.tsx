'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, Info, TriangleAlert } from 'lucide-react'
import { loadCalculatorInputs, loadDocumentationSnapshot } from '@/lib/calculator-storage.ts'
import { classifyDocumentation } from '@/lib/project-documentation.ts'
import { classifyInspection } from '@/lib/inspection.ts'
import { NORMATIVE_REGISTRY } from '@/lib/normative-tables.ts'
import { formatPower, isPowerUnit } from '@/lib/power-units.ts'
import { formatGroupComparison, formatGroupLimit, formatGroupValue } from '@/lib/documentation-format.ts'
import { BOE_REBT } from '@/components/source-note'
import { SiteFooter } from '@/components/site-footer'
import { SiteHeader } from '@/components/site-header'

/** La instantánea derivada que escribe el cálculo; la página no la recalcula. */
type Snapshot = NonNullable<ReturnType<typeof loadDocumentationSnapshot>>
/** Los datos de documentación que viajan con la previsión. */
type Documentation = NonNullable<ReturnType<typeof loadCalculatorInputs>>['documentation']
/** Una fila del veredicto: la que emite el clasificador, sin reinterpretarla. */
type Group = ReturnType<typeof classifyDocumentation>['groups'][number]
type Verdict = ReturnType<typeof classifyDocumentation>['verdict']
/** Una fila de la lista de inspección inicial de la ITC-BT-05 §4.1. */
type InspectionGroup = ReturnType<typeof classifyInspection>['groups'][number]

/** La única respuesta de la página, con las palabras de la instrucción. */
const VERDICT_LABEL: Record<Verdict, string> = {
  proyecto: 'Requiere proyecto',
  'memoria-tecnica': 'Solo memoria técnica de diseño',
}

type PageState = {
  snapshot: Snapshot | null
  documentation: Documentation
  /** La unidad con la que la previsión se lee en la calculadora; el guardado sigue en vatios. */
  powerUnit: 'W' | 'kW'
}

/** Parámetros de cálculo: la única fuente de la preferencia de unidades. */
const SETTINGS_STORAGE_KEY = 'electrocalc-settings'

/** La unidad elegida en los parámetros, con el vatío como valor por defecto. */
function readPowerUnit(storage: Storage): 'W' | 'kW' {
  try {
    const parsed = JSON.parse(storage.getItem(SETTINGS_STORAGE_KEY) ?? 'null')
    return isPowerUnit(parsed?.powerUnit) ? parsed.powerUnit : 'W'
  } catch {
    return 'W'
  }
}

function readState(): PageState {
  if (typeof window === 'undefined') return { snapshot: null, documentation: undefined, powerUnit: 'W' }
  try {
    return {
      snapshot: loadDocumentationSnapshot(window.localStorage),
      documentation: loadCalculatorInputs(window.localStorage)?.documentation,
      powerUnit: readPowerUnit(window.localStorage),
    }
  } catch {
    return { snapshot: null, documentation: undefined, powerUnit: 'W' }
  }
}

/** El valor de una fila de inspección: una potencia en vatios o su criterio. */
function inspectionValueText(group: InspectionGroup, powerUnit: 'W' | 'kW') {
  if (typeof group.value !== 'number') return group.value
  return formatPower(group.value, powerUnit)
}

function useRequisitosState(): PageState {
  const [state, setState] = useState<PageState>({ snapshot: null, documentation: undefined, powerUnit: 'W' })

  useEffect(() => {
    let current = ''
    const update = () => {
      const next = readState()
      const serialized = JSON.stringify(next)
      // Skip repaint when the stored project has not changed.
      if (serialized === current) return
      current = serialized
      setState(next)
    }
    update()
    const onStorage = () => update()
    window.addEventListener('storage', onStorage)
    // Poll lightly for same-tab changes (localStorage events do not fire in same tab).
    const interval = window.setInterval(update, 2000)
    return () => {
      window.removeEventListener('storage', onStorage)
      window.clearInterval(interval)
    }
  }, [])

  return state
}

function useRequisitosDerived(state: PageState) {
  // Single source of truth for this page: classify the saved load forecast.
  const classification = useMemo(
    () => (state.snapshot ? classifyDocumentation({ ...state.snapshot, documentation: state.documentation }) : null),
    [state],
  )

  const decidingGroupIds = new Set(classification?.decidingGroups ?? [])
  const deciding = classification
    ? classification.groups.filter(group => decidingGroupIds.has(group.id))
    : []
  const requiresProject = classification?.verdict === 'proyecto'
  // Inspection group h depends on the EV charging criterion (ITC-BT-04 §3.1 z),
  // not on the building verdict.
  const irveRequiresProject = classification?.groups.find(group => group.id === 'z')?.requiresProject === true
  // Parking spaces decide the ITC-BT-05 §4.1 group c exemption (fewer than 25 spaces).
  const parkingSpaces = (state.snapshot?.garages ?? []).reduce((sum, garage) => sum + (garage.plazas ?? 0), 0)
  const inspection = useMemo(
    () => state.snapshot
      ? classifyInspection({
        totalW: state.snapshot.totalW,
        localTypes: state.snapshot.localTypes,
        irvePowerW: state.snapshot.irvePowerW,
        documentation: state.documentation,
        requiresProject,
        irveRequiresProject,
        parkingSpaces,
      })
      : null,
    [state, requiresProject, irveRequiresProject, parkingSpaces],
  )

  const inspectionDecidingIds = new Set(inspection?.decidingGroups ?? [])
  return {
    classification,
    deciding,
    requiresProject,
    inspection,
    inspectionQuote: NORMATIVE_REGISTRY['inspection.initial'].values.quote,
    inspected: inspection?.verdict === 'inspeccion',
    inspectionDeciding: inspection ? inspection.groups.filter(group => inspectionDecidingIds.has(group.id)) : [],
  }
}

type Classification = NonNullable<ReturnType<typeof classifyDocumentation>>
type Inspection = NonNullable<ReturnType<typeof classifyInspection>>
type PowerUnitValue = 'W' | 'kW'

function RequisitosIntro() {
  return (
    <div className="max-w-3xl">
      <p className="mb-2 text-xs font-bold uppercase tracking-[0.22em] text-brand">ITC-BT-04 · Documentación exigible</p>
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">¿Proyecto o memoria técnica de diseño?</h1>
      <p className="mt-4 text-base leading-7 text-ink-subtle">
        Esta página responde una sola pregunta sobre el edificio que estás calculando: si su previsión de cargas cae en alguno de los grupos de la ITC-BT-04 §3.1 y exige <strong className="text-ink">proyecto</strong>, o si no llega a ninguno y basta una <strong className="text-ink">memoria técnica de diseño</strong> (§4). No repite la previsión: clasifica la que ya guarda la calculadora.
      </p>
    </div>
  )
}

function RequisitosMissing() {
  return (
    <section aria-labelledby="falta-title" className="mt-10 max-w-3xl rounded-card border border-line bg-paper p-6 shadow-card">
      <h2 id="falta-title" className="flex items-center gap-2 text-xl font-bold tracking-tight">
        <Info aria-hidden="true" className="size-5 text-brand" />
        Qué falta
      </h2>
      <p className="mt-3 text-sm leading-6 text-ink-subtle">
        Todavía no hay previsión de cargas guardada, así que no hay nada que clasificar. El veredicto se calcula con la previsión del edificio —potencia total prevista, viviendas, locales, garajes y recarga de vehículo eléctrico— y con los datos de documentación que se editan dentro de la previsión. Hay que completarla primero en la calculadora; al volver, esta página se actualiza sola.
      </p>
      <Link href="/" className="mt-5 inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-brand-on-panel transition-colors hover:bg-brand-mark">
        <ArrowLeft aria-hidden="true" className="size-4" />
        Completar la previsión de cargas
      </Link>
    </section>
  )
}

function RequisitosVerdict({ classification, deciding, requiresProject }: { classification: Classification; deciding: Group[]; requiresProject: boolean }) {
  return (
    <section
      aria-labelledby="veredicto-title"
      className={`mt-10 max-w-3xl rounded-card border p-6 shadow-card sm:p-8 ${requiresProject ? 'border-brand-line bg-brand-soft' : 'border-line bg-paper'}`}
    >
      <h2 id="veredicto-title" className="text-xs font-bold uppercase tracking-[0.22em] text-brand">Veredicto</h2>
      <p className={`mt-3 text-3xl font-bold tracking-tight sm:text-4xl ${requiresProject ? 'text-brand-ink' : 'text-ink'}`}>
        {VERDICT_LABEL[classification.verdict]}
      </p>
      <p className="mt-3 text-sm leading-6 text-ink-subtle">
        {requiresProject
          ? `La previsión entra en ${deciding.length === 1 ? 'un grupo' : 'varios grupos'} de la ITC-BT-04 §3.1 que exigen proyecto. Cuando la instalación cae en más de un grupo se aplica el criterio más exigente (§3.3).`
          : 'Ningún grupo de la ITC-BT-04 §3.1 exige proyecto para esta previsión, así que la instalación queda en el §4 y basta la memoria técnica de diseño.'}
      </p>
    </section>
  )
}

function RequisitosWhy({ classification, deciding, requiresProject, powerUnit }: { classification: Classification; deciding: Group[]; requiresProject: boolean; powerUnit: PowerUnitValue }) {
  return (
    <section aria-labelledby="porque-title" className="mt-12 max-w-3xl">
      <h2 id="porque-title" className="text-xl font-bold tracking-tight">Por qué</h2>
      {requiresProject ? (
        <ul className="mt-4 space-y-3">
          {deciding.map(group => (
            <li key={group.id} className="rounded-card border border-line bg-paper p-4 shadow-card">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-tab border border-brand-line bg-brand-soft px-1.5 py-0.5 font-mono text-[11px] leading-none tracking-[0.08em] text-brand-ink">§3.1 {group.id}</span>
                <p className="font-semibold text-ink">{group.title}</p>
              </div>
              <p className="mt-2 text-sm leading-6 text-ink-subtle">
                <strong className="tabular-nums text-ink">{formatGroupComparison(group, powerUnit)}</strong>
              </p>
              <p className="mt-1 text-xs text-ink-faint">Fuente: {group.source}</p>
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-4 rounded-card border border-line bg-paper p-4 shadow-card">
          <p className="flex items-start gap-2 text-sm leading-6 text-ink-subtle">
            <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-brand" />
            <span>
              Ningún grupo de la ITC-BT-04 §3.1 exige proyecto con esta previsión: los que aplican quedan por debajo de su límite o no tienen umbral de potencia que alcanzar. La instalación cae entonces en el §4 —«Requerirán Memoria Técnica de Diseño todas las instalaciones sean nuevas, ampliaciones o modificaciones no incluidas en los grupos indicados en el apartado 3»—, así que basta la memoria técnica de diseño.
            </span>
          </p>
          <p className="mt-2 text-xs text-ink-faint">Fuente: {classification.source} · §4</p>
        </div>
      )}
    </section>
  )
}

function RequisitosInspectionVerdict({ inspected, inspectionDeciding }: { inspected: boolean; inspectionDeciding: InspectionGroup[] }) {
  return (
    <section
      aria-labelledby="inspeccion-veredicto-title"
      className={`mt-4 rounded-card border p-6 shadow-card sm:p-8 ${inspected ? 'border-brand-line bg-brand-soft' : 'border-line bg-paper'}`}
    >
      <h3 id="inspeccion-veredicto-title" className="text-xs font-bold uppercase tracking-[0.22em] text-brand">Veredicto de inspección</h3>
      <p className={`mt-3 text-2xl font-bold tracking-tight sm:text-3xl ${inspected ? 'text-brand-ink' : 'text-ink'}`}>
        {inspected ? 'Será objeto de inspección inicial' : 'No entra en la lista de inspección inicial'}
      </p>
      <p className="mt-3 text-sm leading-6 text-ink-subtle">
        {inspected
          ? `La previsión entra en ${inspectionDeciding.length === 1 ? 'un grupo' : 'varios grupos'} de la ITC-BT-05 §4.1. Con la instalación ejecutada, la inspección es previa a la documentación ante el órgano competente.`
          : 'Ningún grupo de la ITC-BT-05 §4.1 alcanza esta previsión; la lista no la marca para inspección inicial.'}
      </p>
    </section>
  )
}

function RequisitosInspectionDeciding({ inspectionDeciding, powerUnit }: { inspectionDeciding: InspectionGroup[]; powerUnit: PowerUnitValue }) {
  return (
    <ul className="mt-4 space-y-3">
      {inspectionDeciding.map(group => (
        <li key={group.id} className="rounded-card border border-line bg-paper p-4 shadow-card">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-tab border border-brand-line bg-brand-soft px-1.5 py-0.5 font-mono text-[11px] leading-none tracking-[0.08em] text-brand-ink">§4.1 {group.id}</span>
            <p className="font-semibold text-ink">{group.title}</p>
          </div>
          <p className="mt-2 text-sm leading-6 text-ink-subtle">
            <strong className="tabular-nums text-ink">{inspectionValueText(group, powerUnit)} · {group.limit}</strong>
          </p>
          <p className="mt-1 text-xs text-ink-faint">Fuente: {group.source}</p>
        </li>
      ))}
    </ul>
  )
}

function RequisitosInspectionTable({ inspection, powerUnit }: { inspection: Inspection; powerUnit: PowerUnitValue }) {
  return (
    <div className="mt-4 overflow-x-auto rounded-card border border-line bg-paper shadow-card">
      <table className="w-full min-w-[48rem] text-left text-sm">
        <caption className="sr-only">Grupos de la ITC-BT-05 §4.1 evaluados sobre la previsión de cargas guardada</caption>
        <thead className="border-b border-line bg-surface-muted text-xs font-semibold uppercase tracking-wide text-ink-faint">
          <tr>
            <th scope="col" className="px-4 py-3">Grupo</th>
            <th scope="col" className="px-4 py-3">Instalación</th>
            <th scope="col" className="px-4 py-3">¿Aplica?</th>
            <th scope="col" className="px-4 py-3">Valor</th>
            <th scope="col" className="px-4 py-3">Límite</th>
            <th scope="col" className="px-4 py-3">Inspección</th>
          </tr>
        </thead>
        <tbody>
          {inspection.groups.map(group => (
            <tr key={group.id} className="border-b border-line last:border-0">
              <th scope="row" className="px-4 py-3 font-mono text-xs font-semibold text-ink">§4.1 {group.id}</th>
              <td className="px-4 py-3 text-ink-subtle">{group.title}</td>
              <td className="px-4 py-3 text-ink-subtle">{group.applies ? 'Sí' : 'No'}</td>
              <td className="px-4 py-3 tabular-nums text-ink">{inspectionValueText(group, powerUnit)}</td>
              <td className="px-4 py-3 text-ink-subtle">{group.limit}</td>
              <td className={`px-4 py-3 font-semibold ${group.requiresInspection ? 'text-brand' : 'text-ink-faint'}`}>{group.requiresInspection ? 'Sí' : 'No'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function RequisitosInspection({ inspection, inspectionQuote, inspected, inspectionDeciding, powerUnit }: { inspection: Inspection; inspectionQuote: string; inspected: boolean; inspectionDeciding: InspectionGroup[]; powerUnit: PowerUnitValue }) {
  return (
    <section aria-labelledby="inspeccion-title" className="mt-12 max-w-3xl">
      <h2 id="inspeccion-title" className="text-xl font-bold tracking-tight">Inspección inicial</h2>
      <p className="mt-2 max-w-3xl text-sm leading-6 text-ink-subtle">
        Independiente del veredicto de proyecto: la lista de la ITC-BT-05 §4.1 marca qué instalaciones ejecutadas se inspeccionan antes de documentarse ante el órgano competente. «{inspectionQuote}»
      </p>
      <p className="mt-2 max-w-3xl text-sm leading-6 text-ink-subtle">
        Los grupos §4.1 a y d hablan de «potencia instalada» y aquí se comparan contra la <strong className="text-ink">potencia total prevista P</strong>, que ya lleva los coeficientes de simultaneidad. Es una hipótesis declarada de este programa, no una prescripción: la potencia instalada real es la suma de las potencias nominales de los receptores, que el proyecto no declara uno a uno. Una instalación muy electrificada puede superar el umbral con la potencia instalada y no con la prevista.
      </p>
      <RequisitosInspectionVerdict inspected={inspected} inspectionDeciding={inspectionDeciding} />
      {inspected && <RequisitosInspectionDeciding inspectionDeciding={inspectionDeciding} powerUnit={powerUnit} />}
      <RequisitosInspectionTable inspection={inspection} powerUnit={powerUnit} />
    </section>
  )
}

function RequisitosGroupsTable({ classification, powerUnit }: { classification: Classification; powerUnit: PowerUnitValue }) {
  return (
    <section aria-labelledby="tabla-title" className="mt-12">
      <h2 id="tabla-title" className="text-xl font-bold tracking-tight">Tabla completa de grupos</h2>
      <p className="mt-2 max-w-3xl text-sm leading-6 text-ink-subtle">
        Los quince grupos de la ITC-BT-04 §3.1 con el valor de esta previsión frente a su límite, para poder auditar el veredicto grupo a grupo. «No aplica» significa que la instalación no entra en ese grupo.
      </p>
      <div className="mt-4 overflow-x-auto rounded-card border border-line bg-paper shadow-card">
        <table className="w-full min-w-[52rem] text-left text-sm">
          <caption className="sr-only">Grupos de la ITC-BT-04 §3.1 evaluados sobre la previsión de cargas guardada</caption>
          <thead className="border-b border-line bg-surface-muted text-xs font-semibold uppercase tracking-wide text-ink-faint">
            <tr>
              <th scope="col" className="px-4 py-3">Grupo</th>
              <th scope="col" className="px-4 py-3">Instalación</th>
              <th scope="col" className="px-4 py-3">¿Aplica?</th>
              <th scope="col" className="px-4 py-3">Valor</th>
              <th scope="col" className="px-4 py-3">Límite</th>
              <th scope="col" className="px-4 py-3">Exige proyecto</th>
            </tr>
          </thead>
          <tbody>
            {classification.groups.map(group => (
              <tr key={group.id} className="border-b border-line last:border-0">
                <th scope="row" className="px-4 py-3 font-mono text-xs font-semibold text-ink">§3.1 {group.id}</th>
                <td className="px-4 py-3 text-ink-subtle">{group.title}</td>
                <td className="px-4 py-3 text-ink-subtle">{group.applies ? 'Sí' : 'No'}</td>
                <td className="px-4 py-3 tabular-nums text-ink">{formatGroupValue(group, powerUnit)}</td>
                <td className="px-4 py-3 text-ink-subtle">{formatGroupLimit(group)}</td>
                <td className={`px-4 py-3 font-semibold ${group.requiresProject ? 'text-brand' : 'text-ink-faint'}`}>{group.requiresProject ? 'Sí' : 'No'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function RequisitosSource() {
  return (
    <section aria-labelledby="fuente-title" className="mt-12 max-w-3xl rounded-card border border-line bg-note-sand p-5 text-sm leading-6 text-note-sand-ink">
      <h2 id="fuente-title" className="text-xs font-bold uppercase tracking-[0.22em]">Fuente</h2>
      <p className="mt-2 font-semibold">ITC-BT-04 §3 y §4 · ITC-BT-05 §4.1 · RD 842/2002 (BOE-A-2002-18099)</p>
      <p className="mt-2">
        El veredicto se calcula con la previsión de cargas del proyecto —potencia total prevista, viviendas, locales, garajes y P5 de recarga— y con los datos de documentación que se editan en esa misma previsión. La página no añade cifras propias ni repite el cálculo de P1 a P5.
      </p>
      <p className="mt-2">
        Es el mínimo estatal del REBT: cada comunidad autónoma puede añadir requisitos propios de documentación, así que conviene comprobar su normativa antes de presentar el expediente.
      </p>
      <p className="mt-3">
        <a href={BOE_REBT} target="_blank" rel="noreferrer" className="font-semibold underline decoration-dotted underline-offset-4 hover:underline">Ver el REBT consolidado en el BOE</a>
      </p>
    </section>
  )
}

export default function RequisitosPage() {
  const state = useRequisitosState()
  const { classification, deciding, requiresProject, inspection, inspectionQuote, inspected, inspectionDeciding } = useRequisitosDerived(state)

  return (
    <>
      <SiteHeader titleAs="p">
        <Link href="/" className="group inline-flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm font-semibold text-ink transition-colors hover:border-brand-mark hover:text-brand">
          <ArrowLeft aria-hidden="true" className="size-4 transition-transform motion-safe:group-hover:-translate-x-0.5" />
          Volver a la calculadora
        </Link>
      </SiteHeader>

      <main className="min-h-screen bg-surface-page text-ink">
        <div className="mx-auto max-w-6xl px-5 py-10 lg:px-8 lg:py-14">
          <RequisitosIntro />
          {classification === null || inspection === null ? (
            <RequisitosMissing />
          ) : (
            <>
              <RequisitosVerdict classification={classification} deciding={deciding} requiresProject={requiresProject} />
              <RequisitosWhy classification={classification} deciding={deciding} requiresProject={requiresProject} powerUnit={state.powerUnit} />
              <RequisitosInspection inspection={inspection} inspectionQuote={inspectionQuote} inspected={inspected} inspectionDeciding={inspectionDeciding} powerUnit={state.powerUnit} />
              <RequisitosGroupsTable classification={classification} powerUnit={state.powerUnit} />
            </>
          )}
          <RequisitosSource />
        </div>
      </main>

      <SiteFooter />
    </>
  )
}
