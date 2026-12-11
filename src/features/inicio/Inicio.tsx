import { Link, Outlet, useNavigate } from 'react-router'
import { ChartNoAxesColumn, Receipt, Settings, Tags, TriangleAlert } from '../../lib/iconos'
import {
  BarraProgreso,
  BotonRedondo,
  CabeceraMes,
  EstadoVacio,
  Fila,
  Pantalla,
  Tarjeta,
} from '../../components/ui'
import BotonPegar from '../../components/BotonPegar'
import PildoraLista from '../listas/PildoraLista'
import { formatCOP } from '../../lib/dinero'
import { nombreMes } from '../../lib/fechas'
import { columnasPorModo, muestraPresupuestos } from '../../lib/modo'
import {
  fijosAtrasados,
  fijosDelMes,
  gastadoPorCategoria,
  movimientosDelMes,
  resumenSobrePresupuesto,
  tarjetasConCompras,
  tarjetasSinPagar,
  totalesMes,
} from '../../lib/selectores'
import RedireccionAtajo from '../../routes/RedireccionAtajo'
import { useMes } from '../../routes/useMes'
import { useAlmacen } from '../../store/almacen'
import AvisoTarjetas from '../gastos/AvisoDeTarjetas'
import { avisoTarjetas } from '../gastos/avisoTarjetas'
import FilaMovimiento from '../gastos/FilaMovimiento'
import { conFiltros } from '../gastos/filtro'
import GraficaPresupuestos from '../presupuestos/GraficaPresupuestos'
import BannerInstalar from './BannerInstalar'
import BloqueSaldo from './BloqueSaldo'

const micro = 'text-xs font-medium uppercase tracking-wide text-text-3'
const verTodo = 'flex min-h-[44px] items-center text-sm font-medium text-neon'

export default function Inicio() {
  const { mes, mesActual, conMes } = useMes()
  const navigate = useNavigate()
  const movimientos = useAlmacen((s) => s.movimientos)
  const fijos = useAlmacen((s) => s.fijos)
  const tarjetas = useAlmacen((s) => s.tarjetas)
  const categorias = useAlmacen((s) => s.categorias)
  const corteTarjeta = useAlmacen((s) => s.corteTarjeta)
  const modo = useAlmacen((s) => s.config.modo)
  const avanzada = muestraPresupuestos(modo)

  const atrasados = fijosAtrasados(fijos, mesActual)
  const masAntiguo = atrasados[0]
  const { pendientes, pagados } = fijosDelMes(fijos, mes)
  const totalFijos = pendientes.length + pagados.length
  const { gastos, ingresos, saldo } = totalesMes(movimientos, mes, corteTarjeta)
  const gastado = gastadoPorCategoria(movimientos, mes, categorias)
  const columnas = columnasPorModo(modo, categorias, gastado, false)
  const { total: totalSobre, excedidas } = resumenSobrePresupuesto(categorias, gastado)
  const unica = excedidas.length === 1 ? excedidas[0] : undefined
  const textoSobre = unica
    ? `${unica.nombre}: ${formatCOP((gastado[unica.id] ?? 0) - (unica.presupuesto ?? 0))} sobre el presupuesto`
    : `${formatCOP(totalSobre)} sobre presupuesto en ${excedidas.length} categorías`

  const avisoGlobal = avisoTarjetas(
    tarjetasSinPagar(movimientos, tarjetas, mes),
    tarjetasConCompras(movimientos, tarjetas, mes),
  )

  const verCategoria = (id: string) => {
    const [ruta, consulta = ''] = conMes('/gastos').split('?')
    const params = new URLSearchParams(consulta)
    params.set('cat', id)
    void navigate(`${ruta}?${params.toString()}`)
  }

  const ultimos = movimientosDelMes(movimientos, mes)
    .sort((a, b) => (a.creadoEn < b.creadoEn ? 1 : a.creadoEn > b.creadoEn ? -1 : 0))
    .slice(0, 5)

  return (
    <>
      <RedireccionAtajo />
      <Pantalla
        cabecera={
          <CabeceraMes
            izquierda={<PildoraLista />}
            acciones={
              <>
                <BotonPegar />
                <BotonRedondo
                  icono={ChartNoAxesColumn}
                  etiqueta="Reportes"
                  to={conMes('/reportes')}
                />
                <BotonRedondo icono={Settings} etiqueta="Ajustes" to={conMes('/ajustes')} />
              </>
            }
          />
        }
      >
        <BloqueSaldo saldo={saldo} gastos={gastos} ingresos={ingresos} />

        {columnas.length > 0 ? (
          <GraficaPresupuestos columnas={columnas} onTocar={verCategoria} className="mt-6" />
        ) : avanzada ? (
          <EstadoVacio
            icono={Tags}
            titulo="Ponle un tope a una categoría"
            texto="Así ves cuánto llevas gastado en cada una."
            accion={{
              etiqueta: 'Ver categorías',
              onClick: () => void navigate(conMes('/categorias')),
            }}
          />
        ) : null}

        {avanzada && excedidas.length > 0 ? (
          <p className="mt-3 flex items-center justify-center gap-1.5 text-[13px] text-alert">
            <TriangleAlert size={16} strokeWidth={1.75} />
            {textoSobre}
          </p>
        ) : null}

        {avanzada ? (
          <AvisoTarjetas
            aviso={avisoGlobal}
            to={conFiltros(conMes('/gastos'), { filtro: 'tarjetas', cat: null })}
            className={excedidas.length > 0 ? 'mt-1.5' : 'mt-3'}
          />
        ) : null}

        <div className="my-4 flex flex-col gap-2">
          {avanzada && masAntiguo ? (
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
              <h2 className={micro}>Últimos</h2>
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
