import { useMemo } from 'react'
import { Tarjeta } from '../../components/ui'
import { formatCOP } from '../../lib/dinero'
import { Check, ICONOS_META, Target, TriangleAlert } from '../../lib/iconos'
import { calcularPlanMetas, type MetaConActual } from '../../lib/planMetas'
import { cuotasDeudaDelMes, totalesMes } from '../../lib/selectores'
import { useMes } from '../../routes/useMes'
import { useAlmacen } from '../../store/almacen'

const micro = 'text-xs font-medium uppercase tracking-wide text-text-3'

export default function PlanMetas({ metas }: { metas: MetaConActual[] }) {
  const { mesActual } = useMes()
  const movimientos = useAlmacen((s) => s.movimientos)
  const fijos = useAlmacen((s) => s.fijos)
  const corteTarjeta = useAlmacen((s) => s.corteTarjeta)

  const { ingresos, gastos } = useMemo(
    () => totalesMes(movimientos, mesActual, corteTarjeta),
    [movimientos, mesActual, corteTarjeta],
  )
  const cuotasDeuda = useMemo(() => cuotasDeudaDelMes(fijos, mesActual), [fijos, mesActual])
  const { distribucion, disponible } = useMemo(
    () => calcularPlanMetas(metas, ingresos, gastos, cuotasDeuda),
    [metas, ingresos, gastos, cuotasDeuda],
  )

  const pasos = [
    { etiqueta: 'Gastos esenciales del mes', monto: gastos },
    { etiqueta: 'Cuotas mínimas de deudas', monto: cuotasDeuda },
    { etiqueta: 'Disponible para metas', monto: disponible },
  ]

  return (
    <div className="flex flex-col gap-5">
      <Tarjeta>
        <p className={micro}>Este mes tienes disponible</p>
        <p
          className={`tabular mt-1 text-[28px] font-semibold ${disponible > 0 ? 'text-neon' : 'text-alert'}`}
        >
          {formatCOP(disponible)}
        </p>
        <p className="tabular mt-1 text-sm text-text-2">
          Ingresos {formatCOP(ingresos)} − Gastos {formatCOP(gastos)} − Deudas{' '}
          {formatCOP(cuotasDeuda)}
        </p>
      </Tarjeta>

      <section className="flex flex-col gap-2">
        <h2 className={micro}>Plan de prioridades</h2>
        {pasos.map((p, i) => (
          <div
            key={p.etiqueta}
            className="flex min-h-[56px] items-center gap-3 rounded-md2 bg-card px-4 py-2"
          >
            <span className="tabular flex h-8 w-8 shrink-0 items-center justify-center rounded-pill bg-card-2 text-sm font-semibold text-neon">
              {i + 1}
            </span>
            <span className="min-w-0 flex-1 text-base text-text">{p.etiqueta}</span>
            <span className="tabular shrink-0 text-base font-medium text-text">
              {formatCOP(p.monto)}
            </span>
          </div>
        ))}
      </section>

      {distribucion.length > 0 && disponible > 0 ? (
        <section className="flex flex-col gap-2">
          <h2 className={micro}>Distribución entre metas</h2>
          {distribucion.map(({ meta, aporte, mesesRestantes, completada }) => {
            const Icono = ICONOS_META[meta.icono] ?? Target
            return (
              <div
                key={meta.id}
                className="flex min-h-[56px] items-center gap-3 rounded-md2 bg-card px-4 py-2"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-pill bg-card-2 text-text">
                  <Icono size={20} strokeWidth={1.75} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-base font-medium text-text">
                    {meta.nombre}
                  </span>
                  {completada ? (
                    <span className="flex items-center gap-1 text-sm text-neon">
                      <Check size={14} strokeWidth={2.5} />
                      Completada
                    </span>
                  ) : mesesRestantes !== null ? (
                    <span className="block text-sm text-text-2">
                      {mesesRestantes} {mesesRestantes === 1 ? 'mes' : 'meses'} para completar
                    </span>
                  ) : null}
                </span>
                <span className="tabular shrink-0 text-base font-medium text-neon">
                  {formatCOP(aporte)}
                </span>
              </div>
            )
          })}
        </section>
      ) : null}

      {disponible <= 0 ? (
        <Tarjeta className="flex items-start gap-3">
          <TriangleAlert size={20} strokeWidth={1.75} className="mt-0.5 shrink-0 text-alert" />
          <p className="text-sm text-text">
            Este mes tus gastos y deudas superan tus ingresos. Enfócate en reducir gastos antes de
            ahorrar.
          </p>
        </Tarjeta>
      ) : null}
    </div>
  )
}
