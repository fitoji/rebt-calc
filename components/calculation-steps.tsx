export type ExplanationStep = {
  id: string
  title: string
  kind: 'table' | 'formula' | 'selection' | 'text' | 'list'
  rows?: Array<{
    label?: string
    value?: string
    section?: number
    correctedCurrent?: number
    dropPercent?: number
    dropPercentIn?: number | null
    status?: 'chosen' | 'discarded'
    reason?: string
  }>
  formula?: string
  substitution?: string
  result?: string
  note?: string
  criterion?: string
  text?: string
  items?: string[]
}

const fmt = (value: number, digits = 0) =>
  new Intl.NumberFormat('es-ES', { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(value)

export function CalculationSteps({ steps, title = 'Desarrollo del cálculo', id }: {
  steps: ExplanationStep[]
  /** Rótulo del bloque; los explicadores ya devuelven uno. */
  title?: string
  /** Id estable cuando hay más de un desarrollo en la misma pantalla. */
  id?: string
}) {
  const headingId = id == null ? undefined : `${id}-title`
  return (
    <section className="mt-6 border-t border-line pt-5" aria-labelledby={headingId} aria-label={headingId == null ? title : undefined}>
      <h3 id={headingId} className="mb-4 text-sm font-bold text-ink-soft">{title}</h3>
      <ol className="flex list-none flex-col gap-4 p-0">
        {steps.map((step, index) => (
          <li
            key={step.id}
            className="step-reveal border-b border-line py-4 last:border-b-0"
            style={{ animationDelay: `${Math.min(index, 3) * 40}ms` }}
          >
            <h4 className="mb-2 text-sm font-semibold text-ink">{step.title}</h4>
            {step.kind === 'table' && (
              <dl className="wide-grid grid gap-1.5 text-sm sm:grid-cols-2">
                {step.rows?.map(row => (
                  <div key={row.label} className="flex justify-between gap-4">
                    <dt className="text-ink-faint">{row.label}</dt>
                    <dd className="tabular-nums font-medium text-ink">{row.value}</dd>
                  </div>
                ))}
              </dl>
            )}
            {step.kind === 'table' && step.note && <p className="mt-1.5 text-xs leading-5 text-ink-faint">{step.note}</p>}
            {step.kind === 'formula' && (
              <div className="flex flex-col gap-1.5 text-sm">
                <code className="rounded bg-paper px-2 py-1 font-mono text-xs text-ink-strong">{step.formula}</code>
                {step.substitution && <p className="font-mono text-xs text-ink-subtle">{step.substitution}</p>}
                <p className="font-semibold text-ink-strong">{step.result}</p>
                {step.note && <p className="text-xs text-ink-faint">{step.note}</p>}
              </div>
            )}
            {step.kind === 'selection' && (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-left text-ink-faint">
                        <th className="pb-1.5">Sección</th>
                        <th className="pb-1.5">Iz corregida</th>
                        <th className="pb-1.5">Caída</th>
                        <th className="pb-1.5">Resultado</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {step.rows?.map(row => (
                        <tr key={row.section} className={row.status === 'chosen' ? 'step-chosen font-semibold text-ink-strong' : 'text-ink-subtle'}>
                          <td className="py-1.5 tabular-nums">{row.section == null ? '—' : `${fmt(row.section, 1)} mm²`}</td>
                          <td className="py-1.5 tabular-nums">{row.correctedCurrent == null ? '—' : `${fmt(row.correctedCurrent, 0)} A`}</td>
                          <td className="py-1.5 tabular-nums">
                            {row.dropPercent == null ? '—' : `${fmt(row.dropPercent, 2)} %`}
                            {row.dropPercentIn != null && row.dropPercentIn !== row.dropPercent && (
                              <span className="block text-[11px] text-ink-faint">In: {fmt(row.dropPercentIn, 2)} %</span>
                            )}
                          </td>
                          <td className="py-1.5">{row.status === 'chosen' ? `Adoptada. ${row.reason}` : row.reason}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="mt-2 text-xs font-semibold text-ink-strong">{step.result} · {step.criterion}</p>
              </>
            )}
            {step.kind === 'text' && <p className="text-xs leading-5 text-ink-subtle">{step.text}</p>}
            {step.kind === 'list' && (
              <ul className="list-disc space-y-1 pl-4 text-xs text-warning-ink">
                {step.items?.map(item => <li key={item}>{item}</li>)}
              </ul>
            )}
          </li>
        ))}
      </ol>
    </section>
  )
}
