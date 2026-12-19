/**
 * Formatos numéricos compartidos por el informe y la descarga.
 *
 * El separador de miles y decimales es el español, el mismo de las tablas en
 * pantalla. `digits` fija los decimales de arriba y de abajo: un informe con
 * columnas de precisión estable.
 */

const FORMATTERS = new Map<number, Intl.NumberFormat>()

function formatterFor(digits: number): Intl.NumberFormat {
  const cached = FORMATTERS.get(digits)
  if (cached) return cached
  const formatter = new Intl.NumberFormat('es-ES', { maximumFractionDigits: digits, minimumFractionDigits: digits })
  FORMATTERS.set(digits, formatter)
  return formatter
}

const MAX2_FORMAT = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 2 })

/** Número con separador español y exactamente `digits` decimales. */
export function fmt(value: number | null, digits = 0): string {
  return formatterFor(digits).format(value ?? 0)
}

/** Número con hasta dos decimales. */
export function fmtDec(value: number): string {
  return MAX2_FORMAT.format(value)
}
