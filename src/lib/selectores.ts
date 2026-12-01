// Derivaciones puras de solo lectura sobre los arrays del almacén (spec §5).
// Todo lo mensual filtra por `movimiento.mes`, nunca por `fecha`.
import { compararMes, sumarMeses } from './fechas'
import type { Fecha, Mes } from './fechas'
import type { Categoria, Deuda, Fijo, Meta, Movimiento, Pago, Tarjeta } from './tipos'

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

// Para presupuestos: SÍ incluye items de tarjeta (pendientes o pagados) y excluye los pagos de
// tarjeta (`liquidaTarjeta`), que solo mueven la plata. Una clave por categoría; ids desconocidos se ignoran.
export function gastadoPorCategoria(
  movs: Movimiento[],
  mes: Mes,
  categorias: Categoria[],
): Record<string, number> {
  const total: Record<string, number> = {}
  for (const c of categorias) total[c.id] = 0
  for (const m of movimientosDelMes(movs, mes)) {
    if (
      m.tipo === 'gasto' &&
      m.liquidaTarjeta === null &&
      m.categoriaId !== null &&
      Object.prototype.hasOwnProperty.call(total, m.categoriaId)
    ) {
      total[m.categoriaId] = (total[m.categoriaId] ?? 0) + m.monto
    }
  }
  return total
}

// Compras con tarjeta aún sin pagar (`pagadoCon === null`) del mes, por categoría.
export function pendienteTarjetaPorCategoria(
  movs: Movimiento[],
  mes: Mes,
  categorias: Categoria[],
): Record<string, number> {
  const total: Record<string, number> = {}
  for (const c of categorias) total[c.id] = 0
  for (const m of movimientosDelMes(movs, mes)) {
    if (
      esItemTarjeta(m) &&
      m.pagadoCon === null &&
      m.categoriaId !== null &&
      Object.prototype.hasOwnProperty.call(total, m.categoriaId)
    ) {
      total[m.categoriaId] = (total[m.categoriaId] ?? 0) + m.monto
    }
  }
  return total
}

// Porcentaje usado de una categoría; sin presupuesto todo en cero.
export function estadoCategoria(
  cat: Categoria,
  gastado: number,
): { pct: number; alerta: boolean; excedido: boolean; sobre: number } {
  const presupuesto = cat.presupuesto
  if (presupuesto === null || presupuesto <= 0) {
    return { pct: 0, alerta: false, excedido: false, sobre: 0 }
  }
  const pct = Math.round((gastado / presupuesto) * 100)
  return { pct, alerta: pct >= 80, excedido: pct >= 100, sobre: Math.max(0, gastado - presupuesto) }
}

// Suma de lo gastado por encima del presupuesto y categorías excedidas (por orden).
export function resumenSobrePresupuesto(
  categorias: Categoria[],
  gastado: Record<string, number>,
): { total: number; excedidas: Categoria[] } {
  let total = 0
  const excedidas: Categoria[] = []
  for (const c of [...categorias].sort((a, b) => a.orden - b.orden)) {
    if (c.presupuesto === null) continue
    const { sobre } = estadoCategoria(c, gastado[c.id] ?? 0)
    if (sobre > 0) {
      total += sobre
      excedidas.push(c)
    }
  }
  return { total, excedidas }
}

export interface ColumnaGrafica {
  categoria: Categoria | null
  etiqueta: string
  icono: string
  gastado: number
  // Parte de `gastado` en compras con tarjeta sin pagar; `alturaPendiente` es su fracción del agua.
  pendiente: number
  alturaPendiente: number
  presupuesto: number | null
  pct: number
  alturaTarro: number
  alturaAgua: number
  alerta: boolean
  excedido: boolean
  tocable: boolean
}

const redondear2 = (n: number): number => Math.round(n * 100) / 100

const fraccionPendiente = (pendiente: number, gastado: number): number =>
  gastado > 0 ? redondear2(Math.min(1, pendiente / gastado)) : 0

// Columnas de la gráfica de tarros: presupuestadas primero, luego (opcional) las que solo gastaron.
export function datosGrafica(
  categorias: Categoria[],
  gastado: Record<string, number>,
  opciones: {
    incluirSinPresupuesto: boolean
    maxColumnas?: number
    pendiente?: Record<string, number>
  },
): ColumnaGrafica[] {
  const maxColumnas = opciones.maxColumnas ?? 8
  const pendienteDe = opciones.pendiente ?? {}
  const ordenadas = [...categorias].sort((a, b) => a.orden - b.orden)
  const tienePresupuesto = (c: Categoria): boolean => c.presupuesto !== null && c.presupuesto > 0
  const con = ordenadas.filter(tienePresupuesto)
  const sin = opciones.incluirSinPresupuesto
    ? ordenadas.filter((c) => !tienePresupuesto(c) && (gastado[c.id] ?? 0) > 0)
    : []

  const valores = [...con.map((c) => c.presupuesto ?? 0), ...sin.map((c) => gastado[c.id] ?? 0)]
  const mayor = Math.max(0, ...valores)
  const maxValor = mayor > 0 ? mayor : 1

  const columnasCon: ColumnaGrafica[] = con.map((c) => {
    const g = gastado[c.id] ?? 0
    const p = pendienteDe[c.id] ?? 0
    const presupuesto = c.presupuesto ?? 0
    const e = estadoCategoria(c, g)
    return {
      categoria: c,
      etiqueta: c.nombre,
      icono: c.icono,
      gastado: g,
      pendiente: p,
      alturaPendiente: fraccionPendiente(p, g),
      presupuesto,
      pct: e.pct,
      alturaTarro: redondear2(Math.max(0.4, presupuesto / maxValor)),
      alturaAgua: redondear2(Math.min(1, g / presupuesto)),
      alerta: e.alerta,
      excedido: e.excedido,
      tocable: true,
    }
  })
  const columnaSin = (c: Categoria): ColumnaGrafica => {
    const g = gastado[c.id] ?? 0
    const p = pendienteDe[c.id] ?? 0
    return {
      categoria: c,
      etiqueta: c.nombre,
      icono: c.icono,
      gastado: g,
      pendiente: p,
      alturaPendiente: fraccionPendiente(p, g),
      presupuesto: null,
      pct: 0,
      alturaTarro: redondear2(Math.max(0.25, g / maxValor)),
      alturaAgua: 1,
      alerta: false,
      excedido: false,
      tocable: true,
    }
  }

  if (columnasCon.length + sin.length <= maxColumnas) {
    return [...columnasCon, ...sin.map(columnaSin)]
  }
  // Las presupuestadas nunca se agrupan; si ya llenan el tope, todo lo sin presupuesto va a "Otras" (+1 columna).
  if (sin.length === 0) return columnasCon

  // Se conservan las de mayor gasto y el resto se junta en una columna "Otras" al final.
  const caben = Math.max(0, maxColumnas - columnasCon.length - 1)
  const porGasto = [...sin].sort(
    (a, b) => (gastado[b.id] ?? 0) - (gastado[a.id] ?? 0) || a.orden - b.orden,
  )
  const quedan = new Set(porGasto.slice(0, caben).map((c) => c.id))
  const agrupadas = porGasto.slice(caben)
  const suma = agrupadas.reduce((s, c) => s + (gastado[c.id] ?? 0), 0)
  const pendienteOtras = agrupadas.reduce((s, c) => s + (pendienteDe[c.id] ?? 0), 0)
  const otras: ColumnaGrafica = {
    categoria: null,
    etiqueta: 'Otras',
    icono: 'receipt',
    gastado: suma,
    pendiente: pendienteOtras,
    alturaPendiente: fraccionPendiente(pendienteOtras, suma),
    presupuesto: null,
    pct: 0,
    alturaTarro: redondear2(Math.min(1, Math.max(0.25, suma / maxValor))),
    alturaAgua: 1,
    alerta: false,
    excedido: false,
    tocable: false,
  }
  return [...columnasCon, ...sin.filter((c) => quedan.has(c.id)).map(columnaSin), otras]
}

// Total de compras con tarjeta sin pagar en las columnas visibles de la gráfica.
export function resumenPendienteTarjeta(columnas: ColumnaGrafica[]): number {
  return columnas.reduce((s, c) => s + c.pendiente, 0)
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
