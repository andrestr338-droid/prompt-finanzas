// Reporte mensual. Port de generarReporte / generarTextoReporte (v1, src/utils/reportes.js)
// por `mes`; compone los selectores, no los reimplementa. El texto es solo BMP, sin emojis.
import {
  CATEGORIA_DEUDA,
  categoriasConPresupuesto,
  categoriasElegibles,
  nombreCategoria,
} from './categorias'
import { formatCOP } from './dinero'
import { nombreMes } from './fechas'
import type { Mes } from './fechas'
import {
  cuotasDeudaDelMes,
  esItemTarjeta,
  esMesAntiguo,
  estadoCategoria,
  gastadoPorCategoria,
  montoActualMeta,
  movimientosDelMes,
  saldoDeuda,
  tarjetasSinPagar,
  totalesMes,
} from './selectores'
import type { Almacen, Categoria, Deuda, Meta } from './tipos'

export interface Reporte {
  mes: Mes
  // Régimen del mes: antiguo (v2.1.1, compras fuera de caja y pago como gasto) o nuevo (compras
  // cuentan el día de la compra, pagar la tarjeta es una marca).
  antiguo: boolean
  ingresos: number
  gastos: number
  saldo: number
  saldoNeto: number // ingresos − gastos − deudaPendienteMes
  categorias: Categoria[] // para resolver nombres al generar el texto
  gastosPorCategoria: Record<string, number> // por id de categoría
  servicioDeuda: number // Σ gastos de la categoría deuda del mes (cuotas + pagos de tarjeta)
  comprasTarjeta: number // Σ items tc del mes, pagados o no
  // Σ "Pago tarjeta" del mes (liquidaTarjeta !== null).
  // Cuadre por régimen: en mes antiguo Σ gastosPorCategoria − comprasTarjeta + pagosTarjeta
  // === gastos (caja); en mes nuevo Σ gastosPorCategoria === gastos y estos dos solo informan.
  pagosTarjeta: number
  tarjetaPendiente: number // Σ items tc del mes con pagadoCon === null
  tarjetasSinPagar: string[] // nombres de las tarjetas con compras sin pagar (orden de a.tarjetas)
  cuotasDeudaMes: number // Σ monto de los fijos de deuda vigentes en `mes`
  cuotasPagadasMes: number // Σ movimientos del mes con deudaId !== null
  deudaPendienteMes: number // max(0, cuotasDeudaMes − cuotasPagadasMes)
  totalDeudas: number // Σ saldoDeuda
  // cuotaMes: lo que toca de esa deuda en `mes` (sus fijos vigentes), 0 si ya terminó.
  deudas: (Deuda & { saldoActual: number; cuotaMes: number })[]
  metas: (Meta & { montoActual: number; pct: number })[]
  presupuestoVsReal: {
    categoriaId: string
    presupuesto: number
    gastado: number
    pct: number
  }[]
}

export function generarReporte(a: Almacen, mes: Mes): Reporte {
  const { ingresos, gastos, saldo } = totalesMes(a.movimientos, mes, a.corteTarjeta)
  const gastosPorCategoria = gastadoPorCategoria(a.movimientos, mes, a.categorias)
  const delMes = movimientosDelMes(a.movimientos, mes)

  const servicioDeuda = delMes
    .filter((m) => m.tipo === 'gasto' && m.categoriaId === CATEGORIA_DEUDA)
    .reduce((s, m) => s + m.monto, 0)
  const comprasTarjeta = delMes.filter(esItemTarjeta).reduce((s, m) => s + m.monto, 0)
  const pagosAntiguos = delMes
    .filter((m) => m.tipo === 'gasto' && m.liquidaTarjeta !== null)
    .reduce((s, m) => s + m.monto, 0)
  const tarjetaPendiente = delMes
    .filter((m) => esItemTarjeta(m) && m.pagadoCon === null)
    .reduce((s, m) => s + m.monto, 0)

  const deudas = a.deudas.map((d) => ({
    ...d,
    saldoActual: saldoDeuda(d, a.movimientos),
    cuotaMes: cuotasDeudaDelMes(
      a.fijos.filter((f) => f.deudaId === d.id),
      mes,
    ),
  }))
  const cuotasDeudaMes = cuotasDeudaDelMes(a.fijos, mes)
  const cuotasPagadasMes = delMes.filter((m) => m.deudaId !== null).reduce((s, m) => s + m.monto, 0)
  const deudaPendienteMes = Math.max(0, cuotasDeudaMes - cuotasPagadasMes)
  const totalDeudas = deudas.reduce((s, d) => s + d.saldoActual, 0)

  const metas = a.metas.map((m) => {
    const montoActual = montoActualMeta(m, a.movimientos)
    const pct = m.montoObjetivo > 0 ? Math.round((montoActual / m.montoObjetivo) * 100) : 0
    return { ...m, montoActual, pct }
  })

  const presupuestoVsReal = categoriasConPresupuesto(a.categorias).map((c) => {
    const gastado = gastosPorCategoria[c.id] ?? 0
    return {
      categoriaId: c.id,
      presupuesto: c.presupuesto ?? 0,
      gastado,
      pct: estadoCategoria(c, gastado).pct,
    }
  })

  return {
    mes,
    antiguo: esMesAntiguo(a.corteTarjeta, mes),
    ingresos,
    gastos,
    saldo,
    saldoNeto: ingresos - gastos - deudaPendienteMes,
    categorias: a.categorias,
    gastosPorCategoria,
    servicioDeuda,
    comprasTarjeta,
    pagosTarjeta: pagosAntiguos,
    tarjetaPendiente,
    tarjetasSinPagar: tarjetasSinPagar(a.movimientos, a.tarjetas, mes).map((t) => t.nombre),
    cuotasDeudaMes,
    cuotasPagadasMes,
    deudaPendienteMes,
    totalDeudas,
    deudas,
    metas,
    presupuestoVsReal,
  }
}

export function generarTextoReporte(r: Reporte): string {
  const sep = '─'.repeat(34)
  const doble = '═'.repeat(34)

  const linea = (label: string, monto: number, prefijo = ''): string =>
    `  ${prefijo}${label.padEnd(22)} ${formatCOP(monto).padStart(12)}`

  let texto = `${doble}\n   REPORTE FINANCIERO PERSONAL\n        ${nombreMes(r.mes)}\n${doble}\n\n`

  texto += 'INGRESOS\n'
  texto += `  ${sep}\n${linea('TOTAL INGRESOS', r.ingresos)}\n\n`

  texto += 'GASTOS\n'
  for (const c of categoriasElegibles(r.categorias)) {
    texto += linea(c.nombre, r.gastosPorCategoria[c.id] ?? 0) + '\n'
  }
  texto += `  ${sep}\n`
  if (r.antiguo && (r.comprasTarjeta > 0 || r.pagosTarjeta > 0)) {
    if (r.comprasTarjeta > 0) {
      texto += `${linea('Compras con tarjeta', -r.comprasTarjeta)}   (no salen de caja)\n`
    }
    if (r.pagosTarjeta > 0) {
      texto += `${linea('Pagos de tarjeta', r.pagosTarjeta)}   (salen de caja)\n`
    }
    texto += `  ${sep}\n`
  }
  texto += `${linea(r.antiguo ? 'TOTAL GASTOS (caja)' : 'TOTAL GASTOS', r.gastos)}\n\n`

  texto += 'SERVICIO DE DEUDA\n'
  for (const d of r.deudas) texto += linea(d.nombre, d.cuotaMes) + '\n'
  texto += `  ${sep}\n${linea('TOTAL DEUDA MES', r.cuotasDeudaMes)}\n`
  texto += `${linea('TOTAL PAGADO EN DEUDA', r.servicioDeuda)}${r.antiguo ? '   (cuotas y pagos de tarjeta)' : ''}\n\n`

  if (r.tarjetaPendiente > 0) {
    texto += 'TARJETAS PENDIENTES\n'
    texto += linea('Por pagar', r.tarjetaPendiente)
    if (r.tarjetasSinPagar.length > 0) texto += ` (${r.tarjetasSinPagar.join(', ')})`
    texto += '\n\n'
  }

  texto += `${doble}\nRESULTADO DEL MES\n`
  texto += linea('Ingresos', r.ingresos) + '\n'
  texto += linea(r.antiguo ? 'Gastos (caja)' : 'Gastos', r.gastos, '− ') + '\n'
  texto += linea('Deuda pendiente de pagar', r.deudaPendienteMes, '− ') + '\n'
  texto += `  ${sep}\n`
  texto += linea('SALDO NETO', r.saldoNeto) + (r.saldoNeto >= 0 ? ' OK' : ' ATENCIÓN') + '\n'
  texto += `${doble}\n\n`

  texto += 'ESTADO DE DEUDAS\n'
  texto += linea('Total adeudado', r.totalDeudas) + '\n'
  texto += linea('Cuota mensual', r.cuotasDeudaMes) + '\n\n'

  texto += 'METAS\n'
  for (const m of r.metas) texto += `  ${m.nombre.padEnd(20)} ${m.pct} % completada\n`

  if (r.presupuestoVsReal.length > 0) {
    texto += '\nPRESUPUESTOS\n'
    for (const p of r.presupuestoVsReal) {
      texto +=
        linea(nombreCategoria(r.categorias, p.categoriaId), p.gastado) +
        ` de ${formatCOP(p.presupuesto)} (${p.pct} %)\n`
    }
  }
  texto += `${doble}\n`

  return texto
}
