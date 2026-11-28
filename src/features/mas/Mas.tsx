import { Outlet } from 'react-router'
import { ChartColumn, CreditCard, Settings, Target } from 'lucide-react'
import { Fila, Pantalla } from '../../components/ui'
import { useMes } from '../../routes/useMes'

export default function Mas() {
  const { conMes } = useMes()
  return (
    <>
      <Pantalla titulo="Más">
        <div className="flex flex-col gap-2">
          <Fila icono={CreditCard} titulo="Deudas" to={conMes('/deudas')} chevron />
          <Fila icono={Target} titulo="Metas" to={conMes('/metas')} chevron />
          <Fila icono={ChartColumn} titulo="Reportes" to={conMes('/reportes')} chevron />
          <Fila icono={Settings} titulo="Ajustes" to={conMes('/ajustes')} chevron />
        </div>
      </Pantalla>
      <Outlet />
    </>
  )
}
