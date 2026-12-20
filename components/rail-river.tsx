import type { CSSProperties } from 'react'

/**
 * Río de luz del card de resultado y del footer.
 *
 * Capa decorativa detrás del contenido: hebras que se mecen y pulsos de color
 * que las recorren. En el card del rail son verticales, como juncos; en el
 * footer cruzan el ancho como una corriente. Sólo se enciende en modo
 * didáctico (lo decide `app/styles/river.css` con el atributo del documento) y
 * no pinta cifras ni textos: es el mismo gesto del card oscuro «A River of
 * Ideas» del referente, adaptado a la paleta de la pestaña activa en el rail y
 * a la tinta del papel en el footer.
 *
 * Las coordenadas del viewBox son fijas y el SVG se estira con el tamaño real
 * de la pieza; los trazos usan `vector-effect: non-scaling-stroke` para
 * conservar su grosor.
 */

type Strand = {
  d: string
  width: number
  opacity: number
  /** Duración del vaivén, por ejemplo `11s`. */
  sway: string
  /** Retardo negativo para desfasar el vaivén entre hebras. */
  delay: string
  /** Amplitud del desplazamiento horizontal. */
  amp: string
  /** Inclinación alrededor de la base, en grados. */
  lean: string
  /** Hebra teñida con el acento de la pestaña en lugar de la tinta del panel. */
  accent?: boolean
}

type Pulse = {
  /** Índice de la hebra que recorre el pulso. */
  strand: number
  /** A: acento de la pestaña · B: secundario · C: acento cálido. */
  tone: 'a' | 'b' | 'c'
  /** Largo del pulso en unidades normalizadas (el trazado mide 100). */
  dash: number
  dur: string
  delay: string
  /** Recorre la hebra de abajo hacia arriba. */
  reverse?: boolean
}

const RAIL_STRANDS: readonly Strand[] = [
  { d: 'M 150 -40 C 170 40 130 110 148 190 C 166 270 132 340 150 420 C 168 500 136 560 152 600', width: 1.3, opacity: 0.34, sway: '11.5s', delay: '-3.4s', amp: '4px', lean: '0.8deg' },
  { d: 'M 180 -40 C 194 40 164 120 180 200 C 196 280 168 350 184 430 C 200 510 174 560 182 600', width: 1.1, opacity: 0.4, sway: '9.8s', delay: '-6.1s', amp: '3px', lean: '0.6deg' },
  { d: 'M 204 -40 C 216 50 190 128 206 214 C 222 300 196 372 208 452 C 220 524 200 570 206 600', width: 1.5, opacity: 0.36, sway: '12.4s', delay: '-1.2s', amp: '5px', lean: '0.5deg', accent: true },
  { d: 'M 222 -40 C 208 60 240 136 224 224 C 208 312 242 382 226 462 C 210 534 236 574 228 600', width: 1.0, opacity: 0.42, sway: '10.6s', delay: '-7.8s', amp: '4px', lean: '0.9deg' },
  { d: 'M 244 -40 C 260 44 232 122 248 206 C 264 290 236 360 250 440 C 264 516 242 564 250 600', width: 1.4, opacity: 0.32, sway: '13.2s', delay: '-4.9s', amp: '4px', lean: '0.6deg' },
  { d: 'M 262 -40 C 250 54 278 132 264 202 C 250 272 282 336 266 416 C 250 496 278 548 266 600', width: 1.2, opacity: 0.44, sway: '9.4s', delay: '-0.7s', amp: '3px', lean: '0.8deg' },
  { d: 'M 282 -40 C 296 52 268 130 284 214 C 300 298 272 368 286 448 C 300 524 278 568 286 600', width: 1.6, opacity: 0.3, sway: '11.8s', delay: '-5.6s', amp: '5px', lean: '0.5deg', accent: true },
  { d: 'M 300 -40 C 286 56 312 138 298 222 C 284 306 316 372 302 452 C 288 526 314 570 304 600', width: 1.1, opacity: 0.38, sway: '10.2s', delay: '-2.8s', amp: '3px', lean: '0.7deg' },
  { d: 'M 318 -40 C 330 62 306 146 322 230 C 338 314 312 384 326 464 C 340 536 318 576 324 600', width: 1.3, opacity: 0.3, sway: '12.8s', delay: '-8.4s', amp: '3px', lean: '0.6deg' },
  { d: 'M 166 -40 C 152 70 186 150 170 246 C 154 342 188 408 172 478 C 156 548 180 582 174 600', width: 0.9, opacity: 0.26, sway: '14s', delay: '-6.7s', amp: '5px', lean: '1deg' },
]

const RAIL_PULSES: readonly Pulse[] = [
  { strand: 1, tone: 'a', dash: 9, dur: '7.6s', delay: '-1.8s' },
  { strand: 3, tone: 'c', dash: 6, dur: '9.4s', delay: '-4.6s', reverse: true },
  { strand: 5, tone: 'a', dash: 11, dur: '8.2s', delay: '-6.1s' },
  { strand: 7, tone: 'b', dash: 7, dur: '6.8s', delay: '-0.7s', reverse: true },
  { strand: 2, tone: 'a', dash: 5, dur: '10.2s', delay: '-7.6s' },
  { strand: 8, tone: 'b', dash: 8, dur: '8.4s', delay: '-3.2s', reverse: true },
  { strand: 0, tone: 'c', dash: 6, dur: '11.2s', delay: '-8.8s' },
  { strand: 4, tone: 'a', dash: 10, dur: '7.1s', delay: '-5.5s', reverse: true },
]

/** Corriente horizontal del footer: dos hileras que cruzan todo el ancho, sin ruido. */
const FOOTER_STRANDS: readonly Strand[] = [
  { d: 'M -40 40 C 140 26 260 56 420 40 C 580 24 700 58 860 40 C 1020 24 1120 54 1240 40', width: 1.0, opacity: 0.32, sway: '14s', delay: '-2.4s', amp: '2px', lean: '0.08deg' },
  { d: 'M -40 82 C 150 68 270 96 430 82 C 590 68 710 98 870 82 C 1030 66 1130 94 1240 82', width: 0.9, opacity: 0.28, sway: '17s', delay: '-7.6s', amp: '2px', lean: '0.08deg' },
]

const FOOTER_PULSES: readonly Pulse[] = [
  { strand: 0, tone: 'a', dash: 6, dur: '13s', delay: '-2.5s' },
  { strand: 1, tone: 'b', dash: 5, dur: '15s', delay: '-7s', reverse: true },
]

const strandStyle = (strand: Strand) => ({
  strokeWidth: strand.width,
  opacity: strand.opacity,
  '--river-sway-dur': strand.sway,
  '--river-sway-delay': strand.delay,
  '--river-sway-amp': strand.amp,
  '--river-lean': strand.lean,
}) as CSSProperties

const pulseStyle = (pulse: Pulse) => ({
  '--pulse-dur': pulse.dur,
  '--pulse-delay': pulse.delay,
  '--pulse-dash': pulse.dash,
}) as CSSProperties

export function RailRiver({ variant = 'rail' }: { variant?: 'rail' | 'footer' }) {
  const footer = variant === 'footer'
  const strands = footer ? FOOTER_STRANDS : RAIL_STRANDS
  const pulses = footer ? FOOTER_PULSES : RAIL_PULSES

  return (
    <div aria-hidden="true" className={footer ? 'rail-river rail-river-footer' : 'rail-river'}>
      <svg viewBox={footer ? '0 0 1200 120' : '0 0 320 560'} preserveAspectRatio="none" focusable="false">
        {strands.map((strand, index) => (
          <path
            key={`strand-${index}`}
            d={strand.d}
            className={strand.accent ? 'rail-river-path rail-river-path-accent' : 'rail-river-path'}
            style={strandStyle(strand)}
          />
        ))}
        {pulses.map((pulse, index) => {
          const d = strands[pulse.strand].d
          const className = `rail-river-pulse rail-river-tone-${pulse.tone}${pulse.reverse ? ' rail-river-pulse-up' : ''}`
          const style = pulseStyle(pulse)
          return (
            <g key={`pulse-${index}`}>
              <path d={d} pathLength={100} className={`${className} rail-river-glow`} style={style} />
              <path d={d} pathLength={100} className={className} style={style} />
            </g>
          )
        })}
      </svg>
    </div>
  )
}
