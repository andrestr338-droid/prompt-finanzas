import { useCallback } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { conFiltro, parsearFiltro } from '../features/gastos/filtro'
import { useMes } from './useMes'

// Cerrar una hoja: si hay historial dentro de la app, atrás; si se entró directo por URL,
// reemplaza por la pestaña padre conservando el mes y el filtro.
export function useCerrarHoja(rutaPadre: string): () => void {
  const navigate = useNavigate()
  const { conMes } = useMes()
  const [params] = useSearchParams()
  const filtro = parsearFiltro(params.get('filtro'))
  return useCallback(() => {
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0
    if (idx > 0) void navigate(-1)
    else void navigate(conFiltro(conMes(rutaPadre), filtro), { replace: true })
  }, [navigate, conMes, rutaPadre, filtro])
}
