import { Navigate } from 'react-router'
import { useMes } from './useMes'

// /ajustes/categorias → /categorias, conservando ?mes.
export default function RedirigirCategorias() {
  const { conMes } = useMes()
  return <Navigate to={conMes('/categorias')} replace />
}
