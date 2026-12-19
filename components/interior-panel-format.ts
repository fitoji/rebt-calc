/**
 * Formatos numéricos de las tablas de la instalación interior.
 *
 * Viven aparte de `components/interior-panel.tsx` para que el panel y sus
 * secciones usen el mismo formato sin duplicarlo. `fmt` y `fmtDec` conservan los
 * decimales que ya mostraba el panel; `fmt2` fija dos para caída y corriente.
 */

const INTEGER_FORMAT = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 0 })
const DECIMAL_FORMAT = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 1 })
const FIXED2_FORMAT = new Intl.NumberFormat('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export function fmt(value: number): string {
  return INTEGER_FORMAT.format(value)
}

export function fmtDec(value: number): string {
  return DECIMAL_FORMAT.format(value)
}

/** Dos decimales fijos: caída e intensidad de cálculo. */
export function fmt2(value: number): string {
  return FIXED2_FORMAT.format(value)
}
