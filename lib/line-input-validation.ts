/**
 * Validación de las entradas de dimensionamiento antes de tocar una tabla.
 *
 * `sizeLine` corregía tensiones, longitudes, conductividades y cos φ con
 * `Math.max()`. Eso evitaba operaciones imposibles, pero convertía una entrada
 * equivocada en un resultado aparentemente válido: un cos φ de 1,4 o una tensión
 * negativa daban una sección, y `Math.max()` no arregla `NaN` ni infinitos.
 *
 * Aquí no se corrige nada: se dice qué campo impide dimensionar y por qué. Hay
 * tres estados distintos y no se confunden:
 *
 * - **pendiente**: el campo no se declaró (ausente, `null` o no numérico).
 * - **inválido**: hay un valor, pero es imposible físicamente.
 * - **válido**: hay un valor admisible, incluido el cero cuando el cero tiene
 *   sentido (una longitud de 0 no cae tensión; un cos φ de 0 no existe).
 */

interface NumericField {
  field: string
  label: string
  min: number
  minOpen: boolean
  max: number
}

/** Campos numéricos y su rango físico admisible, con el nombre que se lee. */
const NUMERIC_FIELDS: NumericField[] = [
  { field: 'powerW', label: 'la potencia', min: 0, minOpen: true, max: Infinity },
  { field: 'voltageV', label: 'la tensión', min: 0, minOpen: true, max: Infinity },
  { field: 'cosPhi', label: 'el cos φ', min: 0, minOpen: true, max: 1 },
  { field: 'lengthM', label: 'la longitud', min: 0, minOpen: false, max: Infinity },
  { field: 'maxDropPercent', label: 'la caída máxima', min: 0, minOpen: true, max: 100 },
  { field: 'gamma', label: 'la conductividad', min: 0, minOpen: true, max: Infinity },
]

const LOADED_CONDUCTORS: readonly number[] = [2, 3]
const INSULATIONS: readonly string[] = ['PVC', 'XLPE']

export type LineInputIssueCode = 'INPUT-PENDING' | 'INPUT-INVALID'

export interface LineInputIssue {
  /** Campo que impide dimensionar. */
  field: string
  code: LineInputIssueCode
  /** Motivo, en el idioma de la interfaz. */
  message: string
}

export interface LineInputReport {
  issues: LineInputIssue[]
  pending: string[]
  blocks: boolean
}

/** Revisa las entradas de `sizeLine` sin corregirlas. */
export function validateLineInput(input: Record<string, unknown> | null | undefined): LineInputReport {
  const source = input ?? {}
  const issues: LineInputIssue[] = []
  const pending: string[] = []

  for (const { field, label, min, minOpen, max } of NUMERIC_FIELDS) {
    const value = source[field]
    if (value == null || typeof value !== 'number' || Number.isNaN(value)) {
      pending.push(field)
      issues.push({
        field,
        code: 'INPUT-PENDING',
        message: `Falta ${label}: sin ese dato no se puede dimensionar la línea.`,
      })
      continue
    }
    if (!Number.isFinite(value)) {
      issues.push({ field, code: 'INPUT-INVALID', message: `${label} no es un número finito.` })
      continue
    }
    const belowMin = minOpen ? value <= min : value < min
    if (belowMin) {
      issues.push({
        field,
        code: 'INPUT-INVALID',
        message: `${label} (${value}) queda fuera del rango físico: debe ser mayor que ${min}.`,
      })
      continue
    }
    if (value > max) {
      issues.push({
        field,
        code: 'INPUT-INVALID',
        message: `${label} (${value}) queda fuera del rango físico: el máximo es ${max}.`,
      })
    }
  }

  if (source.system !== 'three-phase' && source.system !== 'single-phase') {
    issues.push({
      field: 'system',
      code: 'INPUT-INVALID',
      message: `El sistema «${String(source.system)}» no es trifásico ni monofásico.`,
    })
  }

  const circuits = source.circuits
  if (circuits != null) {
    if (typeof circuits !== 'number' || !Number.isInteger(circuits) || circuits < 1) {
      issues.push({
        field: 'circuits',
        code: 'INPUT-INVALID',
        message: 'El número de circuitos agrupados debe ser un entero mayor o igual que 1.',
      })
    }
  }

  const variant = typeof source.variant === 'object' && source.variant !== null
    ? (source.variant as Record<string, unknown>)
    : null
  if (variant == null) {
    issues.push({ field: 'variant', code: 'INPUT-PENDING', message: 'Falta el método de instalación de la línea.' })
    pending.push('variant')
  } else {
    if (!LOADED_CONDUCTORS.includes(variant.loadedConductors as number)) {
      issues.push({
        field: 'loadedConductors',
        code: 'INPUT-INVALID',
        message: 'Los conductores cargados solo pueden ser 2 o 3.',
      })
    }
    if (!INSULATIONS.includes(variant.insulation as string)) {
      issues.push({
        field: 'insulation',
        code: 'INPUT-INVALID',
        message: `El aislamiento «${String(variant.insulation)}» no es PVC ni XLPE.`,
      })
    }
  }

  return { issues, pending, blocks: issues.length > 0 }
}
