import { lazy, Suspense, useMemo } from 'react'
import { Outlet } from 'react-router'
import { BarraProgreso, Pantalla, CabeceraMes, Tarjeta } from '../../components/ui'
import { nombreCategoria } from '../../lib/categorias'
import { formatCOP } from '../../lib/dinero'
import { sumarMeses } from '../../lib/fechas'
import { frenteAlMesAnterior, muestraPresupuestos } from '../../lib/modo'
import { generarReporte } from '../../lib/reporte'
import { totalesMes } from '../../lib/selectores'
import { useMes } from '../../routes/useMes'
import { almacenActual, useAlmacen } from '../../store/almacen'
import EsqueletoGraficas from './EsqueletoGraficas'
import EstadoFinanciero from './EstadoFinanciero'

const Graficas = lazy(() => import('./Graficas'))

const micro = 'text-xs font-medium uppercase tracking-wide text-text-3'

export default function Reportes() {
  const { mes } = useMes()
  const movimientos = useAlmacen((s) => s.movimientos)
  const fijos = useAlmacen((s) => s.fijos)
  const deudas = useAlmacen((s) => s.deudas)
  const metas = useAlmacen((s) => s.metas)
  const tarjetas = useAlmacen((s) => s.tarjetas)
  const categorias = useAlmacen((s) => s.categorias)
  const avisosDisparados = useAlmacen((s) => s.avisosDisparados)
  const pagosTarjeta = useAlmacen((s) => s.pagosTarjeta)
  const corteTarjeta = useAlmacen((s) => s.corteTarjeta)
  const config = useAlmacen((s) => s.config)
  const version = useAlmacen((s) => s.version)
  const listas = useAlmacen((s) => s.listas)
  const listaActiva = useAlmacen((s) => s.listaActiva)

  const almacen = useMemo(
    () =>
      almacenActual({
        version,
        listas,
        listaActiva,
        movimientos,
        fijos,
        deudas,
        metas,
        tarjetas,
        categorias,
        avisosDisparados,
        pagosTarjeta,
        corteTarjeta,
        config,
      }),
    [
      version,
      listas,
      listaActiva,
      movimientos,
      fijos,
      deudas,
      metas,
      tarjetas,
      categorias,
      avisosDisparados,
      pagosTarjeta,
      corteTarjeta,
      config,
    ],
  )
  const reporte = useMemo(() => generarReporte(almacen, mes), [almacen, mes])
  const completo = muestraPresupuestos(config.modo)
  const frente = useMemo(
    () =>
      frenteAlMesAnterior(
        totalesMes(movimientos, mes, corteTarjeta).gastos,
        totalesMes(movimientos, sumarMeses(mes, -1), corteTarjeta).gastos,
        formatCOP,
      ),
    [movimientos, mes, corteTarjeta],
  )

  return (
    <>
      <Pantalla cabecera={<CabeceraMes />}>
        <div className="flex flex-col gap-5">
          {listas.length > 1 ? (
            <h1 className="truncate text-[22px] font-semibold text-text">
              Reportes · {listas.find((l) => l.id === listaActiva)?.nombre}
            </h1>
          ) : null}
          {completo ? <EstadoFinanciero reporte={reporte} /> : null}

          {completo && reporte.presupuestoVsReal.length > 0 ? (
            <section className="flex flex-col gap-3">
              <p className={micro}>Presupuesto vs real</p>
              <Tarjeta>
                <div className="flex flex-col gap-4">
                  {reporte.presupuestoVsReal.map((p) => (
                    <div key={p.categoriaId} className="flex flex-col gap-2">
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="text-sm text-text">
                          {nombreCategoria(reporte.categorias, p.categoriaId)}
                        </span>
                        <span className="tabular text-sm text-text-2">
                          {formatCOP(p.gastado)} / {formatCOP(p.presupuesto)}
                        </span>
                      </div>
                      <BarraProgreso pct={p.pct} alerta={p.pct >= 80} />
                    </div>
                  ))}
                </div>
              </Tarjeta>
            </section>
          ) : null}

          <Suspense fallback={<EsqueletoGraficas />}>
            <Graficas mes={mes} almacen={almacen} soloCategorias={!completo} />
          </Suspense>

          {completo ? null : (
            <Tarjeta>
              <p className="mb-1 text-base font-semibold text-text">Frente al mes anterior</p>
              <p className="text-sm text-text-2">{frente.texto}</p>
            </Tarjeta>
          )}
        </div>
      </Pantalla>
      <Outlet />
    </>
  )
}
