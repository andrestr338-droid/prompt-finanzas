import { useMemo } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { Check } from '../../lib/iconos'
import { listarMeses, nombreMes, rangoMesesSelector, type Mes } from '../../lib/fechas'
import { useAlmacen } from '../../store/almacen'
import { useCerrarHoja } from '../../routes/useCerrarHoja'
import { urlConMes, useMes } from '../../routes/useMes'
import Fila from './Fila'
import Hoja from './Hoja'

export default function HojaMes() {
  const { mes, mesActual } = useMes()
  const navigate = useNavigate()
  const { pathname, search } = useLocation()
  const rutaPadre = pathname.replace(/\/mes\/?$/, '') || '/'
  const cerrar = useCerrarHoja(rutaPadre)
  const movimientos = useAlmacen((s) => s.movimientos)

  const meses = useMemo(() => {
    const { desde, hasta } = rangoMesesSelector(
      mesActual,
      movimientos.map((m) => m.mes),
    )
    return listarMeses(desde, hasta)
      .filter((m) => m !== mesActual)
      .reverse()
  }, [mesActual, movimientos])

  function elegir(destino: Mes) {
    void navigate(urlConMes(rutaPadre, search, destino, mesActual), { replace: true })
  }

  return (
    <Hoja abierta onCerrar={cerrar} titulo="Mes">
      <div className="flex flex-col gap-2 pb-4">
        <Fila
          titulo="Hoy"
          subtitulo={nombreMes(mesActual)}
          valor={
            mes === mesActual ? (
              <Check size={20} strokeWidth={1.75} className="text-neon" />
            ) : undefined
          }
          onClick={() => elegir(mesActual)}
        />
        {meses.map((m) => (
          <Fila
            key={m}
            titulo={nombreMes(m, { conAño: true })}
            valor={
              m === mes ? <Check size={20} strokeWidth={1.75} className="text-neon" /> : undefined
            }
            onClick={() => elegir(m)}
          />
        ))}
      </div>
    </Hoja>
  )
}
