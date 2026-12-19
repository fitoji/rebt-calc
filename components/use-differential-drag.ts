'use client'

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { bindDrag, bindDragPreview, dragThreshold } from '@ui-sdk/core'

import { assignCircuit, canAssignCircuit, type DifferentialDevice } from '../lib/differentials.ts'

/**
 * Drag pointer-only de los chips de circuito sin asignar hasta la fila de un
 * diferencial. El Select de cada fila sigue siendo la ruta de teclado, así que
 * el gesto no es la única forma de asignar.
 *
 * Vive aparte de `components/interior-panel.tsx` para que el cuerpo del panel no
 * cargue con los refs, el listener y la limpieza del gesto. El dato no cambia:
 * `onAssign` recibe la lista que ya devuelve `assignCircuit`.
 */
export function useDifferentialDrag(
  devices: DifferentialDevice[],
  onAssign: (devices: DifferentialDevice[]) => void,
): {
  dragOverDevice: string | null
  startCircuitDrag: (event: ReactPointerEvent<HTMLSpanElement>, circuitId: string) => void
} {
  const [dragOverDevice, setDragOverDevice] = useState<string | null>(null)
  const dragCleanup = useRef<(() => void) | null>(null)
  const dragPreview = useRef<ReturnType<typeof bindDragPreview> | null>(null)
  const dragTarget = useRef<HTMLElement | null>(null)
  const devicesRef = useRef(devices)

  useEffect(() => {
    devicesRef.current = devices
  }, [devices])

  useEffect(() => () => {
    dragCleanup.current?.()
    dragPreview.current?.remove()
    dragTarget.current?.removeAttribute('data-over')
  }, [])

  const startCircuitDrag = (event: ReactPointerEvent<HTMLSpanElement>, circuitId: string) => {
    if (event.button !== 0) return
    const el = event.currentTarget
    const startX = event.clientX
    const startY = event.clientY
    let preview: ReturnType<typeof bindDragPreview> | null = null
    let target: HTMLElement | null = null
    dragPreview.current = null
    dragTarget.current = null
    dragCleanup.current?.()
    dragCleanup.current = bindDrag(el, event.nativeEvent, {
      threshold: dragThreshold,
      cancelOnEscape: true,
      onStart: () => {
        preview = bindDragPreview(el, { x: startX, y: startY })
        dragPreview.current = preview
        return true
      },
      onMove: ({ x, y }) => {
        preview?.move(x, y)
        const found = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-differential-target]') ?? null
        const device = found?.dataset.differentialTarget
          ? devicesRef.current.find(entry => entry.id === found.dataset.differentialTarget)
          : null
        const valid = device != null && canAssignCircuit(device, circuitId)
        const next = valid ? found : null
        if (target !== next) {
          target?.removeAttribute('data-over')
          target = next
          dragTarget.current = next
          target?.setAttribute('data-over', '')
          setDragOverDevice(valid ? device?.id ?? null : null)
        }
        preview?.el.toggleAttribute('data-over', valid)
      },
      onEnd: (_up, canceled) => {
        if (!canceled && target?.dataset.differentialTarget) {
          onAssign(assignCircuit(devicesRef.current, target.dataset.differentialTarget, circuitId))
        }
        target?.removeAttribute('data-over')
        preview?.remove()
        dragPreview.current = null
        dragTarget.current = null
        setDragOverDevice(null)
        dragCleanup.current = null
      },
    })
  }

  return { dragOverDevice, startCircuitDrag }
}
