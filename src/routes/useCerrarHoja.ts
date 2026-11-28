import { useCallback } from 'react'
import { useNavigate } from 'react-router'
import { useMes } from './useMes'

// Cerrar una hoja: si hay historial dentro de la app, atrás; si se entró directo por URL,
// reemplaza por la pestaña padre conservando el mes.
export function useCerrarHoja(rutaPadre: string): () => void {
  const navigate = useNavigate()
  const { conMes } = useMes()
  return useCallback(() => {
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0
    if (idx > 0) void navigate(-1)
    else void navigate(conMes(rutaPadre), { replace: true })
  }, [navigate, conMes, rutaPadre])
}
