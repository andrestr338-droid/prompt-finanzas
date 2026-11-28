import { Outlet } from 'react-router'
import { Pantalla, SelectorMes } from '../../components/ui'
import RedireccionAtajo from '../../routes/RedireccionAtajo'
import { useMes } from '../../routes/useMes'

// Provisional: la Tarea 16 la reemplaza (y conserva RedireccionAtajo).
export default function Inicio() {
  const { mes, mesActual, irA } = useMes()
  return (
    <>
      <RedireccionAtajo />
      <Pantalla cabecera={<SelectorMes mes={mes} mesActual={mesActual} onCambiar={irA} />}>
        <p className="text-sm text-text-2">Inicio · próximamente.</p>
      </Pantalla>
      <Outlet />
    </>
  )
}
