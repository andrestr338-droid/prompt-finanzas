import { useEffect, useState } from 'react'
import { useAlmacen } from '../store/almacen'
import { aplicarTema, temaEfectivo, type TemaEfectivo } from './tema'

const CONSULTA = '(prefers-color-scheme: light)'

function sistemaClaro(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia(CONSULTA).matches
}

// Solo lectura: el tema efectivo (config + preferencia del sistema), sin tocar el documento.
export function useTemaEfectivo(): TemaEfectivo {
  const tema = useAlmacen((s) => s.config.tema)
  const [prefiereClaro, setPrefiereClaro] = useState(sistemaClaro)

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    const mq = window.matchMedia(CONSULTA)
    const alCambiar = (e: MediaQueryListEvent) => setPrefiereClaro(e.matches)
    mq.addEventListener('change', alCambiar)
    return () => mq.removeEventListener('change', alCambiar)
  }, [])

  return temaEfectivo(tema, prefiereClaro)
}

// Lee y además aplica el tema al documento. Se usa una sola vez (AplicarTema).
export function useTema(): TemaEfectivo {
  const efectivo = useTemaEfectivo()

  useEffect(() => {
    if (typeof document === 'undefined') return
    aplicarTema(efectivo, document)
  }, [efectivo])

  return efectivo
}
