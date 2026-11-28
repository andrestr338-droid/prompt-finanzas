import { useEffect } from 'react'
import { Outlet } from 'react-router'
import { FondoAurora, Toast } from '../components/ui'
import BarraInferior from '../components/BarraInferior'
import { useAlmacen } from '../store/almacen'
import { useToasts } from '../store/toasts'
import { arranque } from './arranque'
import Cargando from './Cargando'

export default function Layout() {
  const cargado = useAlmacen((s) => s.cargado)

  useEffect(() => {
    if (arranque.avisos.length > 0)
      useToasts.getState().mostrar(arranque.avisos.join(' · '), 'alerta')
  }, [])

  if (!cargado) return <Cargando />

  return (
    <>
      <FondoAurora />
      <Outlet />
      <BarraInferior />
      <Toast />
    </>
  )
}
