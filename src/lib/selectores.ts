// Derivaciones puras de solo lectura sobre los arrays del almacén (spec §5).
// Todo lo mensual filtra por `movimiento.mes`, nunca por `fecha`.
import { compararMes, sumarMeses } from './fechas'
import type { Fecha, Mes } from './fechas'
import type { CategoriaGasto, Deuda, Fijo, Meta, Movimiento, Pago, Tarjeta } from './tipos'

export function movimientosDelMes(movs: Movimiento[], mes: Mes): Movimiento[] {
  return movs.filter((m) => m.mes === mes)
}

export function esItemTarjeta(m: Movimiento): boolean {
  return m.tipo === 'gasto' && m.metodoPago === 'tc'
}

const suma = (movs: Movimiento[]): number => movs.reduce((acc, m) => acc + m.monto, 0)

// `gastos` excluye items de tarjeta: su efecto en caja es el movimiento de pago.
export function totalesMes(
  movs: Movimiento[],
  mes: Mes,
): { ingresos: number; gastos: number; saldo: number } {
  const delMes = movimientosDelMes(movs, mes)
  const ingresos = suma(delMes.filter((m) => m.tipo === 'ingreso'))
  const gastos = suma(delMes.filter((m) => m.tipo === 'gasto' && !esItemTarjeta(m)))
  return { ingresos, gastos, saldo: ingresos - gastos }
}

// Para presupuestos: SÍ incluye items de tarjeta.
export function gastadoPorCategoria(movs: Movimiento[], mes: Mes): Record<CategoriaGasto, number> {
  const total: Record<CategoriaGasto, number> = { varios: 0, casa: 0, ahorro: 0, deuda: 0 }
  for (const m of movimientosDelMes(movs, mes)) {
    if (m.tipo === 'gasto' && m.categoria) total[m.categoria] += m.monto
  }
  return total
}

export interface GrupoTarjeta {
  tarjeta: Tarjeta | null
  pendientes: Movimiento[]
  pagados: Movimiento[]
  totalPendiente: number
  totalPagado: number
  pago: Movimiento | null
}

export function itemsTarjetaDelMes(
  movs: Movimiento[],
  tarjetas: Tarjeta[],
  mes: Mes,
): GrupoTarjeta[] {
  const delMes = movimientosDelMes(movs, mes)
  const items = delMes.filter(esItemTarjeta)
  const ids = new Set(items.map((m) => m.tarjetaId))
  const grupos: GrupoTarjeta[] = []
  for (const tarjetaId of ids) {
    const deGrupo = items.filter((m) => m.tarjetaId === tarjetaId)
    const pendientes = deGrupo.filter((m) => m.pagadoCon === null)
    const pagados = deGrupo.filter((m) => m.pagadoCon !== null)
    grupos.push({
      tarjeta: tarjetas.find((t) => t.id === tarjetaId) ?? null,
      pendientes,
      pagados,
      totalPendiente: suma(pendientes),
      totalPagado: suma(pagados),
      pago: movs.find((m) => m.liquidaTarjeta === mes && m.tarjetaId === tarjetaId) ?? null,
    })
  }
  return grupos.sort((a, b) => {
    if (a.tarjeta === null) return b.tarjeta === null ? 0 : 1
    if (b.tarjeta === null) return -1
    return a.tarjeta.nombre.localeCompare(b.tarjeta.nombre, 'es')
  })
}

export function saldoDeuda(deuda: Deuda, movs: Movimiento[]): number {
  const abonado = movs
    .filter((m) => m.deudaId === deuda.id && m.creadoEn > deuda.saldoRegistradoEn)
    .reduce((acc, m) => acc + (m.abonoCapital ?? m.monto), 0)
  return Math.max(0, deuda.saldoRegistrado - abonado)
}

export function montoActualMeta(meta: Meta, movs: Movimiento[]): number {
  return meta.montoInicial + suma(movs.filter((m) => m.metaId === meta.id))
}

export function fijoAplicaEn(fijo: Fijo, mes: Mes): boolean {
  return (
    compararMes(fijo.desde, mes) <= 0 && (fijo.hasta === null || compararMes(mes, fijo.hasta) <= 0)
  )
}

// Cuotas de deuda que tocan en `mes`: Σ monto de los fijos de deuda vigentes ese mes.
export function cuotasDeudaDelMes(fijos: Fijo[], mes: Mes): number {
  return fijos
    .filter((f) => f.origen === 'deuda' && fijoAplicaEn(f, mes))
    .reduce((s, f) => s + f.monto, 0)
}

export function pagoDe(fijo: Fijo, mes: Mes): Pago | undefined {
  return fijo.pagos.find((p) => p.mes === mes)
}

export function fijosDelMes(fijos: Fijo[], mes: Mes): { pendientes: Fijo[]; pagados: Fijo[] } {
  const aplican = fijos.filter((f) => fijoAplicaEn(f, mes))
  return {
    pendientes: aplican.filter((f) => !pagoDe(f, mes)),
    pagados: aplican.filter((f) => pagoDe(f, mes)),
  }
}

export function fijosAtrasados(fijos: Fijo[], mesActual: Mes): { fijo: Fijo; mes: Mes }[] {
  const atrasados: { fijo: Fijo; mes: Mes }[] = []
  for (const fijo of fijos) {
    for (let m = fijo.desde; compararMes(m, mesActual) < 0; m = sumarMeses(m, 1)) {
      if (fijo.hasta !== null && compararMes(m, fijo.hasta) > 0) break
      if (!pagoDe(fijo, m)) atrasados.push({ fijo, mes: m })
    }
  }
  return atrasados.sort((a, b) => compararMes(a.mes, b.mes))
}

export function agruparPorFecha(movs: Movimiento[]): { fecha: Fecha; movimientos: Movimiento[] }[] {
  const porFecha = new Map<Fecha, Movimiento[]>()
  for (const m of movs) porFecha.set(m.fecha, [...(porFecha.get(m.fecha) ?? []), m])
  return [...porFecha.entries()]
    .sort(([a], [b]) => (a < b ? 1 : a > b ? -1 : 0))
    .map(([fecha, movimientos]) => ({
      fecha,
      movimientos: [...movimientos].sort((a, b) =>
        a.creadoEn < b.creadoEn ? 1 : a.creadoEn > b.creadoEn ? -1 : 0,
      ),
    }))
}
