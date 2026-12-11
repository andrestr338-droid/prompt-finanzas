import { Outlet } from 'react-router'
import { ChartColumn, CreditCard, Settings, Tags, Target } from '../../lib/iconos'
import { Fila, Pantalla } from '../../components/ui'
import FilaModo from '../ajustes/FilaModo'
import { useMes } from '../../routes/useMes'

export default function Mas() {
  const { conMes } = useMes()
  return (
    <>
      <Pantalla titulo="Más">
        <div className="flex flex-col gap-2">
          <FilaModo />
          <Fila
            icono={CreditCard}
            titulo="Deudas"
            subtitulo="Créditos, tarjetas y plan de pago"
            to={conMes('/deudas')}
            chevron
          />
          <Fila
            icono={Target}
            titulo="Metas"
            subtitulo="Ahorro con objetivo"
            to={conMes('/metas')}
            chevron
          />
          <Fila
            icono={Tags}
            titulo="Categorías"
            subtitulo="Nombres, iconos, presupuestos y avisos"
            to={conMes('/categorias')}
            chevron
          />
          <Fila
            icono={ChartColumn}
            titulo="Reportes"
            subtitulo="Estado financiero y gráficas"
            to={conMes('/reportes')}
            chevron
          />
          <Fila
            icono={Settings}
            titulo="Ajustes"
            subtitulo="Perfil, tarjetas, categorías y datos"
            to={conMes('/ajustes')}
            chevron
          />
        </div>
      </Pantalla>
      <Outlet />
    </>
  )
}
