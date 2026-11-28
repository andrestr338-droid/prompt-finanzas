import { TarjetaVidrio } from '../../components/ui'
import { formatCOP } from '../../lib/dinero'
import type { Mes } from '../../lib/fechas'
import { totalesMes } from '../../lib/selectores'
import { useAlmacen } from '../../store/almacen'
import { useContador } from './useContador'

export default function TarjetaSaldo({ mes }: { mes: Mes }) {
  const movimientos = useAlmacen((s) => s.movimientos)
  const { ingresos, gastos, saldo } = totalesMes(movimientos, mes)
  const ref = useContador(saldo)
  const positivo = saldo >= 0

  return (
    <TarjetaVidrio className="mb-4">
      <p className="text-xs font-medium uppercase tracking-wide text-text-2">Saldo del mes</p>
      <p
        className={`tabular mt-2 text-[40px] font-semibold leading-[1.1] tracking-[-0.02em] ${
          positivo ? 'glow-texto text-neon' : 'text-alert'
        }`}
      >
        <span ref={ref}>{formatCOP(saldo)}</span>
      </p>
      <p className="tabular mt-2 text-sm text-text-2">
        Ingresos {formatCOP(ingresos)} · Gastos {formatCOP(gastos)}
      </p>
    </TarjetaVidrio>
  )
}
