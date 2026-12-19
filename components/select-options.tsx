'use client'

import { Check } from 'lucide-react'
import { SelectContent, SelectItem, SelectItemIndicator } from '@ui-sdk/react/select'

type SelectOption = { value: string; label: string }

/**
 * Opciones de los desplegables de línea y circuito. El ítem seleccionado lleva
 * el indicador del Select; la opción recomendada por el cálculo conserva la
 * marca «Recomendada» aunque el proyecto elija otra.
 */
export function SelectOptions({ items, recommendedValue }: { items: ReadonlyArray<SelectOption>; recommendedValue: string | null }) {
  return (
    <SelectContent className="max-h-72 w-[var(--anchor-width)] overflow-auto rounded-control border border-line bg-paper p-1 shadow-card">
      {items.map(item => (
        <SelectItem
          key={item.value}
          value={item.value}
          className="flex cursor-pointer items-center gap-2 rounded-control px-2 py-1 text-xs outline-none data-[highlighted]:bg-brand-soft data-[selected]:font-semibold"
        >
          <span>{item.label}</span>
          {item.value === recommendedValue ? (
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
  )
}
