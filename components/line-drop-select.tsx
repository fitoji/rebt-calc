'use client'

import { ChevronDown } from 'lucide-react'
import { Select, SelectTrigger, SelectValue } from '@ui-sdk/react/select'

import { SelectOptions } from '@/components/select-options'
import { cn } from 'cn'

export type DropOption = { value: number; label: string }

export type LineDropSelectProps = {
  /** Id del trigger, para que la etiqueta visible del panel lo señale. */
  id: string
  /** 'lga' | 'di': nombra la línea en la etiqueta accesible. */
  role: 'lga' | 'di'
  /** Caída adoptada, en tanto por ciento. */
  value: number
  /** Valores de la instrucción, ya etiquetados, más el guardado si no está. */
  options: DropOption[]
  /** Valor que fija el supuesto de enlace; se marca como recomendado. */
  recommended?: number | null
  onChange: (value: number) => void
}

/**
 * Caída máxima admisible de una línea. Usa el mismo Select de UI SDK que la
 * sección de los circuitos: el valor adoptado lleva su check y el que fija el
 * supuesto de enlace conserva la marca «Recomendada» aunque se elija otro.
 */
export function LineDropSelect({ id, role, value, options, recommended = null, onChange }: LineDropSelectProps) {
  const label = role === 'lga' ? 'LGA' : 'DI'
  const items = options.map(option => ({ value: String(option.value), label: option.label }))

  return (
    <Select
      items={items}
      value={String(value)}
      onValueChange={next => onChange(Number(next))}
    >
      <SelectTrigger
        id={id}
        aria-label={`Caída máxima admisible · ${label}`}
        className={cn(
          'flex h-8 w-full min-w-0 items-center justify-between gap-1 rounded-control border border-line bg-transparent px-2 text-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring'
        )}
      >
        <SelectValue>{(state) => <span className="block truncate">{state.label}</span>}</SelectValue>
        <ChevronDown className="size-3.5 shrink-0 text-ink-faint" aria-hidden="true" />
      </SelectTrigger>
      <SelectOptions items={items} recommendedValue={recommended != null ? String(recommended) : null} />
    </Select>
  )
}
