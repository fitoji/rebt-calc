'use client'

import { useEffect, useState } from 'react'

import type { DifferentialTripChartPoint } from '../lib/differentials.ts'

type RechartsModule = typeof import('recharts')

/**
 * Series de la curva corriente·tiempo. Las etiquetas las usa la leyenda y los
 * colores salen de los tokens del tema, no de una segunda paleta.
 */
const chartConfig = {
  general: { label: 'General · máximo permitido', color: 'var(--tab-di)' },
  sBand: { label: 'Tipo S · banda permitida', color: 'var(--tab-resumen)' },
} as const

type SeriesKey = keyof typeof chartConfig

function TripTooltip({ active, payload }: { active?: boolean; payload?: ReadonlyArray<{ payload?: DifferentialTripChartPoint }> }) {
  if (!active || !payload?.length) return null
  const row = payload[0]?.payload
  if (row == null) return null
  return (
    <div className="rounded-control border border-line bg-paper p-2 text-xs shadow-card">
      <p className="font-semibold text-ink">{row.multiple} × IΔn</p>
      <p className="mt-1 text-ink-subtle">General: {row.general} ms máximo</p>
      <p className="text-ink-subtle">Tipo S: {row.sMin}–{row.sMax} ms</p>
    </div>
  )
}

function TripLegend({ payload }: { payload?: ReadonlyArray<{ dataKey?: unknown; value?: unknown }> }) {
  const entries = (payload ?? [])
    .map(entry => String(entry.dataKey ?? entry.value ?? ''))
    .filter((key): key is SeriesKey => key in chartConfig)
  if (entries.length === 0) return null
  return (
    <ul className="flex flex-wrap items-center justify-center gap-4 text-xs text-ink-subtle">
      {entries.map(key => (
        <li key={key} className="flex items-center gap-1.5">
          <span aria-hidden="true" className="size-2.5 shrink-0 rounded-[2px]" style={{ backgroundColor: chartConfig[key].color }} />
          {chartConfig[key].label}
        </li>
      ))}
    </ul>
  )
}

function TripChart({ recharts, data }: { recharts: RechartsModule; data: DifferentialTripChartPoint[] }) {
  const { Area, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } = recharts
  return (
    <ResponsiveContainer width="100%" height="100%">
      <ComposedChart data={data} margin={{ top: 8, right: 12, bottom: 8, left: 4 }}>
        <CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="3 3" />
        <XAxis
          dataKey="multiple"
          tickLine={false}
          axisLine={false}
          tickFormatter={value => `${value}×`}
          label={{ value: 'IΔ / IΔn', position: 'insideBottom', offset: -4, fill: 'var(--ink-faint)' }}
        />
        <YAxis
          domain={[0, 500]}
          ticks={[0, 100, 200, 300, 400, 500]}
          tickLine={false}
          axisLine={false}
          width={52}
          label={{ value: 'Tiempo máximo (ms)', angle: -90, position: 'insideLeft', fill: 'var(--ink-faint)' }}
        />
        <Tooltip content={<TripTooltip />} />
        <Area dataKey="sMin" stackId="s" stroke="none" fill="transparent" legendType="none" isAnimationActive={false} />
        <Area dataKey="sBand" stackId="s" stroke="none" fill={chartConfig.sBand.color} fillOpacity={0.18} isAnimationActive={false} />
        <Line dataKey="sMin" stroke="var(--ink-faint)" strokeWidth={1.4} strokeDasharray="2 3" dot={false} legendType="none" isAnimationActive={false} />
        <Line dataKey="sMax" stroke="var(--ink-subtle)" strokeWidth={1.6} strokeDasharray="4 3" dot={false} legendType="none" isAnimationActive={false} />
        <Line dataKey="general" stroke={chartConfig.general.color} strokeWidth={2} dot={{ r: 3, fill: chartConfig.general.color }} isAnimationActive={false} />
        <Legend content={<TripLegend />} />
      </ComposedChart>
    </ResponsiveContainer>
  )
}

/**
 * Curva corriente·tiempo del disparo diferencial (ITC-BT-24 / ITC-BT-25).
 *
 * Recharts se carga cuando el diálogo se abre: la referencia no está en la
 * pantalla principal y no debe pesar en la carga inicial. Mientras carga, la
 * tabla de debajo ya da los mismos valores en texto.
 */
export function DifferentialTripChart({ data }: { data: DifferentialTripChartPoint[] }) {
  const [recharts, setRecharts] = useState<RechartsModule | null>(null)

  useEffect(() => {
    let cancelled = false
    import('recharts').then(module => { if (!cancelled) setRecharts(module) }).catch(() => { /* la tabla sigue disponible */ })
    return () => { cancelled = true }
  }, [])

  return (
    <div
      role="img"
      aria-label="Tiempos de disparo de un diferencial general y de un tipo S a una, dos y cinco veces la intensidad diferencial nominal"
      className="mt-3 h-[240px] w-full text-xs"
    >
      {recharts == null
        ? <p className="flex h-full items-center justify-center text-xs text-ink-faint">Cargando gráfica…</p>
        : <TripChart recharts={recharts} data={data} />}
    </div>
  )
}
