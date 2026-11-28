import { Outlet } from 'react-router'
import { Pantalla } from '../../components/ui'

// Provisional: se reemplaza en las Tareas 14–21.
export default function Gastos() {
  return (
    <>
      <Pantalla titulo="Gastos">
        <p className="text-sm text-text-2">Próximamente.</p>
      </Pantalla>
      <Outlet />
    </>
  )
}
