import { useMemo, useState } from 'react'
import { CampoMonto, Chip, Tarjeta } from '../../components/ui'
import { formatCOP } from '../../lib/dinero'
import { calcularPlanDeudas, type DeudaConSaldo } from '../../lib/planDeudas'
import type { EstrategiaDeuda } from '../../lib/tipos'
import { useAlmacen } from '../../store/almacen'

const ESTRATEGIAS: { id: EstrategiaDeuda; etiqueta: string; descripcion: string }[] = [
  { id: 'nieve', etiqueta: 'Bola de nieve', descripcion: 'Deuda más pequeña primero' },
  { id: 'avalancha', etiqueta: 'Avalancha', descripcion: 'Mayor interés primero' },
]

const micro = 'text-xs font-medium uppercase tracking-wide text-text-3'

export default function PlanDeudas({ deudas }: { deudas: DeudaConSaldo[] }) {
  const estrategia = useAlmacen((s) => s.config.estrategiaDeuda)
  const [extra, setExtra] = useState(0)
  const alternativa: EstrategiaDeuda = estrategia === 'nieve' ? 'avalancha' : 'nieve'

  const plan = useMemo(() => calcularPlanDeudas(deudas, estrategia, extra), [deudas, estrategia, extra])
  const planAlt = useMemo(() => calcularPlanDeudas(deudas, alternativa, extra), [deudas, alternativa, extra])

  if (plan.orden.length === 0) {
    return <p className="py-8 text-center text-sm text-text-2">No tienes deudas con saldo pendiente.</p>
  }

  const actual = ESTRATEGIAS.find((e) => e.id === estrategia)
  const etiquetaAlt = ESTRATEGIAS.find((e) => e.id === alternativa)?.etiqueta.toLowerCase() ?? ''

  return (
    <div className="flex flex-col gap-5">
      <div>
        <span className="mb-1 block text-sm text-text-2">Estrategia de pago</span>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Estrategia de pago">
          {ESTRATEGIAS.map((e) => (
            <Chip
              key={e.id}
              seleccionado={estrategia === e.id}
              onClick={() => useAlmacen.getState().actualizarConfig({ estrategiaDeuda: e.id })}
            >
              {e.etiqueta}
            </Chip>
          ))}
        </div>
        <p className="mt-2 text-sm text-text-2">{actual?.descripcion}</p>
      </div>

      <CampoMonto valor={extra} onCambiar={setExtra} etiqueta="¿Cuánto extra puedes pagar al mes?" />

      <section className="flex flex-col gap-2">
        <h2 className={micro}>Orden de pago recomendado</h2>
        {plan.orden.map((d, i) => (
          <div key={d.id} className="flex min-h-[56px] items-center gap-3 rounded-md2 bg-card px-4 py-2">
            <span className="tabular flex h-8 w-8 shrink-0 items-center justify-center rounded-pill bg-card-2 text-sm font-semibold text-neon">
              {i + 1}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-base font-medium text-text">{d.nombre}</span>
              <span className="tabular block text-sm text-text-2">{formatCOP(d.saldoActual)} pendiente</span>
            </span>
            <span className="shrink-0 text-right">
              <span className="tabular block text-sm font-medium text-neon">
                {d.mesPago} {d.mesPago === 1 ? 'mes' : 'meses'}
              </span>
              <span className="block text-xs text-text-3">para liquidar</span>
            </span>
          </div>
        ))}
      </section>

      <Tarjeta className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm text-text-2">Meses total libre de deudas</span>
          <span className="tabular text-base font-medium text-neon">{plan.mesesTotal}</span>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm text-text-2">Intereses totales</span>
          <span className="tabular text-base font-medium text-alert">
            {formatCOP(plan.totalInteresesPagados)}
          </span>
        </div>
        {planAlt.mesesTotal !== plan.mesesTotal ? (
          <p className="mt-1 border-t border-line pt-2 text-sm text-text-2">
            Con la estrategia {etiquetaAlt} tardarías{' '}
            <span className="tabular text-text">{planAlt.mesesTotal} meses</span> y pagarías{' '}
            <span className="tabular text-text">{formatCOP(planAlt.totalInteresesPagados)}</span> en
            intereses.
          </p>
        ) : null}
      </Tarjeta>
    </div>
  )
}
