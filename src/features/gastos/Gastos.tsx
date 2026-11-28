import { useCallback, useMemo } from 'react'
import { Outlet, useNavigate, useSearchParams } from 'react-router'
import { Receipt } from '../../lib/iconos'
import { Chip, EstadoVacio, Pantalla, SelectorMes } from '../../components/ui'
import { etiquetaDia, hoy, nombreMes } from '../../lib/fechas'
import { agruparPorFecha, esItemTarjeta, movimientosDelMes } from '../../lib/selectores'
import { useMes } from '../../routes/useMes'
import { useAlmacen } from '../../store/almacen'
import FilaMovimiento from './FilaMovimiento'
import { conFiltro, parsearFiltro, type Filtro } from './filtro'
import PanelPresupuestos from './PanelPresupuestos'
import PanelTarjetas from './PanelTarjetas'

const FILTROS: { valor: Filtro; etiqueta: string }[] = [
  { valor: 'todo', etiqueta: 'Todo' },
  { valor: 'gastos', etiqueta: 'Gastos' },
  { valor: 'ingresos', etiqueta: 'Ingresos' },
  { valor: 'tarjetas', etiqueta: 'Tarjetas' },
]

export default function Gastos() {
  const { mes, mesActual, irA, conMes } = useMes()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const filtro = parsearFiltro(params.get('filtro'))
  const movimientos = useAlmacen((s) => s.movimientos)
  const tarjetas = useAlmacen((s) => s.tarjetas)

  const elegir = useCallback(
    (f: Filtro) => {
      setParams(
        (previos) => {
          const nuevos = new URLSearchParams(previos)
          if (f === 'todo') nuevos.delete('filtro')
          else nuevos.set('filtro', f)
          return nuevos
        },
        { replace: true },
      )
    },
    [setParams],
  )

  const grupos = useMemo(() => {
    const visibles = movimientosDelMes(movimientos, mes).filter(
      (m) =>
        !esItemTarjeta(m) &&
        (filtro === 'todo' || (filtro === 'gastos' ? m.tipo === 'gasto' : m.tipo === 'ingreso')),
    )
    return agruparPorFecha(visibles)
  }, [movimientos, mes, filtro])

  const nombreDelMes = nombreMes(mes, { conAño: false }).toLowerCase()
  const hoyFecha = hoy()

  return (
    <>
      <Pantalla cabecera={<SelectorMes mes={mes} mesActual={mesActual} onCambiar={irA} />}>
        <div className="-mx-5 mb-4 flex gap-2 overflow-x-auto px-5">
          {FILTROS.map((f) => (
            <Chip key={f.valor} seleccionado={filtro === f.valor} onClick={() => elegir(f.valor)}>
              {f.etiqueta}
            </Chip>
          ))}
        </div>

        {filtro === 'tarjetas' ? (
          <PanelTarjetas mes={mes} />
        ) : (
          <>
            <PanelPresupuestos mes={mes} plegable />
            {grupos.length === 0 ? (
              <EstadoVacio
                icono={Receipt}
                titulo={`Sin movimientos en ${nombreDelMes}`}
                texto="Cuando registres gastos o ingresos, aparecen aquí."
                accion={
                  filtro === 'ingresos'
                    ? {
                        etiqueta: 'Agregar ingreso',
                        onClick: () =>
                          void navigate(conFiltro(conMes('/gastos/nuevo?tipo=ingreso'), filtro)),
                      }
                    : {
                        etiqueta: 'Agregar gasto',
                        onClick: () =>
                          void navigate(conFiltro(conMes('/gastos/nuevo?tipo=gasto'), filtro)),
                      }
                }
              />
            ) : (
              grupos.map((g) => (
                <section key={g.fecha} className="mb-4">
                  <h2 className="mb-2 text-sm font-medium text-text-2">
                    {etiquetaDia(g.fecha, hoyFecha)}
                  </h2>
                  <div className="flex flex-col gap-2">
                    {g.movimientos.map((m) => (
                      <FilaMovimiento
                        key={m.id}
                        movimiento={m}
                        tarjetas={tarjetas}
                        to={conFiltro(conMes(`/gastos/movimientos/${m.id}`), filtro)}
                      />
                    ))}
                  </div>
                </section>
              ))
            )}
          </>
        )}
      </Pantalla>
      <Outlet />
    </>
  )
}
