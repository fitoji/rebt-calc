'use client'

import { useEffect, useState, type ReactNode } from 'react'

import { PROJECT_INFO_STORAGE_KEY } from '@/components/use-project-persistence'

/**
 * Masthead shared by every page: the brand block on the left and the page
 * controls on the right.
 *
 * The brand line under "Electro-cálculos" names the product, not the page, so it
 * is only a heading where the product name is the page topic (`titleAs="h1"`,
 * the calculator). Pages with their own document heading pass the default and
 * become a plain text label, keeping a single `h1` per document.
 *
 * When the active project declares a company logo, the masthead shows it next to
 * the app logo. The calculator passes the live value; static pages read it from
 * the local mirror once mounted.
 */
export function SiteHeader({ titleAs = 'p', logo, children }: {
  titleAs?: 'h1' | 'p'
  logo?: string
  children?: ReactNode
}) {
  const BrandTitle = titleAs === 'h1' ? 'h1' : 'p'
  const [storedLogo, setStoredLogo] = useState<string | null>(null)

  useEffect(() => {
    if (logo !== undefined) return
    try {
      const raw = window.localStorage.getItem(PROJECT_INFO_STORAGE_KEY)
      if (!raw) return
      const parsed = JSON.parse(raw) as { logo?: unknown }
      if (typeof parsed.logo === 'string' && parsed.logo !== '') setStoredLogo(parsed.logo)
    } catch {
      // A missing or corrupt mirror simply leaves the header without a company logo.
    }
  }, [logo])

  const companyLogo = logo !== undefined ? logo : storedLogo

  return (
    <header className="border-b border-line bg-paper">
      <div className="mx-auto flex shell-width flex-wrap items-center justify-between gap-x-4 gap-y-3 px-5 py-5 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-control bg-panel ring-1 ring-panel-edge">
            <img src="/icons/electricity.png" alt="" className="size-7 object-contain" />
          </div>
          {companyLogo && (
            <>
              <span aria-hidden="true" className="h-9 w-px shrink-0 bg-line" />
              <img src={companyLogo} alt="Logo de la empresa instaladora" className="h-10 w-auto max-w-[140px] shrink-0 object-contain" />
            </>
          )}
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-brand">Electro-cálculos</p>
            <BrandTitle className="text-lg font-bold tracking-tight">Previsión y dimensionado REBT</BrandTitle>
          </div>
        </div>
        {children}
      </div>
    </header>
  )
}
