/**
 * Formatos numéricos de las tablas de la instalación interior.
 *
 * Viven aparte de `components/interior-panel.tsx` para que el panel y sus
 * secciones usen el mismo formato sin duplicarlo. `fmt` y `fmtDec` conservan los
 * decimales que ya mostraba el panel; `fmt2` fija dos para caída y corriente.
 */

export function fmt(value: number): string {
  return new Intl.NumberFormat('es-ES', { maximumFractionDigits: 0 }).format(value)
}

export function fmtDec(value: number): string {
  return new Intl.NumberFormat('es-ES', { maximumFractionDigits: 1 }).format(value)
}

/** Dos decimales fijos: caída e intensidad de cálculo. */
export function fmt2(value: number): string {
  return new Intl.NumberFormat('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value)
}
