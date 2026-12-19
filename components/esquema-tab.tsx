'use client'

import { UnifilarPanel } from '@/components/unifilar-panel'
import type { InstallationType } from '../lib/installation-config.ts'
import type { LineState } from '../lib/line-state.ts'
import type { CalculatedDerivation } from '../lib/project-model.ts'
import type { computeLine } from './line-modules'

export type EsquemaTabProps = {
  lga: LineState
  lgaResult: ReturnType<typeof computeLine>
  derivations: CalculatedDerivation[]
  installationType: InstallationType
  generateDerivations: () => void
  onOpenDerivations: () => void
}

export function EsquemaTab({ lga, lgaResult, derivations, installationType, generateDerivations, onOpenDerivations }: EsquemaTabProps) {
  return (
    <UnifilarPanel
      lga={{ ...lga, result: lgaResult }}
      derivations={derivations}
      installationType={installationType}
      onGenerateDerivations={generateDerivations}
      onOpenDerivations={onOpenDerivations}
    />
  )
}
