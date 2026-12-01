import { useEffect } from 'react'
import { Outlet } from 'react-router'
import { AvisoFlotante, FondoAurora, Toast } from '../components/ui'
import BarraInferior from '../components/BarraInferior'
import Onboarding from '../features/onboarding/Onboarding'
import { useAlmacen } from '../store/almacen'
import { useToasts } from '../store/toasts'
import { consumirAvisos } from './arranque'
import Cargando from './Cargando'

export default function Layout() {
  const cargado = useAlmacen((s) => s.cargado)
  const onboardingCompleto = useAlmacen((s) => s.config.onboardingCompleto)

  useEffect(() => {
    const avisos = consumirAvisos()
    if (avisos.length > 0) useToasts.getState().mostrar(avisos.join(' · '), 'alerta')
  }, [])

  if (!cargado) return <Cargando />

  if (!onboardingCompleto) {
    return (
      <>
        <Onboarding />
        <Toast />
      </>
    )
  }

  return (
    <>
      <FondoAurora />
      <Outlet />
      <BarraInferior />
      <Toast />
      <AvisoFlotante />
    </>
  )
}
