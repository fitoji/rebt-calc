'use client'

import { Info } from 'lucide-react'

import { CroquisElevation } from '@/components/croquis-elevation'
import type { CroquisInputs } from '../lib/croquis.ts'
import { croquisSpec } from '../lib/croquis.ts'

/**
 * Card «Croquis del proyecto» de la pestaña Administrativos (plan 011 §7 C3).
 *
 * Envuelve la lámina de `CroquisElevation` con los datos del proyecto ya
 * mapeados a `CroquisInputs`: el croquis es una elevación orientativa que se
 * muestra sólo en pantalla (D2/S3), sin export al ELEC-3 ni al PDF. Cuando el
 * proyecto todavía no declara viviendas, locales, aparcamiento ni garajes con
 * datos, la card explica el vacío en lugar de dibujar una lámina sin edificio.
 */
export type AdministrativeCroquisCardProps = {
  /** Datos del proyecto ya mapeados a `CroquisInputs` (plan 011 §5). */
  inputs: CroquisInputs
}

export function AdministrativeCroquisCard({ inputs }: AdministrativeCroquisCardProps) {
  const spec = croquisSpec(inputs)

  return (
    <section className="rounded-card border border-line bg-paper p-5 shadow-card" aria-labelledby="croquis-proyecto-title">
      <div className="mb-4">
        <h3 id="croquis-proyecto-title" className="flex items-center gap-2 font-bold">
          <span aria-hidden="true" className="size-2 rounded-full bg-brand-mark" />
          Croquis del proyecto
        </h3>
        <p className="mt-1 text-xs text-ink-muted">Elevación orientativa del edificio con las viviendas, plantas, locales, aparcamiento, garajes y recarga de VE declarados. Se arma con los datos del proyecto y se muestra sólo en pantalla.</p>
      </div>
      {spec.isEmpty ? (
        <p className="flex items-start gap-2 rounded-control bg-brand-soft p-3 text-sm leading-6 text-brand-ink"><Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />Sin datos del edificio todavía… Agregá viviendas, locales, aparcamiento o garajes en la pestaña Cargas y el croquis se arma con esos datos.</p>
      ) : (
        <CroquisElevation spec={spec} />
      )}
    </section>
  )
}

export default AdministrativeCroquisCard
