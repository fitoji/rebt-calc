'use client'

import { Check, ChevronDown } from 'lucide-react'
import { Select, SelectContent, SelectItem, SelectItemIndicator, SelectTrigger, SelectValue } from '@ui-sdk/react/select'

import { cn } from 'cn'

export type ConductivityChoice = { value: number; temperature: number }

export type LineConductivitySelectProps = {
  /** Id del trigger, para que la etiqueta visible del panel lo señale. */
  id: string
  /** 'lga' | 'di': nombra la línea en la etiqueta accesible. */
  role: 'lga' | 'di'
  /** Conductividad aplicada; 0 significa «la que fija el aislamiento». */
  value: number
  /** Conductividad que fija el aislamiento; se marca como recomendada. */
  recommended: number
  /** Valores tabulados en el anexo 2, cada uno con su temperatura de servicio. */
  choices: readonly ConductivityChoice[]
  onChange: (gamma: number) => void
}

const numberFormat = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 1 })
const fmt = (value: number) => numberFormat.format(value)

/**
 * Conductividad de la derivación individual. La opción «Según aislamiento» es
 * la que fija la temperatura máxima de servicio (anexo 2 de la Guía del REBT) y
 * el proyecto la conserva como recomendada aunque elija otra; las demás son los
 * tres valores que tabula la Guía: 56 a 20 °C, 48 a 70 °C y 44 a 90 °C.
 */
export function LineConductivitySelect({ id, role, value, recommended, choices, onChange }: LineConductivitySelectProps) {
  const label = role === 'lga' ? 'LGA' : 'DI'
  const items = [
    { value: 'auto', label: `Según aislamiento · ${fmt(recommended)} m/(Ω·mm²)` },
    ...choices.map(choice => ({ value: String(choice.value), label: `${fmt(choice.value)} m/(Ω·mm²) · cobre a ${choice.temperature} °C` })),
  ]
  const selected = value > 0 ? String(value) : 'auto'

  return (
    <Select
      items={items}
      value={selected}
      onValueChange={next => onChange(next == null || next === 'auto' ? 0 : Number(next))}
    >
      <SelectTrigger
        id={id}
        aria-label={`Conductividad (γ) · ${label}`}
        className={cn(
          'flex h-8 w-full min-w-0 items-center justify-between gap-1 rounded-control border border-line bg-transparent px-2 text-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring'
        )}
      >
        <SelectValue>{(state) => <span className="block truncate">{state.label}</span>}</SelectValue>
        <ChevronDown className="size-3.5 shrink-0 text-ink-faint" aria-hidden="true" />
      </SelectTrigger>
      <SelectContent className="max-h-72 w-[var(--anchor-width)] overflow-auto rounded-control border border-line bg-paper p-1 shadow-card">
        {items.map(item => (
          <SelectItem
            key={item.value}
            value={item.value}
            className="flex cursor-pointer items-center gap-2 rounded-control px-2 py-1 text-xs outline-none data-[highlighted]:bg-brand-soft data-[selected]:font-semibold"
          >
            <span>{item.label}</span>
            {item.value === 'auto' ? (
              <span className="ml-auto flex items-center gap-1 text-[10px] uppercase tracking-wide text-ink-faint">
                <Check className="size-3" aria-hidden="true" />
                Recomendada
              </span>
            ) : (
              <SelectItemIndicator className="ml-auto">
                <Check className="size-3.5" aria-hidden="true" />
              </SelectItemIndicator>
            )}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
