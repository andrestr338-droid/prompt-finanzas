import { Navigate, useSearchParams } from 'react-router'

// Atajo de la PWA (/?add=gasto|ingreso): abre la hoja de nuevo movimiento.
export default function RedireccionAtajo() {
  const [params] = useSearchParams()
  const add = params.get('add')
  if (add === 'gasto' || add === 'ingreso') return <Navigate to={`/nuevo?tipo=${add}`} replace />
  return null
}
