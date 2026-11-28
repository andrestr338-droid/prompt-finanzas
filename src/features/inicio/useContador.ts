import { useEffect, useRef, type RefObject } from 'react'
import { formatCOP } from '../../lib/dinero'

const easeOutCubico = (t: number): number => 1 - Math.pow(1 - t, 3)

function prefiereMenosMovimiento(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

// Anima el número escribiendo textContent por ref (sin setState por cuadro).
export function useContador(objetivo: number, duracionMs = 600): RefObject<HTMLSpanElement> {
  const ref = useRef<HTMLSpanElement>(null)
  const mostrado = useRef(objetivo)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const desde = mostrado.current
    if (desde === objetivo || prefiereMenosMovimiento() || duracionMs <= 0) {
      mostrado.current = objetivo
      el.textContent = formatCOP(objetivo)
      return
    }
    let cuadro = 0
    let inicio: number | null = null
    const paso = (ahora: number) => {
      inicio ??= ahora
      const t = Math.min(1, (ahora - inicio) / duracionMs)
      mostrado.current = desde + (objetivo - desde) * easeOutCubico(t)
      el.textContent = formatCOP(mostrado.current)
      if (t < 1) cuadro = requestAnimationFrame(paso)
      else mostrado.current = objetivo
    }
    cuadro = requestAnimationFrame(paso)
    return () => cancelAnimationFrame(cuadro)
  }, [objetivo, duracionMs])

  return ref as RefObject<HTMLSpanElement>
}
