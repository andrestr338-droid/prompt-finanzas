import { useMemo } from 'react'
import { Link, Outlet, useNavigate } from 'react-router'
import { BarraProgreso, EstadoVacio, Pantalla, SelectorMes, Tarjeta } from '../../components/ui'
import { formatCOP } from '../../lib/dinero'
import { ICONO_PESTANA, Plus } from '../../lib/iconos'
import { fijosDelMes } from '../../lib/selectores'
import { useMes } from '../../routes/useMes'
import { useAlmacen } from '../../store/almacen'
import FilaFijo from './FilaFijo'

const micro = 'text-xs font-medium uppercase tracking-wide text-text-3'

export default function Fijos() {
  const { mes, mesActual, irA, conMes } = useMes()
  const navigate = useNavigate()
  const fijos = useAlmacen((s) => s.fijos)
  const deudas = useAlmacen((s) => s.deudas)
  const { pendientes, pagados } = useMemo(() => fijosDelMes(fijos, mes), [fijos, mes])
  const idsDeuda = useMemo(() => new Set(deudas.map((d) => d.id)), [deudas])

  const total = pendientes.length + pagados.length
  const montoTotal = [...pendientes, ...pagados].reduce((s, f) => s + f.monto, 0)
  const montoPagado = pagados.reduce((s, f) => s + f.monto, 0)
  const pct = total > 0 ? Math.round((pagados.length / total) * 100) : 0
  const hrefNuevo = conMes('/fijos/nuevo-fijo')

  return (
    <>
      <Pantalla
        cabecera={<SelectorMes mes={mes} mesActual={mesActual} onCambiar={irA} />}
        accion={
          <Link
            to={hrefNuevo}
            aria-label="Agregar fijo"
            className="vidrio flex h-11 w-11 items-center justify-center rounded-pill text-text transition duration-150 active:scale-[0.97]"
          >
            <Plus size={20} strokeWidth={1.75} />
          </Link>
        }
      >
        {total === 0 ? (
          <EstadoVacio
            icono={ICONO_PESTANA.fijos}
            titulo="Sin gastos fijos"
            texto="Agrega tus compromisos mensuales: arriendo, servicios, suscripciones. Las cuotas de tus deudas se agregan solas."
            accion={{ etiqueta: 'Agregar fijo', onClick: () => void navigate(hrefNuevo) }}
          />
        ) : (
          <div className="flex flex-col gap-5">
            <Tarjeta>
              <p className="tabular text-base font-medium text-text">
                {pagados.length} de {total} pagados · {pct} %
              </p>
              <div className="mb-2 mt-3">
                <BarraProgreso pct={pct} />
              </div>
              <p className="tabular text-sm text-text-2">
                Pagado {formatCOP(montoPagado)} · Total {formatCOP(montoTotal)}
              </p>
            </Tarjeta>
            {pendientes.length > 0 ? (
              <section className="flex flex-col gap-2">
                <h2 className={micro}>Pendientes ({pendientes.length})</h2>
                {pendientes.map((f) => (
                  <FilaFijo
                    key={f.id}
                    fijo={f}
                    mes={mes}
                    pagado={false}
                    deudaExiste={f.deudaId !== null && idsDeuda.has(f.deudaId)}
                  />
                ))}
              </section>
            ) : null}
            {pagados.length > 0 ? (
              <section className="flex flex-col gap-2">
                <h2 className={micro}>Pagados ({pagados.length})</h2>
                {pagados.map((f) => (
                  <FilaFijo
                    key={f.id}
                    fijo={f}
                    mes={mes}
                    pagado
                    deudaExiste={f.deudaId !== null && idsDeuda.has(f.deudaId)}
                  />
                ))}
              </section>
            ) : null}
          </div>
        )}
      </Pantalla>
      <Outlet />
    </>
  )
}
