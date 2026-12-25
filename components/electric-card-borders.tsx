'use client'

import { useEffect, useRef } from 'react'
import type { ElectricBorderMode } from '../lib/electric-border-mode.ts'

/*
 * Borde eléctrico de las tarjetas que viven dentro de las pestañas, solo en
 * modo Didáctico. La idea y el vocabulario visual vienen de ElectricBorder de
 * React Bits: https://reactbits.dev/animations/electric-border
 *
 * En vez de montar un canvas WebGL por tarjeta, una única capa 2D a pantalla
 * completa recorre las tarjetas visibles. Así el efecto cuesta lo mismo que
 * haya dos o cuatro tarjetas y no multiplica contextos gráficos. El borde
 * existente de la tarjeta se queda debajo; las hebras se dibujan encima.
 *
 * Del original se copian las claves del aspecto eléctrico: hebras dentadas
 * con ruido de varias escalas (pliegue lento, ondulación y chispazo fino),
 * núcleo blanco caliente sobre halo de color, parpadeo, arcos que saltan del
 * borde, reacción al puntero y una intro que recorre el perímetro desde el
 * centro del borde superior. Los parámetros siguen los del enlace compartido:
 * thickness 2.5 y speed 1.3.
 */

const CARD_SELECTOR = '.tab-content .tab-panel .rounded-card'
const MAX_SAMPLES = 720
const FRAME_MS = 1000 / 30
const IDLE_POLL_MS = 250
const HOVER_REACH = 130
const SPEED = 1.3
const THICKNESS = 2.5
const SPREAD = 0.6
const CHAOS = 0.5
const FLICKER = 0.5
const INTRO_SECONDS = 0.9
const BASE_STRANDS = 3
const MAX_STRANDS = 5
const MAX_ARCS = 4
const ARC_RATE = 1
const INTRO_ONLY_MS = 1000

type Rgb = [number, number, number]
type BorderPoint = { x: number; y: number; nx: number; ny: number; s: number }
type BorderGeometry = {
  width: number
  height: number
  radius: number
  perimeter: number
  points: BorderPoint[]
  outline: Path2D
}
type CachedGeometry = { width: number; height: number; radius: number; geometry: BorderGeometry }
type Palette = { glow: string; strand: string; core: string; glowRgb: Rgb; strandRgb: Rgb; coreRgb: Rgb }
type StrandMotion = { bend: number; ripple: number; crinkle: number }
type StrandSpec = { seed: number; lead: boolean; range: number }
type Spark = {
  ax: number
  ay: number
  bx: number
  by: number
  perpX: number
  perpY: number
  bow: number
  length: number
  seed: number
  born: number
  life: number
}

const FALLBACK_GLOW: Rgb = [0x25 / 255, 0x63 / 255, 0xeb / 255]
const FALLBACK_STRAND: Rgb = [0x81 / 255, 0x8c / 255, 0xf8 / 255]

const STRAND_SPECS: StrandSpec[] = [
  { seed: 1.3, lead: true, range: 0.7 },
  { seed: 5.9, lead: false, range: 1.53 },
  { seed: 11.4, lead: false, range: 1.71 },
  { seed: 17.2, lead: false, range: 1.89 },
  { seed: 23.7, lead: false, range: 2.07 },
]

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function smoothstep(edge0: number, edge1: number, value: number): number {
  const t = clamp((value - edge0) / (edge1 - edge0), 0, 1)
  return t * t * (3 - 2 * t)
}

function parseRgb(value: string): Rgb | null {
  const text = value.trim()
  if (!text) return null
  const hex = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(text)
  if (hex) {
    const digits = hex[1] ?? ''
    const full = digits.length === 3 ? digits.replace(/./g, digit => digit + digit) : digits
    return [
      parseInt(full.slice(0, 2), 16) / 255,
      parseInt(full.slice(2, 4), 16) / 255,
      parseInt(full.slice(4, 6), 16) / 255,
    ]
  }
  const rgb = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i.exec(text)
  if (rgb) {
    return [
      clamp(parseFloat(rgb[1] ?? '0') / 255, 0, 1),
      clamp(parseFloat(rgb[2] ?? '0') / 255, 0, 1),
      clamp(parseFloat(rgb[3] ?? '0') / 255, 0, 1),
    ]
  }
  return null
}

function toCss(rgb: Rgb): string {
  const [r, g, b] = rgb
  return `rgb(${Math.round(clamp(r, 0, 1) * 255)} ${Math.round(clamp(g, 0, 1) * 255)} ${Math.round(clamp(b, 0, 1) * 255)})`
}

function cssRgba(rgb: Rgb, alpha: number): string {
  const [r, g, b] = rgb
  return `rgba(${Math.round(clamp(r, 0, 1) * 255)}, ${Math.round(clamp(g, 0, 1) * 255)}, ${Math.round(clamp(b, 0, 1) * 255)}, ${clamp(alpha, 0, 1)})`
}

function whiteHot(rgb: Rgb, amount: number): Rgb {
  const [r, g, b] = rgb
  return [
    r + (1 - r) * amount,
    g + (1 - g) * amount,
    b + (1 - b) * amount,
  ]
}

/**
 * Geometría del contorno con `s = 0` en el centro del borde superior y avance
 * horario. Así la intro puede recorrer el perímetro en los dos sentidos.
 */
function buildGeometry(width: number, height: number, radius: number): BorderGeometry {
  const r = clamp(radius, 0, Math.min(width, height) / 2)
  const straightW = Math.max(0, width - r * 2)
  const straightH = Math.max(0, height - r * 2)
  const arcLen = (Math.PI / 2) * r
  const perimeter = 2 * straightW + 2 * straightH + 4 * arcLen
  const step = Math.max(1, perimeter / MAX_SAMPLES)
  const points: BorderPoint[] = []
  let s = 0

  const push = (x: number, y: number, nx: number, ny: number): void => {
    points.push({ x, y, nx, ny, s })
  }
  const line = (x0: number, y0: number, x1: number, y1: number, nx: number, ny: number): void => {
    const length = Math.hypot(x1 - x0, y1 - y0)
    const count = Math.max(1, Math.round(length / step))
    for (let i = 0; i < count; i++) {
      const t = i / count
      push(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, nx, ny)
      s += length / count
    }
  }
  const arc = (cx: number, cy: number, from: number, to: number): void => {
    const length = Math.abs(to - from) * r
    const count = Math.max(1, Math.round(length / step))
    for (let i = 0; i < count; i++) {
      const angle = from + ((to - from) * i) / count
      push(cx + Math.cos(angle) * r, cy + Math.sin(angle) * r, Math.cos(angle), Math.sin(angle))
      s += length / count
    }
  }

  line(width / 2, 0, width - r, 0, 0, -1)
  arc(width - r, r, -Math.PI / 2, 0)
  line(width, r, width, height - r, 1, 0)
  arc(width - r, height - r, 0, Math.PI / 2)
  line(width - r, height, r, height, 0, 1)
  arc(r, height - r, Math.PI / 2, Math.PI)
  line(0, height - r, 0, r, -1, 0)
  arc(r, r, Math.PI, Math.PI * 1.5)
  line(r, 0, width / 2, 0, 0, -1)

  const outline = new Path2D()
  points.forEach((point, index) => {
    if (index === 0) outline.moveTo(point.x, point.y)
    else outline.lineTo(point.x, point.y)
  })
  outline.closePath()

  return { width, height, radius: r, perimeter, points, outline }
}

function pointAt(geometry: BorderGeometry, s: number): BorderPoint {
  const perimeter = geometry.perimeter
  const wrapped = ((s % perimeter) + perimeter) % perimeter
  const points = geometry.points
  let low = 0
  let high = Math.max(0, points.length - 1)
  while (low < high) {
    const mid = (low + high + 1) >> 1
    if ((points[mid]?.s ?? 0) <= wrapped) low = mid
    else high = mid - 1
  }
  const start = points[low]
  if (!start) return { x: 0, y: 0, nx: 0, ny: -1, s: 0 }
  const next = points[(low + 1) % points.length] ?? start
  const startS = start.s
  const endS = low + 1 < points.length ? next.s : perimeter
  const span = endS - startS
  const t = span > 1e-6 ? clamp((wrapped - startS) / span, 0, 1) : 0
  return {
    x: start.x + (next.x - start.x) * t,
    y: start.y + (next.y - start.y) * t,
    nx: start.nx + (next.nx - start.nx) * t,
    ny: start.ny + (next.ny - start.ny) * t,
    s: wrapped,
  }
}

function nearestS(geometry: BorderGeometry, x: number, y: number): number {
  const points = geometry.points
  let best = 0
  let bestDistance = Infinity
  for (let i = 0; i < points.length; i += 4) {
    const point = points[i]
    if (!point) continue
    const dx = point.x - x
    const dy = point.y - y
    const distance = dx * dx + dy * dy
    if (distance < bestDistance) {
      bestDistance = distance
      best = point.s
    }
  }
  return best
}

function hash2(ix: number, iy: number): number {
  let h = Math.imul(ix | 0, 374761393) ^ Math.imul(iy | 0, 668265263)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

function noise2(x: number, y: number): number {
  const ix = Math.floor(x)
  const iy = Math.floor(y)
  const fx = x - ix
  const fy = y - iy
  const ux = fx * fx * (3 - 2 * fx)
  const uy = fy * fy * (3 - 2 * fy)
  const a = hash2(ix, iy)
  const b = hash2(ix + 1, iy)
  const c = hash2(ix, iy + 1)
  const d = hash2(ix + 1, iy + 1)
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy
}

function readPalette(): Palette {
  const styles = getComputedStyle(document.documentElement)
  const glowRgb = parseRgb(styles.getPropertyValue('--brand')) ?? FALLBACK_GLOW
  const strandRgb = parseRgb(styles.getPropertyValue('--brand-on-panel')) ?? FALLBACK_STRAND
  const coreRgb = whiteHot(strandRgb, 0.55)
  return {
    glow: toCss(glowRgb),
    strand: toCss(strandRgb),
    core: toCss(coreRgb),
    glowRgb,
    strandRgb,
    coreRgb,
  }
}

function sampleCard(card: Element): DOMRect | null {
  const rect = card.getBoundingClientRect()
  if (rect.width < 80 || rect.height < 40) return null
  if (rect.bottom < 0 || rect.top > window.innerHeight) return null
  return rect
}

function flickerAt(time: number, seed: number, reduced: boolean): number {
  if (reduced) return 1
  const wobble = (noise2(time * 13 + seed * 2.3, seed * 6.1) - 0.5) * 2
  return 1 - FLICKER * 0.3 * (0.5 + 0.5 * wobble)
}

function traceStrand(
  geometry: BorderGeometry,
  time: number,
  spec: StrandSpec,
  motion: StrandMotion,
  showLimit: number,
  showFrom = 0,
): Path2D {
  const path = new Path2D()
  const perimeter = geometry.perimeter
  let pen = false
  for (const point of geometry.points) {
    const along = Math.min(point.s, perimeter - point.s)
    if (along > showLimit || along < showFrom) {
      pen = false
      continue
    }
    const seed = spec.seed
    const bend = (noise2(point.s / 75 + seed * 17.3, time * 0.7 + seed * 3.1) - 0.5) * 2
    const ripple = (noise2(point.s / 25 + seed * 7.9, time * 1.9 + seed * 5.3) - 0.5) * 2
    const crinkle = (noise2(point.s / 9 + seed * 3.7, time * 4.6 + seed * 1.7) - 0.5) * 2
    const crackle = (noise2(point.s / 4.5 + seed * 9.1, time * 6.8 + seed * 2.9) - 0.5) * 2
    const offset =
      (bend * motion.bend + ripple * motion.ripple) * spec.range +
      (crinkle + crackle * 0.35) * motion.crinkle
    const x = point.x + point.nx * offset
    const y = point.y + point.ny * offset
    if (pen) {
      path.lineTo(x, y)
    } else {
      path.moveTo(x, y)
      pen = true
    }
  }
  if (showFrom <= 0 && showLimit >= perimeter / 2) path.closePath()
  return path
}

function traceOutline(geometry: BorderGeometry, showLimit: number, showFrom: number): Path2D {
  const path = new Path2D()
  const perimeter = geometry.perimeter
  let pen = false
  for (const point of geometry.points) {
    const along = Math.min(point.s, perimeter - point.s)
    if (along > showLimit || along < showFrom) {
      pen = false
      continue
    }
    if (pen) {
      path.lineTo(point.x, point.y)
    } else {
      path.moveTo(point.x, point.y)
      pen = true
    }
  }
  if (showFrom <= 0 && showLimit >= perimeter / 2) path.closePath()
  return path
}

function drawFlare(
  context: CanvasRenderingContext2D,
  point: BorderPoint,
  palette: Palette,
  alpha: number,
): void {
  if (alpha <= 0.01) return
  const radius = 30
  const gradient = context.createRadialGradient(point.x, point.y, 0, point.x, point.y, radius)
  gradient.addColorStop(0, cssRgba(palette.coreRgb, 0.9 * alpha))
  gradient.addColorStop(0.28, cssRgba(palette.strandRgb, 0.55 * alpha))
  gradient.addColorStop(0.62, cssRgba(palette.glowRgb, 0.22 * alpha))
  gradient.addColorStop(1, cssRgba(palette.glowRgb, 0))
  context.globalAlpha = 1
  context.fillStyle = gradient
  context.beginPath()
  context.arc(point.x, point.y, radius, 0, Math.PI * 2)
  context.fill()
  context.fillStyle = cssRgba(palette.coreRgb, 0.9 * alpha)
  context.beginPath()
  context.arc(point.x, point.y, 3.2, 0, Math.PI * 2)
  context.fill()
}

function spawnSpark(geometry: BorderGeometry, time: number, anchorS?: number): Spark {
  const perimeter = geometry.perimeter
  const span = Math.min(perimeter * 0.3, 60 + Math.random() * 90)
  const start = anchorS ?? Math.random() * perimeter
  const from = start - span * (0.2 + Math.random() * 0.6)
  const a = pointAt(geometry, from)
  const b = pointAt(geometry, from + span)
  const mid = pointAt(geometry, from + span / 2)
  const dx = b.x - a.x
  const dy = b.y - a.y
  const length = Math.hypot(dx, dy) || 1
  const perpX = -dy / length
  const perpY = dx / length
  const side = perpX * mid.nx + perpY * mid.ny
  const bow = Math.min(34, length * (0.14 + Math.random() * 0.16) + 5)
  return {
    ax: a.x,
    ay: a.y,
    bx: b.x,
    by: b.y,
    perpX,
    perpY,
    bow: side >= 0 ? bow : -bow,
    length,
    seed: 1 + Math.random() * 60,
    born: time,
    life: 0.35 + Math.random() * 0.45,
  }
}

function buildArcPath(spark: Spark, time: number, secondary: boolean): Path2D {
  const steps = Math.max(8, Math.round(spark.length / 8))
  const path = new Path2D()
  const dx = spark.bx - spark.ax
  const dy = spark.by - spark.ay
  const waveStart = Math.max(spark.length * 0.3, 14)
  const baseWeight = (0.6 + CHAOS) * (1.5 + spark.length * 0.05) * (secondary ? 1.5 : 1)
  for (let i = 0; i < steps; i++) {
    const u = i / (steps - 1)
    const along = u * spark.length
    const taper = Math.sin(Math.PI * u)
    let wave = waveStart
    let weight = baseWeight
    let jag = 0
    for (let octave = 0; octave < 3; octave++) {
      const n =
        (noise2(along / wave + spark.seed * 3 + (secondary ? 11.3 : 0), time * (1.4 + octave * 1.1) + spark.seed * 2.7) - 0.5) * 2
      jag += n * weight * 0.5
      wave *= 0.42
      weight *= 0.4
    }
    const offset = (spark.bow + jag) * taper
    const x = spark.ax + dx * u + spark.perpX * offset
    const y = spark.ay + dy * u + spark.perpY * offset
    if (i === 0) path.moveTo(x, y)
    else path.lineTo(x, y)
  }
  return path
}

type CardArcState = {
  sparks: Spark[]
  nextSparkAt: number
  flashS: number
  flashBorn: number
  flashLife: number
}

/**
 * Monta la capa del borde eléctrico. Debe vivir dentro de `main` para quedar
 * por encima del contenido pero por debajo de la barra de pestañas fija
 * (z-40) y de los diálogos (z-50).
 */
export function ElectricCardBorders({ enabled, mode, replayKey = 'steady' }: { enabled: boolean; mode: ElectricBorderMode; replayKey?: string }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    if (!enabled) return
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return

    const context: CanvasRenderingContext2D = ctx
    const surface: HTMLCanvasElement = canvas
    const reducedMq = window.matchMedia('(prefers-reduced-motion: reduce)')
    let reduced = reducedMq.matches
    let raf = 0
    let idleTimer = 0
    let lastFrame = 0
    let lastTime = 0
    let width = 0
    let height = 0
    let dpr = 1
    let pointerX = 0
    let pointerY = 0
    let pointerActive = false

    const geometryCache = new WeakMap<Element, CachedGeometry>()
    const seenAt = new WeakMap<Element, number>()
    const heat = new WeakMap<Element, number>()
    const arcs = new WeakMap<Element, CardArcState>()
    const startedAt = performance.now()
    let finished = false

    function clearSurface(): void {
      context.setTransform(1, 0, 0, 1, 0, 0)
      context.clearRect(0, 0, surface.width, surface.height)
      context.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    function resize(): void {
      dpr = Math.min(window.devicePixelRatio || 1, 1.5)
      width = window.innerWidth
      height = window.innerHeight
      surface.width = Math.max(1, Math.round(width * dpr))
      surface.height = Math.max(1, Math.round(height * dpr))
      surface.style.width = `${width}px`
      surface.style.height = `${height}px`
      context.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    function getGeometry(card: Element, rect: DOMRect): BorderGeometry {
      const cached = geometryCache.get(card)
      const radius = cached ? cached.radius : parseFloat(getComputedStyle(card).borderTopLeftRadius) || 0
      if (cached && Math.abs(cached.width - rect.width) < 0.5 && Math.abs(cached.height - rect.height) < 0.5) {
        return cached.geometry
      }
      const geometry = buildGeometry(rect.width, rect.height, radius)
      geometryCache.set(card, { width: rect.width, height: rect.height, radius, geometry })
      return geometry
    }

    function heatTarget(rect: DOMRect): number {
      if (!pointerActive) return 0
      const closestX = clamp(pointerX, rect.left, rect.right)
      const closestY = clamp(pointerY, rect.top, rect.bottom)
      const distance = Math.hypot(pointerX - closestX, pointerY - closestY)
      if (distance <= 0) return 1
      if (distance >= HOVER_REACH) return 0
      const t = 1 - distance / HOVER_REACH
      return t * t
    }

    function draw(now: number): boolean {
      const lifeElapsed = now - startedAt
      if (mode === 'intro' && lifeElapsed >= INTRO_ONLY_MS) {
        finished = true
        clearSurface()
        return false
      }
      const introPhase = mode === 'intro' ? clamp(lifeElapsed / INTRO_ONLY_MS, 0, 1) : 1
      const dt = lastTime ? clamp((now - lastTime) / 1000, 0, 0.1) : 0
      lastTime = now
      const time = reduced ? 0 : (now / 1000) * SPEED
      const palette = readPalette()

      context.setTransform(dpr, 0, 0, dpr, 0, 0)
      context.clearRect(0, 0, width, height)
      context.lineJoin = 'round'
      context.lineCap = 'round'

      let hasCards = false
      const cards = document.querySelectorAll<HTMLElement>(CARD_SELECTOR)
      for (const card of cards) {
        if (card.parentElement?.closest('.rounded-card')) continue
        const rect = sampleCard(card)
        if (!rect) continue
        hasCards = true
        const geometry = getGeometry(card, rect)

        let intro = 1
        let reveal = 1
        let showFrom = 0
        let showLimit = geometry.perimeter / 2
        /* En Solo intro la vida son dos mitades: la intro crece del inicio al final
           y la salida barre en el mismo sentido, borrando desde el inicio. */
        let flareS = 0
        let flareAlpha = 0
        let wipeFade = 1
        if (mode === 'intro') {
          if (reduced) {
            reveal = 1
          } else if (introPhase <= 0.5) {
            const grow = introPhase * 2
            reveal = smoothstep(0, 1, grow)
            showLimit = (geometry.perimeter / 2) * reveal
            flareS = showLimit
            flareAlpha = Math.sin(Math.PI * grow)
          } else {
            const erase = (introPhase - 0.5) * 2
            const wipe = smoothstep(0, 1, erase)
            showFrom = (geometry.perimeter / 2) * wipe
            showLimit = geometry.perimeter / 2
            flareS = showFrom
            flareAlpha = Math.sin(Math.PI * erase)
            wipeFade = 1 - wipe
          }
        } else {
          let firstSeen = seenAt.get(card)
          if (firstSeen === undefined) {
            firstSeen = now
            seenAt.set(card, firstSeen)
          }
          const introElapsed = reduced ? INTRO_SECONDS : (now - firstSeen) / 1000
          intro = clamp(introElapsed / INTRO_SECONDS, 0, 1)
          reveal = smoothstep(0, 1, intro)
          showLimit = (geometry.perimeter / 2) * reveal
        }

        let currentHeat = heat.get(card) ?? 0
        if (!reduced) {
          const target = heatTarget(rect)
          currentHeat += (target - currentHeat) * (1 - Math.exp(-dt / 0.2))
          heat.set(card, currentHeat)
        }

        const energy = 1 + currentHeat * 0.5
        const motion: StrandMotion = {
          bend: SPREAD * 11 * energy,
          ripple: SPREAD * 5.5 * energy,
          crinkle: CHAOS * 5.5 * energy,
        }
        const strandCount = clamp(
          BASE_STRANDS + Math.round(currentHeat * (MAX_STRANDS - BASE_STRANDS)),
          1,
          STRAND_SPECS.length,
        )
        const baseAlpha = clamp(0.82 + currentHeat * 0.18, 0, 1)

        context.save()
        context.translate(rect.left, rect.top)

        /* Contorno base tenue: mantiene legible el borde mientras las hebras corren. */
        if (reveal > 0) {
          const outline = showFrom > 0 ? traceOutline(geometry, showLimit, showFrom) : geometry.outline
          context.globalAlpha = 0.26 * baseAlpha * reveal
          context.strokeStyle = palette.glow
          context.lineWidth = THICKNESS * 2.6
          context.stroke(outline)

          context.globalAlpha = 0.6 * baseAlpha * reveal
          context.strokeStyle = palette.strand
          context.lineWidth = Math.max(1, THICKNESS * 0.45)
          context.stroke(outline)
        }

        for (let i = 0; i < strandCount; i++) {
          const spec = STRAND_SPECS[i]
          if (!spec) continue
          const flicker = flickerAt(time, spec.seed, reduced)
          const weight = (spec.lead ? 1 : 0.72) * (1 + currentHeat * 0.3)
          const alpha = baseAlpha * flicker * (spec.lead ? 1 : 0.58)
          if (alpha <= 0.004) continue
          const path = traceStrand(geometry, time, spec, motion, showLimit, showFrom)
          const lineWidth = THICKNESS * weight

          context.globalAlpha = alpha * 0.2 * (1 + currentHeat * 0.45)
          context.strokeStyle = palette.glow
          context.lineWidth = lineWidth * 5.4
          context.stroke(path)

          context.globalAlpha = alpha * 0.9
          context.strokeStyle = palette.strand
          context.lineWidth = lineWidth
          context.stroke(path)

          context.globalAlpha = alpha * 0.95
          context.strokeStyle = palette.core
          context.lineWidth = Math.max(0.6, lineWidth * 0.36)
          context.stroke(path)
        }

        /* Focos de la intro: dos frentes que corren del centro del borde superior al inferior. */
        if (!reduced && (mode === 'intro' ? flareAlpha > 0.01 : intro < 1)) {
          const activeS = mode === 'intro' ? flareS : showLimit
          const activeAlpha = mode === 'intro' ? flareAlpha : Math.sin(Math.PI * intro)
          drawFlare(context, pointAt(geometry, activeS), palette, activeAlpha)
          drawFlare(context, pointAt(geometry, geometry.perimeter - activeS), palette, activeAlpha)
        }

        /* Foco pegado al punto del borde más cercano al puntero. */
        if (currentHeat > 0.04) {
          const spotS = nearestS(geometry, pointerX - rect.left, pointerY - rect.top)
          const wobble = reduced ? 1 : 0.85 + 0.15 * Math.sin(time * 17 + card.offsetTop * 0.02)
          drawFlare(context, pointAt(geometry, spotS), palette, currentHeat * 0.9 * wobble * wipeFade)
        }

        let state = arcs.get(card)
        if (!state) {
          state = { sparks: [], nextSparkAt: time + 0.35 + Math.random() * 0.6, flashS: 0, flashBorn: -1, flashLife: 0 }
          arcs.set(card, state)
        }
        if (!reduced && intro >= 1) {
          state.sparks = state.sparks.filter(spark => time - spark.born < spark.life)
          if (time >= state.nextSparkAt && state.sparks.length < MAX_ARCS && (mode === 'on' || introPhase < 0.25)) {
            const nearPointer = currentHeat > 0.25
            const anchor = nearPointer
              ? nearestS(geometry, pointerX - rect.left, pointerY - rect.top)
              : undefined
            const spark = spawnSpark(geometry, time, anchor)
            state.sparks.push(spark)
            state.flashS = nearestS(geometry, spark.ax, spark.ay)
            state.flashBorn = time
            state.flashLife = 0.22
            const rate = ARC_RATE * (0.7 + currentHeat * 1.6)
            state.nextSparkAt = time + (0.55 + Math.random() * 0.85) / rate
          }

          if (state.flashLife > 0 && time - state.flashBorn < state.flashLife) {
            const progress = (time - state.flashBorn) / state.flashLife
            drawFlare(context, pointAt(geometry, state.flashS), palette, (1 - progress) * (0.65 + currentHeat * 0.25) * wipeFade)
          }

          const glowWidth = THICKNESS * 2.4
          for (const spark of state.sparks) {
            const progress = clamp((time - spark.born) / spark.life, 0, 1)
            const alpha = (progress < 0.18 ? progress / 0.18 : 1 - (progress - 0.18) / 0.82) * wipeFade
            if (alpha <= 0.01) continue
            const primary = buildArcPath(spark, time, false)
            const secondary = buildArcPath(spark, time, true)

            context.globalAlpha = alpha * 0.24
            context.strokeStyle = palette.glow
            context.lineWidth = glowWidth
            context.stroke(primary)
            context.stroke(secondary)

            context.globalAlpha = alpha * 0.92
            context.strokeStyle = palette.core
            context.lineWidth = Math.max(0.8, THICKNESS * 0.42)
            context.stroke(primary)

            context.globalAlpha = alpha * 0.35
            context.strokeStyle = palette.strand
            context.lineWidth = Math.max(0.6, THICKNESS * 0.28)
            context.stroke(secondary)
          }
        }

        context.restore()
      }
      return hasCards
    }

    function tick(now: number): void {
      raf = 0
      if (finished || reduced || document.visibilityState === 'hidden') return
      if (now - lastFrame >= FRAME_MS) {
        lastFrame = now
        const hasCards = draw(now)
        if (finished) return
        if (!hasCards) {
          idleTimer = window.setTimeout(() => {
            idleTimer = 0
            schedule()
          }, IDLE_POLL_MS)
          return
        }
      }
      raf = requestAnimationFrame(tick)
    }

    function clearTimers(): void {
      if (raf) {
        cancelAnimationFrame(raf)
        raf = 0
      }
      if (idleTimer) {
        window.clearTimeout(idleTimer)
        idleTimer = 0
      }
    }

    function schedule(): void {
      if (idleTimer) {
        window.clearTimeout(idleTimer)
        idleTimer = 0
      }
      if (finished) return
      if (reduced) {
        draw(performance.now())
        if (finished) return
        if (mode === 'intro') {
          const remaining = Math.max(0, INTRO_ONLY_MS - (performance.now() - startedAt))
          if (remaining === 0) {
            finished = true
            clearSurface()
            return
          }
          idleTimer = window.setTimeout(() => {
            idleTimer = 0
            finished = true
            clearSurface()
          }, remaining)
        }
        return
      }
      if (document.visibilityState === 'hidden') return
      if (!raf) raf = requestAnimationFrame(tick)
    }

    function onResize(): void {
      resize()
      schedule()
    }
    function onScroll(): void {
      schedule()
    }
    function onWake(): void {
      schedule()
    }
    function onPointerMove(event: PointerEvent): void {
      if (event.pointerType !== 'mouse' && event.pointerType !== 'pen') return
      pointerX = event.clientX
      pointerY = event.clientY
      const wasActive = pointerActive
      pointerActive = true
      if (!wasActive) schedule()
    }
    function onPointerLeave(): void {
      pointerActive = false
    }
    function onReduceChange(): void {
      reduced = reducedMq.matches
      clearTimers()
      lastFrame = 0
      schedule()
    }
    function onVisibility(): void {
      if (document.visibilityState === 'hidden') {
        clearTimers()
        return
      }
      lastFrame = 0
      schedule()
    }

    resize()
    schedule()
    window.addEventListener('resize', onResize)
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('pointermove', onPointerMove, { passive: true })
    window.addEventListener('click', onWake, { passive: true })
    document.addEventListener('visibilitychange', onVisibility)
    document.documentElement.addEventListener('pointerleave', onPointerLeave)
    reducedMq.addEventListener('change', onReduceChange)

    return () => {
      clearTimers()
      window.removeEventListener('resize', onResize)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('click', onWake)
      document.removeEventListener('visibilitychange', onVisibility)
      document.documentElement.removeEventListener('pointerleave', onPointerLeave)
      reducedMq.removeEventListener('change', onReduceChange)
      context.setTransform(1, 0, 0, 1, 0, 0)
      context.clearRect(0, 0, surface.width, surface.height)
    }
  }, [enabled, mode, replayKey])

  if (!enabled) return null
  return <canvas ref={canvasRef} className="electric-card-layer" aria-hidden="true" />
}
