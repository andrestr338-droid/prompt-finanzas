// Fijos que se registran solos (spec v2.3 §8). Puro e idempotente: reusa tildarFijo para
// crear el gasto y el pago, así que un mes ya pagado nunca se registra dos veces.
import { ErrorAccion, ctxPorDefecto, tildarFijo } from './acciones'
import type { Ctx } from './acciones'
import { compararMes, fechaDe, listarMeses, mesDe } from './fechas'
import type { Fecha, Mes } from './fechas'
import { fijoAplicaEn, pagoDe } from './selectores'
import type { Almacen, Fijo } from './tipos'

export interface FijoRegistrado {
  fijo: Fijo
  mes: Mes
  fecha: Fecha
}

export function registrarAutomaticos(
  a: Almacen,
  hoy: Fecha,
  ctx: Ctx = ctxPorDefecto(),
): { almacen: Almacen; registrados: FijoRegistrado[] } {
  const registrados: FijoRegistrado[] = []
  let almacen = a
  const mesHoy = mesDe(hoy)
  for (const original of a.fijos) {
    const { automatico, dia, automaticoDesde } = original
    if (!automatico || dia === null || automaticoDesde === null) continue
    const inicio = compararMes(original.desde, automaticoDesde) > 0 ? original.desde : automaticoDesde
    for (const mes of listarMeses(inicio, mesHoy)) {
      const f = almacen.fijos.find((x) => x.id === original.id)
      if (!f || !fijoAplicaEn(f, mes) || f.omitidos.includes(mes) || pagoDe(f, mes)) continue
      const fecha = fechaDe(mes, dia)
      if (fecha > hoy) continue // el día aún no llegó
      try {
        almacen = tildarFijo(almacen, f.id, mes, ctx, { automatico: true, fecha })
      } catch (e) {
        if (e instanceof ErrorAccion) continue // p. ej. su deuda ya no existe: no se registra
        throw e
      }
      registrados.push({ fijo: f, mes, fecha })
    }
  }
  return { almacen, registrados }
}

export function textoRegistrados(registrados: { fijo: Fijo }[]): string {
  const unicos = [...new Map(registrados.map((r) => [r.fijo.id, r.fijo.nombre])).values()]
  const n = unicos.length
  const nombres = unicos
  const mostrados = nombres.slice(0, 3).join(', ')
  const resto = nombres.length - 3
  const lista = resto > 0 ? `${mostrados} y ${resto} más` : mostrados
  return n === 1 ? `Se registró 1 fijo: ${lista}` : `Se registraron ${n} fijos: ${lista}`
}
