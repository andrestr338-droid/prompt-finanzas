import { useCallback, useMemo } from 'react'
import { Outlet, useNavigate, useSearchParams } from 'react-router'
import { BotonRedondo, CabeceraMes, ChipFecha, EstadoVacio, Pantalla } from '../../components/ui'
import { nombreMes, type Mes } from '../../lib/fechas'
import { CreditCard, Receipt } from '../../lib/iconos'
import {
  agruparPorFecha,
  datosGrafica,
  esItemTarjeta,
  gastadoPorCategoria,
  movimientosDelMes,
  totalesMes,
} from '../../lib/selectores'
import { categoriaPorId } from '../../lib/categorias'
import { useMes } from '../../routes/useMes'
import { useAlmacen } from '../../store/almacen'
import GraficaPresupuestos from '../presupuestos/GraficaPresupuestos'
import BloqueTotal from './BloqueTotal'
import FilaMovimiento from './FilaMovimiento'
import FiltrosCategoria from './FiltrosCategoria'
import type { Movimiento } from '../../lib/tipos'
import { conFiltros, parsearFiltros, type FiltroGastos } from './filtro'
import PanelTarjetas from './PanelTarjetas'

// Movimientos visibles del mes (sin items de tarjeta), filtrados y agrupados por fecha.
function gruposDelMes(
  movimientos: Movimiento[],
  mes: Mes,
  cat: string | null,
  filtro: FiltroGastos['filtro'],
) {
  return agruparPorFecha(
    movimientosDelMes(movimientos, mes).filter((m) => {
      if (esItemTarjeta(m)) return false
      if (cat !== null) return m.tipo === 'gasto' && m.categoriaId === cat
      if (filtro === 'gastos') return m.tipo === 'gasto'
      if (filtro === 'ingresos') return m.tipo === 'ingreso'
      return true
    }),
  )
}

export default function Gastos() {
  const { mes, conMes } = useMes()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const movimientos = useAlmacen((s) => s.movimientos)
  const tarjetas = useAlmacen((s) => s.tarjetas)
  const categorias = useAlmacen((s) => s.categorias)

  const crudo = parsearFiltros(params)
  // Una categoría desconocida en la URL se trata como ausente.
  const cat = crudo.cat !== null && categoriaPorId(categorias, crudo.cat) ? crudo.cat : null
  const filtro = crudo.cat !== null && cat === null ? 'todo' : crudo.filtro

  const elegir = useCallback(
    (f: FiltroGastos) => {
      setParams(
        (previos) => {
          const nuevos = new URLSearchParams(previos)
          nuevos.delete('filtro')
          nuevos.delete('cat')
          if (f.cat !== null) nuevos.set('cat', f.cat)
          else if (f.filtro !== 'todo') nuevos.set('filtro', f.filtro)
          return nuevos
        },
        { replace: true },
      )
    },
    [setParams],
  )

  const gastado = useMemo(
    () => gastadoPorCategoria(movimientos, mes, categorias),
    [movimientos, mes, categorias],
  )
  const columnas = useMemo(
    () => datosGrafica(categorias, gastado, { incluirSinPresupuesto: true }),
    [categorias, gastado],
  )
  const totales = totalesMes(movimientos, mes)

  const grupos = useMemo(
    () => gruposDelMes(movimientos, mes, cat, filtro),
    [movimientos, mes, cat, filtro],
  )

  const nombreDelMes = nombreMes(mes, { conAño: false }).toLowerCase()
  const esTarjetas = filtro === 'tarjetas'
  const esIngresos = filtro === 'ingresos'
  const nuevo = (tipo: 'gasto' | 'ingreso') =>
    conFiltros(conMes(`/gastos/nuevo?tipo=${tipo}`), { filtro, cat })

  return (
    <>
      <Pantalla
        cabecera={
          <CabeceraMes
            acciones={
              <BotonRedondo
                icono={CreditCard}
                etiqueta="Tarjetas"
                to={conFiltros(conMes('/gastos'), { filtro: 'tarjetas', cat: null })}
              />
            }
          />
        }
      >
        {esTarjetas ? null : (
          <BloqueTotal
            etiqueta={`${esIngresos ? 'Ingresos' : 'Gastado'} en ${nombreDelMes}`}
            valor={esIngresos ? totales.ingresos : totales.gastos}
          />
        )}

        {esTarjetas || esIngresos ? null : (
          <GraficaPresupuestos
            compacta
            columnas={columnas}
            onTocar={(id) => elegir({ filtro: 'gastos', cat: id })}
            className="mt-4"
          />
        )}

        {esTarjetas ? (
          <PanelTarjetas mes={mes} />
        ) : (
          <>
            <FiltrosCategoria
              categorias={categorias}
              gastado={gastado}
              filtro={filtro}
              cat={cat}
              onElegir={elegir}
            />
            {grupos.length === 0 ? (
              <EstadoVacio
                icono={Receipt}
                titulo={`Sin movimientos en ${nombreDelMes}`}
                texto="Cuando registres gastos o ingresos, aparecen aquí."
                accion={
                  esIngresos
                    ? {
                        etiqueta: 'Agregar ingreso',
                        onClick: () => void navigate(nuevo('ingreso')),
                      }
                    : { etiqueta: 'Agregar gasto', onClick: () => void navigate(nuevo('gasto')) }
                }
              />
            ) : (
              grupos.map((g) => (
                <section key={g.fecha} className="mb-4">
                  <div className="mb-1">
                    <ChipFecha fecha={g.fecha} />
                  </div>
                  <div className="flex flex-col divide-y divide-line">
                    {g.movimientos.map((m) => (
                      <FilaMovimiento
                        key={m.id}
                        movimiento={m}
                        tarjetas={tarjetas}
                        to={conFiltros(conMes(`/gastos/movimientos/${m.id}`), { filtro, cat })}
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
