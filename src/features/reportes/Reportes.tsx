import { lazy, Suspense, useMemo } from 'react'
import { Outlet } from 'react-router'
import { BarraProgreso, Pantalla, SelectorMes, Tarjeta } from '../../components/ui'
import { ETIQUETA_CATEGORIA } from '../../lib/categorias'
import { formatCOP } from '../../lib/dinero'
import { generarReporte } from '../../lib/reporte'
import { useMes } from '../../routes/useMes'
import { almacenActual, useAlmacen } from '../../store/almacen'
import EsqueletoGraficas from './EsqueletoGraficas'
import EstadoFinanciero from './EstadoFinanciero'

const Graficas = lazy(() => import('./Graficas'))

const micro = 'text-xs font-medium uppercase tracking-wide text-text-3'

export default function Reportes() {
  const { mes, mesActual, irA } = useMes()
  const movimientos = useAlmacen((s) => s.movimientos)
  const fijos = useAlmacen((s) => s.fijos)
  const deudas = useAlmacen((s) => s.deudas)
  const metas = useAlmacen((s) => s.metas)
  const tarjetas = useAlmacen((s) => s.tarjetas)
  const presupuestos = useAlmacen((s) => s.presupuestos)
  const config = useAlmacen((s) => s.config)
  const version = useAlmacen((s) => s.version)

  const almacen = useMemo(
    () =>
      almacenActual({ version, movimientos, fijos, deudas, metas, tarjetas, presupuestos, config }),
    [version, movimientos, fijos, deudas, metas, tarjetas, presupuestos, config],
  )
  const reporte = useMemo(() => generarReporte(almacen, mes), [almacen, mes])

  return (
    <>
      <Pantalla cabecera={<SelectorMes mes={mes} mesActual={mesActual} onCambiar={irA} />}>
        <div className="flex flex-col gap-5">
          <EstadoFinanciero reporte={reporte} />

          {reporte.presupuestoVsReal.length > 0 ? (
            <section className="flex flex-col gap-3">
              <p className={micro}>Presupuesto vs real</p>
              <Tarjeta>
                <div className="flex flex-col gap-4">
                  {reporte.presupuestoVsReal.map((p) => (
                    <div key={p.categoria} className="flex flex-col gap-2">
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="text-sm text-text">{ETIQUETA_CATEGORIA[p.categoria]}</span>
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
            <Graficas mes={mes} almacen={almacen} />
          </Suspense>
        </div>
      </Pantalla>
      <Outlet />
    </>
  )
}
