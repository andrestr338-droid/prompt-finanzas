import { memo } from 'react'
import { useNavigate } from 'react-router'
import { BarraProgreso, Tarjeta } from '../../components/ui'
import { formatCOP } from '../../lib/dinero'
import { ICONO_TIPO_DEUDA } from '../../lib/iconos'
import type { Deuda } from '../../lib/tipos'
import { useMes } from '../../routes/useMes'

interface FilaDeudaProps {
  deuda: Deuda
  saldoActual: number
}

function FilaDeuda({ deuda, saldoActual }: FilaDeudaProps) {
  const { conMes } = useMes()
  const navigate = useNavigate()
  const Icono = ICONO_TIPO_DEUDA[deuda.tipo]
  const pct =
    deuda.saldoTotal > 0 ? Math.round(((deuda.saldoTotal - saldoActual) / deuda.saldoTotal) * 100) : 0
  const tasa = deuda.tasaInteres.toLocaleString('es-CO')
  const pagoMensual = deuda.cuotaMensual + deuda.cuotaManejo

  return (
    <Tarjeta onClick={() => void navigate(conMes(`/deudas/${deuda.id}`))}>
      <div className="flex min-h-[56px] items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-pill bg-card-2 text-text">
          <Icono size={20} strokeWidth={1.75} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-base font-medium text-text">{deuda.nombre}</span>
          <span className="tabular block truncate text-sm text-text-2">
            cuota {formatCOP(deuda.cuotaMensual)} · {tasa} % mensual
          </span>
        </span>
        <span className="tabular shrink-0 text-base font-medium text-text">
          {formatCOP(saldoActual)}
        </span>
      </div>
      <div className="mb-2 mt-3">
        <BarraProgreso pct={pct} />
      </div>
      <p className="tabular text-sm text-text-2">Pago mensual {formatCOP(pagoMensual)}</p>
      {deuda.cuotaManejo > 0 ? (
        <p className="tabular text-xs text-text-3">
          cuota {formatCOP(deuda.cuotaMensual)} + manejo {formatCOP(deuda.cuotaManejo)}
        </p>
      ) : null}
    </Tarjeta>
  )
}

export default memo(FilaDeuda)
