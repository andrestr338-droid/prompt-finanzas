// Plan de metas de ahorro. Port de calcularMesesMeta / calcularPlanMetas (v1,
// src/utils/calculos.js) con `montoActual` (derivado) pasado por el llamador.
import type { Meta } from './tipos'

export type MetaConActual = Meta & { montoActual: number }

export interface PlanMetas {
  distribucion: {
    meta: MetaConActual
    aporte: number
    mesesRestantes: number | null
    completada: boolean
  }[]
  disponible: number
  restante: number
}

export function mesesParaMeta(meta: MetaConActual): number | null {
  const faltante = meta.montoObjetivo - meta.montoActual
  if (faltante <= 0) return 0
  const aporteMensual =
    meta.frecuenciaAhorro === 'mensual'
      ? meta.aporteMensual
      : meta.frecuenciaAhorro === 'quincenal'
        ? meta.aporteMensual * 2
        : meta.aporteMensual * 4
  if (!aporteMensual) return null
  return Math.ceil(faltante / aporteMensual)
}

export function calcularPlanMetas(
  metas: MetaConActual[],
  ingresos: number,
  gastos: number,
  cuotasDeuda: number,
): PlanMetas {
  const disponible = Math.max(0, ingresos - gastos - cuotasDeuda)
  const ordenadas = [...metas].sort((a, b) => a.prioridad - b.prioridad)

  let restante = disponible
  const distribucion = ordenadas.map((meta) => {
    const faltante = meta.montoObjetivo - meta.montoActual
    if (faltante <= 0) return { meta, aporte: 0, mesesRestantes: null, completada: true }
    const aporte = Math.min(restante, Math.round(disponible * 0.3))
    restante = Math.max(0, restante - aporte)
    const mesesRestantes = aporte > 0 ? Math.ceil(faltante / aporte) : null
    return { meta, aporte, mesesRestantes, completada: false }
  })

  return { distribucion, disponible, restante }
}
