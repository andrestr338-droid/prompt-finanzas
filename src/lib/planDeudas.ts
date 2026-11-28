// Plan de pago de deudas (bola de nieve / avalancha). Port de calcularPlanDeudas (v1,
// src/utils/calculos.js) sobre saldos derivados; la timeline identifica deudas por `id`.
import type { Deuda, EstrategiaDeuda } from './tipos'

export type DeudaConSaldo = Deuda & { saldoActual: number }

export interface PlanDeudas {
  orden: (DeudaConSaldo & { mesPago: number })[]
  mesesTotal: number
  totalInteresesPagados: number
  timeline: { mes: number; deudas: { id: string; saldo: number }[] }[]
}

const MAX_MESES = 360

export function calcularPlanDeudas(
  deudas: DeudaConSaldo[],
  estrategia: EstrategiaDeuda,
  extraMensual = 0,
): PlanDeudas {
  const activas = deudas.filter((d) => d.saldoActual > 0)
  if (activas.length === 0) return { orden: [], mesesTotal: 0, totalInteresesPagados: 0, timeline: [] }

  const ordenadas = [...activas].sort((a, b) =>
    estrategia === 'nieve' ? a.saldoActual - b.saldoActual : b.tasaInteres - a.tasaInteres,
  )

  let saldos = ordenadas.map((d) => ({ ...d, saldo: d.saldoActual }))
  const timeline: PlanDeudas['timeline'] = []
  let mes = 0
  let totalInteresesPagados = 0

  while (saldos.some((d) => d.saldo > 0) && mes < MAX_MESES) {
    mes++
    let extraDisponible = extraMensual

    // Cuota mínima + intereses a todas
    saldos = saldos.map((d) => {
      if (d.saldo <= 0) return d
      const interesMes = Math.round(d.saldo * (d.tasaInteres / 100))
      totalInteresesPagados += interesMes
      const pago = Math.min(d.cuotaMensual, d.saldo + interesMes)
      return { ...d, saldo: Math.max(0, d.saldo + interesMes - pago) }
    })

    // El extra va a la primera deuda con saldo (según estrategia)
    for (let i = 0; i < saldos.length && extraDisponible > 0; i++) {
      const actual = saldos[i]
      if (actual && actual.saldo > 0) {
        const aplicar = Math.min(extraDisponible, actual.saldo)
        saldos[i] = { ...actual, saldo: actual.saldo - aplicar }
        extraDisponible -= aplicar
      }
    }

    timeline.push({ mes, deudas: saldos.map((d) => ({ id: d.id, saldo: d.saldo })) })
  }

  const orden = ordenadas.map((d) => {
    const idx = timeline.findIndex((t) => t.deudas.some((x) => x.id === d.id && x.saldo === 0))
    return { ...d, mesPago: idx + 1 }
  })

  return { orden, mesesTotal: mes, totalInteresesPagados, timeline }
}
