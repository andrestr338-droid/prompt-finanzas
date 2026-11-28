import { useMemo, useState } from 'react'
import { Link, Outlet, useNavigate } from 'react-router'
import { Chip, EstadoVacio, Pantalla, Tarjeta } from '../../components/ui'
import { formatCOP } from '../../lib/dinero'
import { ICONO_TIPO_DEUDA, Plus } from '../../lib/iconos'
import type { DeudaConSaldo } from '../../lib/planDeudas'
import { saldoDeuda } from '../../lib/selectores'
import { useMes } from '../../routes/useMes'
import { useAlmacen } from '../../store/almacen'
import FilaDeuda from './FilaDeuda'
import PlanDeudas from './PlanDeudas'

const micro = 'text-xs font-medium uppercase tracking-wide text-text-3'

export default function Deudas() {
  const { conMes } = useMes()
  const navigate = useNavigate()
  const deudas = useAlmacen((s) => s.deudas)
  const movimientos = useAlmacen((s) => s.movimientos)
  const [vista, setVista] = useState<'deudas' | 'plan'>('deudas')

  const conSaldo: DeudaConSaldo[] = useMemo(
    () => deudas.map((d) => ({ ...d, saldoActual: saldoDeuda(d, movimientos) })),
    [deudas, movimientos],
  )
  const totalAdeudado = conSaldo.reduce((s, d) => s + d.saldoActual, 0)
  const pagoMensual = deudas.reduce((s, d) => s + d.cuotaMensual + d.cuotaManejo, 0)
  const hrefNueva = conMes('/deudas/nueva')

  return (
    <>
      <Pantalla
        titulo="Deudas"
        accion={
          <Link
            to={hrefNueva}
            aria-label="Agregar deuda"
            className="vidrio flex h-11 w-11 items-center justify-center rounded-pill text-text transition duration-150 active:scale-[0.97]"
          >
            <Plus size={20} strokeWidth={1.75} />
          </Link>
        }
      >
        <div className="flex flex-col gap-5">
          <Tarjeta>
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className={micro}>Total adeudado</p>
                <p className="tabular mt-1 text-[28px] font-semibold text-text">
                  {formatCOP(totalAdeudado)}
                </p>
              </div>
              <div className="text-right">
                <p className={micro}>Pago mensual total</p>
                <p className="tabular mt-1 text-base font-medium text-text-2">
                  {formatCOP(pagoMensual)}
                </p>
              </div>
            </div>
          </Tarjeta>
          <div className="flex gap-2" role="group" aria-label="Vista">
            <Chip seleccionado={vista === 'deudas'} onClick={() => setVista('deudas')}>
              Mis deudas
            </Chip>
            <Chip seleccionado={vista === 'plan'} onClick={() => setVista('plan')}>
              Plan
            </Chip>
          </div>
          {vista === 'plan' ? (
            <PlanDeudas deudas={conSaldo} />
          ) : deudas.length === 0 ? (
            <EstadoVacio
              icono={ICONO_TIPO_DEUDA.tarjeta}
              titulo="Sin deudas"
              texto="Registra tus créditos y tarjetas para ver el plan de pago."
              accion={{ etiqueta: 'Agregar deuda', onClick: () => void navigate(hrefNueva) }}
            />
          ) : (
            <div className="flex flex-col gap-2">
              {conSaldo.map((d) => (
                <FilaDeuda key={d.id} deuda={d} saldoActual={d.saldoActual} />
              ))}
            </div>
          )}
        </div>
      </Pantalla>
      <Outlet />
    </>
  )
}
