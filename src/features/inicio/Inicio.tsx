import { Link, Outlet, useNavigate } from 'react-router'
import { ChartNoAxesColumn, Receipt, Settings, TriangleAlert } from '../../lib/iconos'
import { BarraProgreso, EstadoVacio, Fila, Pantalla, SelectorMes, Tarjeta } from '../../components/ui'
import { formatCOPCorto } from '../../lib/dinero'
import { nombreMes } from '../../lib/fechas'
import {
  esItemTarjeta,
  fijosAtrasados,
  fijosDelMes,
  montoActualMeta,
  movimientosDelMes,
  saldoDeuda,
} from '../../lib/selectores'
import RedireccionAtajo from '../../routes/RedireccionAtajo'
import { useMes } from '../../routes/useMes'
import { useAlmacen } from '../../store/almacen'
import FilaMovimiento from '../gastos/FilaMovimiento'
import PanelPresupuestos from '../gastos/PanelPresupuestos'
import BannerInstalar from './BannerInstalar'
import TarjetaSaldo from './TarjetaSaldo'

const micro = 'text-xs font-medium uppercase tracking-wide text-text-3'
const verTodo = 'flex min-h-[44px] items-center text-sm font-medium text-neon'

function Acceso({ titulo, valor, to }: { titulo: string; valor: string; to: string }) {
  return (
    <Link to={to} className="block min-h-[44px] active:scale-[0.97]">
      <Tarjeta className="h-full !p-3">
        <p className="text-sm text-text-2">{titulo}</p>
        <p className="tabular mt-1 truncate text-base font-medium text-text">{valor}</p>
      </Tarjeta>
    </Link>
  )
}

export default function Inicio() {
  const { mes, mesActual, irA, conMes } = useMes()
  const navigate = useNavigate()
  const movimientos = useAlmacen((s) => s.movimientos)
  const fijos = useAlmacen((s) => s.fijos)
  const deudas = useAlmacen((s) => s.deudas)
  const metas = useAlmacen((s) => s.metas)
  const tarjetas = useAlmacen((s) => s.tarjetas)
  const presupuestos = useAlmacen((s) => s.presupuestos)

  const atrasados = fijosAtrasados(fijos, mesActual)
  const masAntiguo = atrasados[0]
  const { pendientes, pagados } = fijosDelMes(fijos, mes)
  const totalFijos = pendientes.length + pagados.length
  const totalDeuda = deudas.reduce((acc, d) => acc + saldoDeuda(d, movimientos), 0)
  const objetivoMetas = metas.reduce((acc, m) => acc + m.montoObjetivo, 0)
  const actualMetas = metas.reduce((acc, m) => acc + montoActualMeta(m, movimientos), 0)
  const pctMetas = objetivoMetas > 0 ? Math.round((actualMetas / objetivoMetas) * 100) : 0
  const ultimos = movimientosDelMes(movimientos, mes)
    .filter((m) => !esItemTarjeta(m))
    .sort((a, b) => (a.creadoEn < b.creadoEn ? 1 : a.creadoEn > b.creadoEn ? -1 : 0))
    .slice(0, 5)

  return (
    <>
      <RedireccionAtajo />
      <Pantalla
        cabecera={<SelectorMes mes={mes} mesActual={mesActual} onCambiar={irA} />}
        accion={
          <Link
            to={conMes('/ajustes')}
            aria-label="Ajustes"
            className="flex h-11 w-11 items-center justify-center rounded-pill text-text"
          >
            <Settings size={24} strokeWidth={1.75} />
          </Link>
        }
      >
        <TarjetaSaldo mes={mes} />

        {presupuestos.length > 0 ? (
          <section className="mb-2">
            <div className="flex items-center justify-between">
              <h2 className={micro}>Presupuestos</h2>
              <Link to={conMes('/gastos')} className={verTodo}>
                Ver todo
              </Link>
            </div>
            <PanelPresupuestos mes={mes} base="/" />
          </section>
        ) : (
          <div className="mb-4">
            <Fila titulo="Fijar un presupuesto" to={conMes('/presupuestos/varios')} chevron />
          </div>
        )}

        <div className="mb-4 flex flex-col gap-2">
          {masAntiguo ? (
            <Fila
              icono={TriangleAlert}
              titulo={`${atrasados.length} ${atrasados.length === 1 ? 'fijo' : 'fijos'} de ${nombreMes(
                masAntiguo.mes,
                { conAño: false },
              ).toLowerCase()} sin pagar`}
              to={`/fijos?mes=${masAntiguo.mes}`}
              chevron
            />
          ) : null}
          {totalFijos > 0 ? (
            <Tarjeta className="!p-0">
              <Fila
                titulo="Fijos del mes"
                subtitulo={`${pagados.length} de ${totalFijos} pagados`}
                to={conMes('/fijos')}
                chevron
                className="!bg-transparent"
              />
              <div className="px-4 pb-4">
                <BarraProgreso pct={(pagados.length / totalFijos) * 100} />
              </div>
            </Tarjeta>
          ) : null}
        </div>

        <div className="mb-4 grid grid-cols-3 gap-2">
          <Acceso titulo="Deudas" valor={formatCOPCorto(totalDeuda)} to={conMes('/deudas')} />
          <Acceso titulo="Metas" valor={`${pctMetas} %`} to={conMes('/metas')} />
          <Link to={conMes('/reportes')} className="block min-h-[44px] active:scale-[0.97]">
            <Tarjeta className="h-full !p-3">
              <p className="text-sm text-text-2">Reportes</p>
              <ChartNoAxesColumn size={20} strokeWidth={1.75} className="mt-1 text-text" />
            </Tarjeta>
          </Link>
        </div>

        {movimientos.length === 0 ? (
          <EstadoVacio
            icono={Receipt}
            titulo="Sin movimientos"
            texto="Empieza registrando tu primer gasto"
            accion={{
              etiqueta: 'Agregar gasto',
              onClick: () => void navigate(conMes('/nuevo?tipo=gasto')),
            }}
          />
        ) : ultimos.length > 0 ? (
          <section>
            <div className="flex items-center justify-between">
              <h2 className={micro}>Últimos movimientos</h2>
              <Link to={conMes('/gastos')} className={verTodo}>
                Ver todo
              </Link>
            </div>
            <div className="mt-1 flex flex-col gap-2">
              {ultimos.map((m) => (
                <FilaMovimiento
                  key={m.id}
                  movimiento={m}
                  tarjetas={tarjetas}
                  to={conMes(`/movimientos/${m.id}`)}
                />
              ))}
            </div>
          </section>
        ) : null}
      </Pantalla>
      <BannerInstalar />
      <Outlet />
    </>
  )
}
