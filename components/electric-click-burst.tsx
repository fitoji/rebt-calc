'use client'

import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'

/*
 * Chispa eléctrica al clic en modo Didáctico.
 *
 * Una única capa de canvas a pantalla completa, con `pointer-events: none` y
 * hasta 5 ráfagas simultáneas, pinta un anillo dentado y chispas en el punto
 * del clic: dos ciclos de 560 ms que se apagan solos a los 1,8 s. En modo
 * Cálculo no se monta el listener y nada ocurre. Con prefers-reduced-motion se
 * dibuja solo el anillo estático durante ~1,1 s. El prototipo de referencia
 * vive en design/electric-click/01-click-burst.html.
 */

type Rgb = { r: number; g: number; b: number }
type Palette = { brand: Rgb; mark: Rgb; paper: Rgb; hot: Rgb }

type Strand = {
  start: number
  span: number
  points: number
  jitter: number[]
  width: number
  accent: boolean
  phase: number
  spin: number
}

type Arc = {
  angle: number
  reach: number
  mids: number[]
  width: number
  accent: boolean
  phase: number
}

type Spark = {
  angle: number
  speed: number
  size: number
  life: number
  accent: boolean
  drift: number
  delay: number
}

type Ember = {
  angle: number
  radius: number
  speed: number
  size: number
  life: number
  accent: boolean
}

type Burst = {
  x: number
  y: number
  seed: number
  strands: Strand[]
  arcs: Arc[]
  sparks: Spark[]
  embers: Ember[]
  start: number
  palette: Palette
}

const TAU = Math.PI * 2
const DURATION = 1800
const CYCLE = 560
const MAX_BURSTS = 5
const STATIC_RING_MS = 1100

function parseHex(hex: string): Rgb | null {
  let value = hex.replace('#', '').trim()
  if (value.length === 3) value = value[0] + value[0] + value[1] + value[1] + value[2] + value[2]
  if (value.length !== 6) return null
  const n = parseInt(value, 16)
  if (Number.isNaN(n)) return null
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 }
}

function parseColor(value: string, fallback: Rgb): Rgb {
  const text = value.trim()
  if (!text) return fallback
  if (text.charAt(0) === '#') {
    const hex = parseHex(text)
    if (hex) return hex
  }
  const m = text.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/i)
  if (m) return { r: Math.round(+m[1]), g: Math.round(+m[2]), b: Math.round(+m[3]) }
  return fallback
}

function rgba(c: Rgb, alpha: number): string {
  const a = Math.min(1, Math.max(0, alpha))
  return `rgba(${c.r},${c.g},${c.b},${a.toFixed(3)})`
}

function mix(c1: Rgb, c2: Rgb, t: number): Rgb {
  return {
    r: Math.round(c1.r + (c2.r - c1.r) * t),
    g: Math.round(c1.g + (c2.g - c1.g) * t),
    b: Math.round(c1.b + (c2.b - c1.b) * t),
  }
}

function readPalette(): Palette {
  const styles = getComputedStyle(document.documentElement)
  const brand = parseColor(styles.getPropertyValue('--brand'), { r: 79, g: 70, b: 229 })
  const mark = parseColor(styles.getPropertyValue('--brand-on-panel'), brand)
  const paper = parseColor(styles.getPropertyValue('--paper'), { r: 255, g: 255, b: 255 })
  return { brand, mark, paper, hot: mix(brand, paper, 0.62) }
}

function makeRng(seed: number): () => number {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v
}

function smoothstep(a: number, b: number, x: number): number {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}

function easeOutCubic(t: number): number {
  const v = clamp01(t)
  return 1 - Math.pow(1 - v, 3)
}

function createBurst(x: number, y: number, palette: Palette): Burst {
  const seed = (Math.random() * 0xffffffff) >>> 0
  const rand = makeRng(seed)
  const strands: Strand[] = []
  const arcs: Arc[] = []
  const sparks: Spark[] = []
  const embers: Ember[] = []

  for (let i = 0; i < 3; i++) {
    const n = 16 + Math.floor(rand() * 8)
    const jitter: number[] = []
    for (let j = 0; j < n; j++) jitter.push(rand() * 2 - 1)
    strands.push({
      start: rand() * TAU,
      span: (0.58 + rand() * 0.36) * TAU,
      points: n,
      jitter,
      width: 1.6 + rand() * 0.8,
      accent: i === 1,
      phase: rand() * TAU,
      spin: (rand() * 2 - 1) * 0.6,
    })
  }

  for (let i = 0; i < 6; i++) {
    const mids: number[] = []
    for (let j = 0; j < 3; j++) mids.push(rand() * 2 - 1)
    arcs.push({
      angle: rand() * TAU,
      reach: 0.72 + rand() * 0.34,
      mids,
      width: 1 + rand() * 0.9,
      accent: i % 3 === 0,
      phase: rand() * TAU,
    })
  }

  for (let i = 0; i < 24; i++) {
    sparks.push({
      angle: rand() * TAU,
      speed: 130 + rand() * 230,
      size: 1 + rand() * 1.8,
      life: 340 + rand() * 700,
      accent: i % 2 === 0,
      drift: (rand() * 2 - 1) * 26,
      delay: i % 2 === 0 ? 20 + rand() * 120 : CYCLE + 20 + rand() * 160,
    })
  }

  for (let i = 0; i < 9; i++) {
    embers.push({
      angle: rand() * TAU,
      radius: 16 + rand() * 34,
      speed: (rand() * 2 - 1) * 0.8,
      size: 0.8 + rand() * 1.4,
      life: 1000 + rand() * 780,
      accent: i % 3 === 0,
    })
  }

  return { x, y, seed, strands, arcs, sparks, embers, start: 0, palette }
}

function drawBurst(ctx: CanvasRenderingContext2D, b: Burst, elapsed: number, staticMode: boolean): void {
  const { brand: BRAND, mark: BRAND_MARK, paper: PAPER, hot: HOT } = b.palette
  const t = staticMode ? 120 : elapsed
  const alphaEnv = smoothstep(0, 60, t) * (1 - smoothstep(1180, DURATION, t))
  if (!staticMode && elapsed >= DURATION) return
  if (alphaEnv <= 0 && !staticMode) return

  let cycle = 0
  let p = 0
  let ringActive = false
  if (staticMode) {
    p = 0.55
    ringActive = true
  } else if (elapsed < CYCLE * 2) {
    cycle = Math.floor(elapsed / CYCLE)
    p = (elapsed - cycle * CYCLE) / CYCLE
    ringActive = true
  }

  let baseR: number
  let pulseAlpha: number
  if (ringActive) {
    baseR = 22 + cycle * 22 + 66 * easeOutCubic(p)
    pulseAlpha = (1 - p * p * 0.9) * (cycle === 0 ? 1 : 0.86)
  } else {
    baseR = 88 + 22 * ((elapsed - CYCLE * 2) / (DURATION - CYCLE * 2))
    pulseAlpha = 0.34 * (1 - smoothstep(CYCLE * 2, DURATION, elapsed))
  }
  const ringAlpha = clamp01(pulseAlpha) * alphaEnv
  const resolvedRingAlpha = staticMode ? clamp01(ringAlpha * 1.25) : ringAlpha
  const coreFade = ringActive ? 1 : 1 - smoothstep(CYCLE * 2, DURATION, elapsed)

  /* Halo y brillo de marca */
  if (resolvedRingAlpha > 0.004) {
    const glowR = baseR * 1.5 + 10
    const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, glowR)
    g.addColorStop(0, rgba(HOT, 0.72 * resolvedRingAlpha))
    g.addColorStop(0.3, rgba(BRAND, 0.55 * resolvedRingAlpha))
    g.addColorStop(0.65, rgba(BRAND, 0.2 * resolvedRingAlpha))
    g.addColorStop(1, rgba(BRAND, 0))
    ctx.save()
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(b.x, b.y, glowR, 0, TAU)
    ctx.fill()
    ctx.restore()
  }

  /* Núcleo caliente en color de marca + destello */
  const coreAlpha = alphaEnv * coreFade * (ringActive ? 0.72 + 0.28 * (1 - p) : 0.45)
  const coreR = 5 + (ringActive ? 5 * Math.sin(Math.PI * p) : 0)
  if (coreAlpha > 0.01 && coreFade > 0) {
    ctx.save()
    ctx.globalAlpha = clamp01(coreAlpha)
    ctx.strokeStyle = rgba(BRAND_MARK, 0.95)
    ctx.lineWidth = 1.6
    ctx.lineCap = 'round'
    const flare = 14 + coreR * 2
    ctx.beginPath()
    ctx.moveTo(b.x - flare, b.y)
    ctx.lineTo(b.x + flare, b.y)
    ctx.moveTo(b.x, b.y - flare)
    ctx.lineTo(b.x, b.y + flare)
    ctx.stroke()
    const cg = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, coreR * 1.6)
    cg.addColorStop(0, rgba(PAPER, 0.95))
    cg.addColorStop(0.45, rgba(HOT, 0.9))
    cg.addColorStop(1, rgba(BRAND, 0))
    ctx.fillStyle = cg
    ctx.beginPath()
    ctx.arc(b.x, b.y, coreR * 1.6, 0, TAU)
    ctx.fill()
    ctx.restore()
  }

  /* Anillo dentado y filamentos radiales */
  if (ringActive && resolvedRingAlpha > 0.01) {
    const speedT = staticMode ? 0 : elapsed / 1000
    for (const st of b.strands) {
      const col = st.accent ? BRAND_MARK : BRAND
      const flicker = 0.82 + 0.18 * Math.sin(t * 0.045 + st.phase)
      const a = clamp01(resolvedRingAlpha * flicker)
      const rot = staticMode ? 0 : speedT * st.spin * 0.25
      ctx.save()
      ctx.globalAlpha = a
      ctx.strokeStyle = rgba(col, 1)
      ctx.lineWidth = st.width
      ctx.lineJoin = 'round'
      ctx.lineCap = 'round'
      ctx.shadowColor = rgba(col, 0.85)
      ctx.shadowBlur = 14
      ctx.beginPath()
      for (let k = 0; k < st.points; k++) {
        const frac = k / (st.points - 1)
        const ang = st.start + rot + frac * st.span
        const wobble = 1 + st.jitter[k] * 0.14 + 0.035 * Math.sin(t * 0.032 + k * 1.7 + st.phase)
        const r = baseR * wobble
        const px = b.x + Math.cos(ang) * r
        const py = b.y + Math.sin(ang) * r
        if (k === 0) ctx.moveTo(px, py)
        else ctx.lineTo(px, py)
      }
      ctx.stroke()
      ctx.shadowBlur = 0
      ctx.globalAlpha = clamp01(a * 0.9)
      ctx.strokeStyle = rgba(HOT, 0.9)
      ctx.lineWidth = Math.max(0.7, st.width * 0.42)
      ctx.stroke()
      ctx.restore()
    }

    for (const arc of b.arcs) {
      const fCol = arc.accent ? BRAND_MARK : BRAND
      const flick = 0.55 + 0.45 * Math.abs(Math.sin(t * 0.05 + arc.phase))
      ctx.save()
      ctx.globalAlpha = clamp01(resolvedRingAlpha * flick)
      ctx.strokeStyle = rgba(fCol, 0.9)
      ctx.lineWidth = arc.width
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.shadowColor = rgba(fCol, 0.6)
      ctx.shadowBlur = 8
      ctx.beginPath()
      const startR = Math.max(4, baseR * 0.22)
      const endR = baseR * arc.reach
      const a0 = arc.angle + (staticMode ? 0 : elapsed * 0.0002)
      const midAng = a0 + arc.mids[0] * 0.12
      const m1x = b.x + Math.cos(midAng) * (startR + (endR - startR) * 0.36)
      const m1y = b.y + Math.sin(midAng) * (startR + (endR - startR) * 0.36)
      const m2x = b.x + Math.cos(a0 - arc.mids[1] * 0.14) * (startR + (endR - startR) * 0.68)
      const m2y = b.y + Math.sin(a0 - arc.mids[1] * 0.14) * (startR + (endR - startR) * 0.68)
      ctx.moveTo(b.x + Math.cos(a0) * startR, b.y + Math.sin(a0) * startR)
      ctx.lineTo(m1x, m1y)
      ctx.lineTo(m2x, m2y)
      ctx.lineTo(b.x + Math.cos(a0) * endR, b.y + Math.sin(a0) * endR)
      ctx.stroke()
      ctx.restore()
    }
  }

  /* Modo reducido: anillo estático, sin movimiento */
  if (staticMode) {
    for (let d = 0; d < 12; d++) {
      const da = (d / 12) * TAU + 0.2
      const dr = baseR * (1.08 + 0.16 * Math.sin(d * 2.3))
      const dcol = d % 3 === 0 ? BRAND_MARK : BRAND
      ctx.save()
      ctx.globalAlpha = 0.95
      ctx.fillStyle = rgba(dcol, 1)
      ctx.shadowColor = rgba(dcol, 0.8)
      ctx.shadowBlur = 8
      ctx.beginPath()
      ctx.arc(b.x + Math.cos(da) * dr, b.y + Math.sin(da) * dr, 2 + (d % 3) * 0.6, 0, TAU)
      ctx.fill()
      ctx.restore()
    }
    return
  }

  /* Chispas radiales */
  for (const sp of b.sparks) {
    const age = elapsed - sp.delay
    if (age < 0 || age > sp.life) continue
    const lifeT = age / sp.life
    const fade = Math.pow(1 - lifeT, 1.5)
    if (fade <= 0.01) continue
    const kDrag = 2.6
    const travel = (sp.speed * (1 - Math.exp((-kDrag * age) / 1000))) / kDrag
    const dx = Math.cos(sp.angle) * travel
    const dy = Math.sin(sp.angle) * travel + 14 * lifeT * lifeT + sp.drift * lifeT
    const sx = b.x + dx
    const sy = b.y + dy
    const age2 = Math.max(0, age - 34)
    const travel2 = (sp.speed * (1 - Math.exp((-kDrag * age2) / 1000))) / kDrag
    const lifeT2 = age2 / sp.life
    const sx2 = b.x + Math.cos(sp.angle) * travel2
    const sy2 = b.y + Math.sin(sp.angle) * travel2 + 14 * lifeT2 * lifeT2 + sp.drift * lifeT2
    const scol = sp.accent ? BRAND_MARK : BRAND
    ctx.save()
    ctx.globalAlpha = clamp01(fade * alphaEnv)
    ctx.strokeStyle = rgba(scol, 0.95)
    ctx.lineWidth = sp.size
    ctx.lineCap = 'round'
    ctx.shadowColor = rgba(scol, 0.7)
    ctx.shadowBlur = 8
    ctx.beginPath()
    ctx.moveTo(sx2, sy2)
    ctx.lineTo(sx, sy)
    ctx.stroke()
    ctx.restore()
  }

  /* Ascuas lentas que acompañan el apagado */
  for (const em of b.embers) {
    if (elapsed >= em.life) continue
    const ef = Math.pow(1 - elapsed / em.life, 1.4)
    const ea = em.angle + elapsed * 0.001 * em.speed * 6
    const er = em.radius + 10 * Math.sin(elapsed * 0.004 + em.angle) + 16 * (elapsed / em.life)
    const ex = b.x + Math.cos(ea) * er
    const ey = b.y + Math.sin(ea) * er
    const ecol = em.accent ? BRAND_MARK : BRAND
    ctx.save()
    ctx.globalAlpha = clamp01(ef * alphaEnv * 0.9)
    ctx.fillStyle = rgba(ecol, 1)
    ctx.shadowColor = rgba(ecol, 0.8)
    ctx.shadowBlur = 6
    ctx.beginPath()
    ctx.arc(ex, ey, em.size, 0, TAU)
    ctx.fill()
    ctx.restore()
  }
}

/**
 * Monta la capa de la chispa en `document.body` (fuera del contexto de apilado
 * de `main.isolate`, para que también se vea sobre los diálogos). El listener
 * del documento solo existe mientras `enabled` es true: en modo Cálculo no hay
 * ningún efecto que escuche clics.
 */
export function ElectricClickBurst({ enabled }: { enabled: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    if (!enabled) return
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const surface: HTMLCanvasElement = canvas
    const context: CanvasRenderingContext2D = ctx

    let width = 0
    let height = 0
    const bursts: Burst[] = []
    let rafId: number | null = null
    let staticTimer: ReturnType<typeof setTimeout> | null = null
    const reduceMq = window.matchMedia('(prefers-reduced-motion: reduce)')

    function clearSurface(): void {
      context.save()
      context.setTransform(1, 0, 0, 1, 0, 0)
      context.clearRect(0, 0, surface.width, surface.height)
      context.restore()
    }

    function resize(): void {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      width = window.innerWidth
      height = window.innerHeight
      surface.width = Math.max(1, Math.round(width * dpr))
      surface.height = Math.max(1, Math.round(height * dpr))
      surface.style.width = `${width}px`
      surface.style.height = `${height}px`
      context.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    function tick(now: number): void {
      rafId = null
      clearSurface()
      for (let i = bursts.length - 1; i >= 0; i--) {
        const b = bursts[i]
        let elapsed = now - b.start
        if (elapsed >= DURATION) {
          bursts.splice(i, 1)
          continue
        }
        if (elapsed < 0) elapsed = 0
        drawBurst(context, b, elapsed, false)
      }
      if (bursts.length) {
        rafId = requestAnimationFrame(tick)
      } else {
        clearSurface()
      }
    }

    function stopAll(): void {
      bursts.length = 0
      if (rafId !== null) {
        cancelAnimationFrame(rafId)
        rafId = null
      }
      if (staticTimer !== null) {
        clearTimeout(staticTimer)
        staticTimer = null
      }
      clearSurface()
    }

    function drawStaticBurst(x: number, y: number): void {
      const b = createBurst(x, y, readPalette())
      clearSurface()
      drawBurst(context, b, 120, true)
      if (staticTimer !== null) clearTimeout(staticTimer)
      staticTimer = setTimeout(() => {
        staticTimer = null
        if (bursts.length === 0 && rafId === null) clearSurface()
      }, STATIC_RING_MS)
    }

    function spawn(x: number, y: number): void {
      if (reduceMq.matches) {
        drawStaticBurst(x, y)
        return
      }
      while (bursts.length >= MAX_BURSTS) bursts.shift()
      const b = createBurst(x, y, readPalette())
      b.start = performance.now()
      bursts.push(b)
      if (rafId === null) rafId = requestAnimationFrame(tick)
    }

    function onPointerDown(e: PointerEvent): void {
      if (e.pointerType === 'mouse' && e.button !== 0) return
      const target = e.target instanceof Element ? e.target : null
      if (target?.closest('#explanation-mode')) return
      spawn(e.clientX, e.clientY)
    }

    function onReduceChange(): void {
      if (reduceMq.matches) stopAll()
    }

    resize()
    window.addEventListener('resize', resize)
    document.addEventListener('pointerdown', onPointerDown, { passive: true })
    reduceMq.addEventListener('change', onReduceChange)

    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('resize', resize)
      reduceMq.removeEventListener('change', onReduceChange)
      stopAll()
    }
  }, [enabled])

  if (typeof document === 'undefined') return null
  return createPortal(<canvas ref={canvasRef} className="electric-click-layer" aria-hidden="true" />, document.body)
}
