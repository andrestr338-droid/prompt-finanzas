import { useEffect, useState } from 'react'
import { useAlmacen } from '../store/almacen'
import { aplicarTema, temaEfectivo, type TemaEfectivo } from './tema'

const CONSULTA = '(prefers-color-scheme: light)'

function sistemaClaro(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia(CONSULTA).matches
}

export function useTema(): TemaEfectivo {
  const tema = useAlmacen((s) => s.config.tema)
  const [prefiereClaro, setPrefiereClaro] = useState(sistemaClaro)

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    const mq = window.matchMedia(CONSULTA)
    const alCambiar = (e: MediaQueryListEvent) => setPrefiereClaro(e.matches)
    mq.addEventListener('change', alCambiar)
    return () => mq.removeEventListener('change', alCambiar)
  }, [])

  const efectivo = temaEfectivo(tema, prefiereClaro)

  useEffect(() => {
    if (typeof document === 'undefined') return
    aplicarTema(efectivo, document)
  }, [efectivo])

  return efectivo
}
