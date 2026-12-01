import { useCallback } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { conFiltros, parsearFiltros } from '../features/gastos/filtro'
import { useMes } from './useMes'

// Cerrar una hoja: si hay historial dentro de la app, atrás; si se entró directo por URL,
// reemplaza por la pestaña padre conservando el mes, el filtro y la categoría.
export function useCerrarHoja(rutaPadre: string): () => void {
  const navigate = useNavigate()
  const { conMes } = useMes()
  const [params] = useSearchParams()
  const { filtro, cat } = parsearFiltros(params)
  return useCallback(() => {
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0
    if (idx > 0) void navigate(-1)
    else void navigate(conFiltros(conMes(rutaPadre), { filtro, cat }), { replace: true })
  }, [navigate, conMes, rutaPadre, filtro, cat])
}
