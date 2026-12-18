/**
 * Previsión de potencia de recarga del vehículo eléctrico (P5).
 *
 * La instrucción que la fija es la ITC-BT-10 §5.2, incorporada por la
 * disposición final 4.ª del RD 1053/2014: «La previsión de cargas para la carga
 * del vehículo eléctrico se calculará multiplicando 3.680 W, por el 10 % del
 * total de las plazas de aparcamiento construidas.»
 *
 * La instrucción no publica regla de redondeo, así que redondear el 10 % hacia
 * arriba es un **criterio del programa**: nunca deja la previsión por debajo del
 * mínimo, y con cero plazas construidas no reserva ninguna, porque el 10 % de
 * cero es cero.
 */

/** Escenarios de cálculo de P5 que ofrece la calculadora. */
export const IRVE_OPTIONS = {
  /** Todas las plazas declaradas, sin sistema de protección de la línea (Cs = 1). */
  allWithoutSpl: 1,
  /** Todas las plazas declaradas, con SPL (Cs = 0,3). */
  allWithSpl: 2,
  /** Mínimo reglamentario: el 10 % de las plazas construidas. */
  legalMinimum: 3,
} as const

export interface IrveForecastState {
  /** Plazas construidas declaradas. */
  parking?: number
  /** Escenario elegido (ver `IRVE_OPTIONS`). */
  option?: number
}

/** Un recuento de plazas: entero no negativo, o cero si el dato no sirve. */
function spaces(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return 0
  return Math.floor(value)
}

/** Plazas que la previsión de recarga considera: siempre un entero no negativo. */
export function irveForecastSpots({ parking, option }: IrveForecastState = {}): number {
  const declared = spaces(parking)
  if (option !== IRVE_OPTIONS.legalMinimum) return declared
  if (declared === 0) return 0
  // Criterio del programa: al alza, para no quedar por debajo del mínimo legal.
  return Math.ceil(declared * 0.1)
}
