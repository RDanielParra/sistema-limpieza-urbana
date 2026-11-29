import { useCallback, useLayoutEffect, useRef, useState } from 'react'

export interface SlidingIndicatorMetrics {
  left: number
  top: number
  width: number
  height: number
  visible: boolean
  animated: boolean
}

const INITIAL_METRICS: SlidingIndicatorMetrics = {
  left: 0,
  top: 0,
  width: 0,
  height: 0,
  visible: false,
  animated: false,
}

/**
 * Mide la posición y tamaño del elemento activo dentro de un contenedor `relative`
 * para animar suavemente una píldora de fondo (indicador deslizante) sin librerías externas.
 */
export function useSlidingIndicator<K extends string>(
  activeKey: K | null,
  measureDepsKey = '',
) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const itemsRef = useRef<Map<K, HTMLElement>>(new Map())
  const hasMeasuredOnceRef = useRef(false)
  const [metrics, setMetrics] = useState<SlidingIndicatorMetrics>(INITIAL_METRICS)

  const registerItem = useCallback(
    (key: K) => (node: HTMLElement | null) => {
      if (node) {
        itemsRef.current.set(key, node)
      } else {
        itemsRef.current.delete(key)
      }
    },
    [],
  )

  const measure = useCallback(
    (allowAnimation: boolean) => {
      const container = containerRef.current
      const activeEl = activeKey !== null ? itemsRef.current.get(activeKey) : null

      if (!container || !activeEl) {
        setMetrics((prev) => (prev.visible ? { ...prev, visible: false } : prev))
        return
      }

      const nextLeft = activeEl.offsetLeft
      const nextTop = activeEl.offsetTop
      const nextWidth = activeEl.offsetWidth
      const nextHeight = activeEl.offsetHeight

      if (nextWidth === 0 || nextHeight === 0) return

      const shouldAnimate = allowAnimation && hasMeasuredOnceRef.current
      hasMeasuredOnceRef.current = true

      setMetrics((prev) => {
        if (
          prev.visible &&
          prev.left === nextLeft &&
          prev.top === nextTop &&
          prev.width === nextWidth &&
          prev.height === nextHeight &&
          prev.animated === shouldAnimate
        ) {
          return prev
        }

        return {
          left: nextLeft,
          top: nextTop,
          width: nextWidth,
          height: nextHeight,
          visible: true,
          animated: shouldAnimate,
        }
      })
    },
    [activeKey],
  )

  useLayoutEffect(() => {
    measure(true)
  }, [measure, measureDepsKey])

  useLayoutEffect(() => {
    const container = containerRef.current
    if (!container) return

    const handleResize = () => measure(false)

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(handleResize)
      observer.observe(container)
      for (const el of itemsRef.current.values()) {
        observer.observe(el)
      }
      return () => observer.disconnect()
    }

    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [measure, measureDepsKey])

  return {
    containerRef,
    registerItem,
    metrics,
  }
}
