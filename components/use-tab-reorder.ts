'use client'

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent as ReactMouseEvent, type PointerEvent, type RefObject } from 'react'

type ReorderOptions = {
  order: string[]
  visibleTabs: string[]
  onOrderChange: (order: string[]) => void
  listRef: RefObject<HTMLDivElement | null>
}

type Gesture = {
  tab: string
  pointerId: number
  startX: number
  startY: number
  rects: DOMRect[]
  active: boolean
  originalOrder: string[]
  offsetX: number
  originLeft: number
  originIndex: number
  dropIndex: number
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))

const TAB_LABELS: Record<string, string> = {
  resumen: 'Resumen',
  cargas: 'Previsión de cargas',
  lga: 'LGA',
  di: 'DI',
  interiores: 'Cuadros',
  esquema: 'Esquema',
  administrativos: 'Administrativos',
}

/**
 * Reorden horizontal de los tabs. El puntero sigue al item real (no a un clon),
 * el teclado usa Space para levantar y flechas para mover, y el orden se anima
 * con view transitions cuando el navegador las ofrece.
 */
export function useTabReorder({ order, visibleTabs, onOrderChange, listRef }: ReorderOptions) {
  const [dragging, setDragging] = useState<string | null>(null)
  const [grabbed, setGrabbed] = useState<string | null>(null)
  const [status, setStatus] = useState('')
  const [, recomputeIndicator] = useState(0)
  const gesture = useRef<Gesture | null>(null)
  const grabbedOrder = useRef<string[] | null>(null)
  const suppressClick = useRef(false)
  const beforeRects = useRef<Map<string, DOMRect> | null>(null)
  const orderRef = useRef(order)
  const visibleRef = useRef(visibleTabs)

  useEffect(() => {
    orderRef.current = order
    visibleRef.current = visibleTabs
  }, [order, visibleTabs])

  const announce = useCallback((message: string) => {
    setStatus('')
    window.requestAnimationFrame(() => setStatus(message))
  }, [])

  const commit = useCallback((next: string[], animate = true) => {
    const list = listRef.current
    if (animate && list) {
      beforeRects.current = new Map(
        [...list.querySelectorAll<HTMLElement>('[data-tab-value]')]
          .map(element => [element.dataset.tabValue!, element.getBoundingClientRect()] as const),
      )
    } else {
      beforeRects.current = null
    }
    onOrderChange(next)
  }, [listRef, onOrderChange])

  // FLIP: cada tab viaja desde su rect anterior hasta el nuevo. Sin view
  // transitions no hay snapshots translúcidos durante el movimiento.
  useLayoutEffect(() => {
    const previous = beforeRects.current
    if (!previous) return
    beforeRects.current = null
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const list = listRef.current
    if (!list) return
    const animations: Promise<unknown>[] = []
    for (const element of list.querySelectorAll<HTMLElement>('[data-tab-value]')) {
      const old = previous.get(element.dataset.tabValue!)
      if (!old) continue
      const now = element.getBoundingClientRect()
      const dx = old.left - now.left
      const dy = old.top - now.top
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue
      animations.push(element.animate(
        [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }],
        { duration: 160, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' },
      ).finished.catch(() => undefined))
    }
    // Base UI mide el indicador durante el render; con el FLIP en marcha esa
    // medida incluye el desplazamiento temporal. Se vuelve a medir al terminar.
    if (animations.length === 0) return
    let cancelled = false
    void Promise.all(animations).then(() => {
      if (!cancelled) recomputeIndicator(value => value + 1)
    })
    return () => {
      cancelled = true
    }
  }, [order, visibleTabs, listRef])

  const clearPointerStyles = useCallback(() => {
    const list = listRef.current
    if (!list) return
    const bar = list.querySelector<HTMLElement>('.tab-bar') ?? list
    bar.removeAttribute('data-reorder-drop')
    bar.style.removeProperty('--reorder-x')
    bar.style.removeProperty('--reorder-y')
    bar.style.removeProperty('--reorder-h')
    list.querySelectorAll<HTMLElement>('[data-tab-value]').forEach(element => {
      element.style.removeProperty('--drag-x')
      element.style.removeProperty('--drag-y')
      element.style.removeProperty('--shift-x')
      element.removeAttribute('data-reorder-shift')
    })
  }, [listRef])

  /** Desplaza los hermanos para abrir el hueco donde va a caer el tab. */
  const shiftSiblings = useCallback((tab: string, from: number, to: number, rects: DOMRect[]) => {
    const list = listRef.current
    if (!list) return
    const width = rects[from].width + 4
    const elements = [...list.querySelectorAll<HTMLElement>('[data-tab-value]')]
    elements.forEach((element, index) => {
      if (element.dataset.tabValue === tab) return
      let shift = 0
      if (from < to && index > from && index <= to) shift = -width
      else if (from > to && index >= to && index < from) shift = width
      if (shift === 0) {
        element.style.removeProperty('--shift-x')
        element.removeAttribute('data-reorder-shift')
      } else {
        element.style.setProperty('--shift-x', `${shift}px`)
        element.dataset.reorderShift = ''
      }
    })
  }, [listRef])

  const finishDrag = useCallback(() => {
    gesture.current = null
    setDragging(null)
    clearPointerStyles()
    suppressClick.current = true
    window.setTimeout(() => { suppressClick.current = false }, 0)
  }, [clearPointerStyles])

  const onPointerDown = useCallback((event: PointerEvent<HTMLElement>, tab: string) => {
    if (event.button !== 0) return
    const list = listRef.current
    if (!list) return
    const elements = [...list.querySelectorAll<HTMLElement>('[data-tab-value]')]
    const rects = elements.map(element => element.getBoundingClientRect())
    const originIndex = elements.findIndex(element => element.dataset.tabValue === tab)
    gesture.current = {
      tab,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      rects,
      active: false,
      originalOrder: orderRef.current,
      offsetX: event.clientX - rects[originIndex].left,
      originLeft: rects[originIndex].left,
      originIndex,
      dropIndex: originIndex,
    }
    event.currentTarget.setPointerCapture(event.pointerId)
  }, [listRef])

  useEffect(() => {
    const onMove = (event: globalThis.PointerEvent) => {
      const active = gesture.current
      const list = listRef.current
      if (!active || !list || event.pointerId !== active.pointerId) return

      if (!active.active) {
        if (Math.abs(event.clientX - active.startX) < 4 && Math.abs(event.clientY - active.startY) < 4) return
        active.active = true
        setDragging(active.tab)
      }

      const element = list.querySelector<HTMLElement>(`[data-tab-value="${active.tab}"]`)
      if (element) {
        element.style.setProperty('--drag-x', `${event.clientX - active.offsetX - active.originLeft}px`)
        element.style.setProperty('--drag-y', '0px')
      }

      const first = active.rects[0]
      const last = active.rects[active.rects.length - 1]
      const x = clamp(event.clientX, first.left, last.right)
      let index = active.rects.length
      for (let i = 0; i < active.rects.length; i += 1) {
        if (x < active.rects[i].left + active.rects[i].width / 2) { index = i; break }
      }
      if (index !== active.dropIndex) {
        active.dropIndex = index
        shiftSiblings(active.tab, active.originIndex, index, active.rects)
      }
      const markerX = index < active.rects.length ? active.rects[index].left - 2 : last.right + 2
      const bar = list.querySelector<HTMLElement>('.tab-bar') ?? list
      bar.dataset.reorderDrop = ''
      bar.style.setProperty('--reorder-x', `${markerX}px`)
      bar.style.setProperty('--reorder-y', `${first.top}px`)
      bar.style.setProperty('--reorder-h', `${first.height}px`)

      const edge = 40
      if (x < first.left + edge) list.scrollLeft -= 12
      else if (x > last.right - edge) list.scrollLeft += 12
    }

    const onUp = (event: globalThis.PointerEvent) => {
      const active = gesture.current
      if (!active || event.pointerId !== active.pointerId) return
      if (active.active) {
        const current = visibleRef.current
        const from = current.indexOf(active.tab)
        const to = active.dropIndex
        if (to !== from && from >= 0) {
          const nextVisible = [...current]
          nextVisible.splice(from, 1)
          nextVisible.splice(to, 0, active.tab)
          commit(reorderFullOrder(active.originalOrder, nextVisible))
          announce(`${active.tab} movido a la posición ${to + 1} de ${current.length}.`)
        }
      }
      finishDrag()
    }

    const onCancel = () => { if (gesture.current) finishDrag() }
    document.addEventListener('pointermove', onMove)
    document.addEventListener('pointerup', onUp)
    document.addEventListener('pointercancel', onCancel)
    return () => {
      document.removeEventListener('pointermove', onMove)
      document.removeEventListener('pointerup', onUp)
      document.removeEventListener('pointercancel', onCancel)
    }
  }, [announce, commit, finishDrag, listRef, shiftSiblings])

  const onKeyDown = useCallback((event: KeyboardEvent<HTMLElement>, tab: string) => {
    const current = visibleRef.current
    const position = current.indexOf(tab)
    if (event.key === 'Escape' && grabbed) {
      event.preventDefault()
      event.stopPropagation()
      if (grabbedOrder.current) commit(grabbedOrder.current, false)
      setGrabbed(null)
      grabbedOrder.current = null
      announce('Movimiento cancelado.')
      return
    }
    if ((event.key === ' ' || event.key === 'Enter') && !grabbed) {
      event.preventDefault()
      grabbedOrder.current = orderRef.current
      setGrabbed(tab)
      announce(`${tab} levantado. Usá las flechas para mover, Espacio para soltar y Escape para cancelar.`)
      return
    }
    if (!grabbed || grabbed !== tab) return
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault()
      event.stopPropagation()
      setGrabbed(null)
      grabbedOrder.current = null
      announce(`${tab} colocado en la posición ${position + 1}.`)
      return
    }
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    event.stopPropagation()
    const delta = event.key === 'ArrowRight' ? 1 : -1
    const to = clamp(position + delta, 0, current.length - 1)
    if (to === position) return
    const nextVisible = [...current]
    nextVisible.splice(position, 1)
    nextVisible.splice(to, 0, tab)
    commit(reorderFullOrder(orderRef.current, nextVisible), false)
    announce(`${tab} movido a la posición ${to + 1} de ${current.length}.`)
  }, [announce, commit, grabbed])

  const getTabProps = useCallback((tab: string) => ({
    'data-tab-value': tab,
    'data-reorder-dragging': dragging === tab ? '' : undefined,
    'data-reorder-grabbed': grabbed === tab ? '' : undefined,
    'aria-keyshortcuts': 'Space',
    'aria-label': `${TAB_LABELS[tab] ?? tab}. Espacio para reordenar`,
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => onKeyDown(event, tab),
    onClickCapture: (event: ReactMouseEvent) => {
      if (suppressClick.current) {
        event.preventDefault()
        event.stopPropagation()
      }
    },
  }), [dragging, grabbed, onKeyDown])

  const getGripProps = useCallback((tab: string) => ({
    onPointerDown: (event: PointerEvent<HTMLElement>) => onPointerDown(event, tab),
  }), [onPointerDown])

  return { getTabProps, getGripProps, status }
}

/** Reordena la lista completa respetando el nuevo orden de los visibles. */
function reorderFullOrder(fullOrder: string[], nextVisible: string[]) {
  const nextVisibleSet = new Set(nextVisible)
  const positions = fullOrder.map((tab, index) => ({ tab, index })).filter(entry => nextVisibleSet.has(entry.tab))
  const result = [...fullOrder]
  positions.forEach((entry, i) => { result[entry.index] = nextVisible[i] })
  return result
}
