import { describe, expect, it } from 'vitest'
import { categoriasIniciales } from './categorias'
import {
  agruparPorFecha,
  cuotasDeudaDelMes,
  esItemTarjeta,
  fijoAplicaEn,
  fijosAtrasados,
  fijosDelMes,
  datosGrafica,
  estadoCategoria,
  gastadoPorCategoria,
  resumenSobrePresupuesto,
  itemsTarjetaDelMes,
  esMesAntiguo,
  gastadoPorCategoriaYMetodo,
  tarjetasConCompras,
  tarjetasSinPagar,
  tarjetasSinPagarPorCategoria,
  montoActualMeta,
  movimientosDelMes,
  pagoDe,
  saldoDeuda,
  totalesMes,
} from './selectores'
import type { Categoria, Deuda, Fijo, Meta, Movimiento, PagoTarjeta, Tarjeta } from './tipos'

let n = 0
function mov(p: Partial<Movimiento> = {}): Movimiento {
  n += 1
  return {
    id: `m${n}`,
    tipo: 'gasto',
    monto: 1000,
    categoriaId: 'varios',
    descripcion: '',
    fecha: '2026-11-10',
    mes: '2026-11',
    metodoPago: 'efectivo',
    tarjetaId: null,
    pagadoCon: null,
    liquidaTarjeta: null,
    abonoCapital: null,
    tipoIngreso: null,
    fuente: null,
    fijoId: null,
    deudaId: null,
    metaId: null,
    creadoEn: '2026-11-10T10:00:00.000Z',
    ...p,
  }
}

function fijo(p: Partial<Fijo> = {}): Fijo {
  return {
    id: 'f1',
    nombre: 'Arriendo',
    monto: 1000000,
    categoriaId: 'casa',
    origen: 'manual',
    deudaId: null,
    desde: '2026-10',
    hasta: null,
    pagos: [],
    automatico: false,
    dia: null,
    automaticoDesde: null,
    omitidos: [],
    ...p,
  }
}

const t1: Tarjeta = { id: 't1', nombre: 'Visa' }
const t2: Tarjeta = { id: 't2', nombre: 'Amex' }

describe('movimientosDelMes / totalesMes', () => {
  it('filtra por mes, nunca por fecha', () => {
    const m = mov({ fecha: '2026-11-02', mes: '2026-10', monto: 5000 })
    expect(movimientosDelMes([m], '2026-11')).toEqual([])
    expect(movimientosDelMes([m], '2026-10')).toEqual([m])
    expect(totalesMes([m], '2026-11', '2026-12')).toEqual({ ingresos: 0, gastos: 0, saldo: 0 })
    expect(totalesMes([m], '2026-10', '2026-12').gastos).toBe(5000)
  })

  it('suma ingresos y gastos y calcula saldo', () => {
    const movs = [
      mov({ tipo: 'ingreso', categoriaId: null, monto: 3000000 }),
      mov({ monto: 200000 }),
    ]
    expect(totalesMes(movs, '2026-11', '2026-12')).toEqual({
      ingresos: 3000000,
      gastos: 200000,
      saldo: 2800000,
    })
  })

  it('esItemTarjeta', () => {
    expect(esItemTarjeta(mov({ metodoPago: 'tc' }))).toBe(true)
    expect(esItemTarjeta(mov())).toBe(false)
    expect(esItemTarjeta(mov({ tipo: 'ingreso', categoriaId: null, metodoPago: 'tc' }))).toBe(false)
  })

  it('excluye gastos tc (pendientes o pagados) pero incluye el pago de tarjeta', () => {
    const movs = [
      mov({ metodoPago: 'tc', tarjetaId: 't1', monto: 28000 }),
      mov({ metodoPago: 'tc', tarjetaId: 't1', monto: 90000, pagadoCon: 'p1' }),
      mov({
        id: 'p1',
        categoriaId: 'deuda',
        monto: 118000,
        tarjetaId: 't1',
        liquidaTarjeta: '2026-11',
      }),
    ]
    expect(totalesMes(movs, '2026-11', '2026-12').gastos).toBe(118000)
    expect(gastadoPorCategoria(movs, '2026-11', categoriasIniciales())).toEqual({
      varios: 118000,
      casa: 0,
      ahorro: 0,
      deuda: 0, // v2.1.1: el pago de tarjeta no cuenta en presupuestos
    })
  })

  it('gastadoPorCategoria devuelve una clave por categoría en 0 y solo cuenta gastos', () => {
    const movs = [mov({ tipo: 'ingreso', categoriaId: null, monto: 9000 })]
    expect(gastadoPorCategoria(movs, '2026-11', categoriasIniciales())).toEqual({
      varios: 0,
      casa: 0,
      ahorro: 0,
      deuda: 0,
    })
  })
})

describe('itemsTarjetaDelMes', () => {
  it('agrupa por tarjeta, separa pendientes/pagados y enlaza el pago', () => {
    const pendiente = mov({ metodoPago: 'tc', tarjetaId: 't1', monto: 28000 })
    const pagado = mov({ metodoPago: 'tc', tarjetaId: 't1', monto: 90000, pagadoCon: 'p1' })
    const pago = mov({
      id: 'p1',
      categoriaId: 'deuda',
      monto: 90000,
      tarjetaId: 't1',
      liquidaTarjeta: '2026-11',
    })
    const otraTarjeta = mov({ metodoPago: 'tc', tarjetaId: 't2', monto: 5000 })
    const sinTarjeta = mov({ metodoPago: 'tc', tarjetaId: null, monto: 7000 })
    const grupos = itemsTarjetaDelMes(
      [sinTarjeta, pendiente, pagado, pago, otraTarjeta],
      [t1, t2],
      '2026-11',
      [],
    )
    expect(grupos.map((g) => g.tarjeta?.id ?? null)).toEqual(['t2', 't1', null])
    const g1 = grupos[1]!
    expect(g1.pendientes).toEqual([pendiente])
    expect(g1.pagados).toEqual([pagado])
    expect(g1.totalPendiente).toBe(28000)
    expect(g1.totalPagado).toBe(90000)
    expect(g1.pago).toEqual(pago)
    expect(grupos[0]!.pago).toBeNull()
    expect(grupos[2]!.totalPendiente).toBe(7000)
  })
})

describe('saldoDeuda', () => {
  const deuda: Deuda = {
    id: 'd1',
    nombre: 'Banco',
    tipo: 'bancario',
    saldoTotal: 1000000,
    saldoRegistrado: 1000000,
    saldoRegistradoEn: '2026-11-01T00:00:00.000Z',
    tasaInteres: 2,
    cuotaMensual: 100000,
    cuotaManejo: 0,
    fechaInicio: '2026-01-01',
    notas: '',
  }
  it('resta solo cuotas posteriores al registro', () => {
    const movs = [
      mov({ deudaId: 'd1', monto: 100000, creadoEn: '2026-11-05T10:00:00.000Z' }),
      mov({ deudaId: 'd1', monto: 100000, creadoEn: '2026-10-20T10:00:00.000Z' }),
      mov({ deudaId: 'otra', monto: 100000, creadoEn: '2026-11-05T10:00:00.000Z' }),
    ]
    expect(saldoDeuda(deuda, movs)).toBe(900000)
  })
  it('nunca es negativo', () => {
    const movs = [mov({ deudaId: 'd1', monto: 5000000, creadoEn: '2026-11-05T10:00:00.000Z' })]
    expect(saldoDeuda(deuda, movs)).toBe(0)
  })
  it('usa abonoCapital cuando existe', () => {
    const movs = [
      mov({
        deudaId: 'd1',
        monto: 482000,
        abonoCapital: 450000,
        creadoEn: '2026-11-05T10:00:00.000Z',
      }),
    ]
    expect(saldoDeuda(deuda, movs)).toBe(550000)
  })
})

describe('montoActualMeta', () => {
  it('suma montoInicial más aportes', () => {
    const meta: Meta = {
      id: 'g1',
      nombre: 'Viaje',
      icono: 'plane',
      montoObjetivo: 5000000,
      montoInicial: 200000,
      frecuenciaAhorro: 'mensual',
      aporteMensual: 100000,
      fechaLimite: null,
      prioridad: 1,
    }
    const movs = [
      mov({ metaId: 'g1', monto: 100000 }),
      mov({ metaId: 'g1', monto: 50000, mes: '2026-10' }),
      mov({ metaId: 'g2', monto: 70000 }),
    ]
    expect(montoActualMeta(meta, movs)).toBe(350000)
  })
})

describe('fijos', () => {
  it('fijoAplicaEn respeta desde y hasta', () => {
    const f = fijo({ desde: '2026-10', hasta: '2026-11' })
    expect(fijoAplicaEn(f, '2026-09')).toBe(false)
    expect(fijoAplicaEn(f, '2026-10')).toBe(true)
    expect(fijoAplicaEn(f, '2026-11')).toBe(true)
    expect(fijoAplicaEn(f, '2026-12')).toBe(false)
    expect(fijoAplicaEn(fijo({ hasta: null }), '2030-01')).toBe(true)
  })

  it('fijosDelMes separa pendientes y pagados solo entre los que aplican', () => {
    const acotado = fijo({ id: 'a', desde: '2026-10', hasta: '2026-11' })
    const pagado = fijo({
      id: 'b',
      pagos: [{ mes: '2026-11', movimientoId: 'x', fecha: '2026-11-03', automatico: false }],
    })
    const futuro = fijo({ id: 'c', desde: '2026-12' })
    const r = fijosDelMes([acotado, pagado, futuro], '2026-11')
    expect(r.pendientes.map((f) => f.id)).toEqual(['a'])
    expect(r.pagados.map((f) => f.id)).toEqual(['b'])
    expect(fijosDelMes([acotado], '2026-12')).toEqual({ pendientes: [], pagados: [] })
    expect(fijosDelMes([acotado], '2026-09')).toEqual({ pendientes: [], pagados: [] })
    expect(fijosDelMes([acotado], '2026-10').pendientes).toHaveLength(1)
  })

  it('pagoDe devuelve el pago del mes', () => {
    const pago = { mes: '2026-11', movimientoId: 'x', fecha: '2026-11-03', automatico: false }
    expect(pagoDe(fijo({ pagos: [pago] }), '2026-11')).toEqual(pago)
    expect(pagoDe(fijo({ pagos: [pago] }), '2026-10')).toBeUndefined()
  })

  it('fijosAtrasados lista meses pasados sin pago, del más viejo al más nuevo', () => {
    const f = fijo({
      desde: '2026-09',
      pagos: [{ mes: '2026-10', movimientoId: 'x', fecha: '2026-10-03', automatico: false }],
    })
    expect(fijosAtrasados([f], '2026-11')).toEqual([{ fijo: f, mes: '2026-09' }])
    const g = fijo({ id: 'g', desde: '2026-08', hasta: '2026-09' })
    expect(fijosAtrasados([g], '2026-11').map((a) => a.mes)).toEqual(['2026-08', '2026-09'])
    expect(fijosAtrasados([fijo({ desde: '2026-11' })], '2026-11')).toEqual([])
  })
})

describe('cuotasDeudaDelMes', () => {
  const deudaVigente = fijo({ id: 'v', origen: 'deuda', deudaId: 'd1', monto: 420_000 })
  const manual = fijo({ id: 'm', origen: 'manual', monto: 1_000_000 })

  it('suma solo fijos de deuda vigentes en el mes', () => {
    expect(cuotasDeudaDelMes([deudaVigente, manual], '2026-11')).toBe(420_000)
  })

  it('excluye un fijo de deuda terminado (hasta) antes del mes', () => {
    const terminado = fijo({
      id: 't',
      origen: 'deuda',
      deudaId: 'd2',
      monto: 300_000,
      hasta: '2026-10',
    })
    expect(cuotasDeudaDelMes([deudaVigente, terminado], '2026-11')).toBe(420_000)
    expect(cuotasDeudaDelMes([deudaVigente, terminado], '2026-10')).toBe(720_000)
  })

  it('excluye un fijo de deuda que empieza después del mes', () => {
    const futuro = fijo({
      id: 'f',
      origen: 'deuda',
      deudaId: 'd3',
      monto: 50_000,
      desde: '2026-12',
    })
    expect(cuotasDeudaDelMes([deudaVigente, futuro], '2026-11')).toBe(420_000)
    expect(cuotasDeudaDelMes([futuro], '2026-12')).toBe(50_000)
  })
})

describe('agruparPorFecha', () => {
  it('agrupa desc por fecha y desc por creadoEn dentro del grupo', () => {
    const a = mov({ fecha: '2026-11-10', creadoEn: '2026-11-10T08:00:00.000Z' })
    const b = mov({ fecha: '2026-11-10', creadoEn: '2026-11-10T18:00:00.000Z' })
    const c = mov({ fecha: '2026-11-12', creadoEn: '2026-11-12T09:00:00.000Z' })
    const r = agruparPorFecha([a, c, b])
    expect(r.map((g) => g.fecha)).toEqual(['2026-11-12', '2026-11-10'])
    expect(r[1]!.movimientos).toEqual([b, a])
  })
})

describe('gastadoPorCategoria con categorías', () => {
  it('ignora ids desconocidos y no muta la entrada', () => {
    const movs = [
      mov({ categoriaId: 'zzz', monto: 5000 }),
      mov({ categoriaId: 'casa', monto: 7000 }),
    ]
    const copia = JSON.stringify(movs)
    expect(gastadoPorCategoria(movs, '2026-11', categoriasIniciales())).toEqual({
      varios: 0,
      casa: 7000,
      ahorro: 0,
      deuda: 0,
    })
    expect(JSON.stringify(movs)).toBe(copia)
  })
})

function cat(
  id: string,
  orden: number,
  presupuesto: number | null,
  p: Partial<Categoria> = {},
): Categoria {
  return {
    id,
    nombre: id,
    icono: 'receipt',
    color: 'gris',
    presupuesto,
    avisos: [80, 100],
    sistema: null,
    orden,
    ...p,
  }
}

describe('estadoCategoria', () => {
  const c = cat('comida', 0, 700000)
  it('excedida', () =>
    expect(estadoCategoria(c, 812000)).toEqual({
      pct: 116,
      alerta: true,
      excedido: true,
      sobre: 112000,
    }))
  it('en alerta sin exceder', () =>
    expect(estadoCategoria(c, 560000)).toEqual({
      pct: 80,
      alerta: true,
      excedido: false,
      sobre: 0,
    }))
  it('sin presupuesto: ceros', () =>
    expect(estadoCategoria(cat('x', 0, null), 5000)).toEqual({
      pct: 0,
      alerta: false,
      excedido: false,
      sobre: 0,
    }))
})

describe('resumenSobrePresupuesto', () => {
  it('suma lo excedido y lista las categorías en orden', () => {
    const cs = [cat('b', 1, 100000), cat('a', 0, 200000), cat('c', 2, 500000), cat('d', 3, null)]
    const r = resumenSobrePresupuesto(cs, { a: 250000, b: 130000, c: 100000, d: 999 })
    expect(r.total).toBe(80000)
    expect(r.excedidas.map((x) => x.id)).toEqual(['a', 'b'])
  })
})

describe('datosGrafica', () => {
  const pres = [cat('a', 0, 700000), cat('b', 1, 2000000), cat('c', 2, 200000), cat('d', 3, 300000)]
  const gast = { a: 812000, b: 1160000, c: 184000, d: 105000 }

  it('escala tarros y agua con mínimo 0.4', () => {
    const cols = datosGrafica(pres, gast, { incluirSinPresupuesto: false })
    expect(cols.map((c) => c.alturaTarro)).toEqual([0.4, 1, 0.4, 0.4])
    expect(cols.map((c) => c.alturaAgua)).toEqual([1, 0.58, 0.92, 0.35])
    expect(cols.every((c) => c.tocable)).toBe(true)
    expect(cols[0]).toMatchObject({ pct: 116, alerta: true, excedido: true, presupuesto: 700000 })
  })

  it('6 sin presupuesto con 4 presupuestadas: 8 columnas y la última es Otras', () => {
    const sin = ['e', 'f', 'g', 'h', 'i', 'j'].map((id, i) => cat(id, 4 + i, null))
    const g = { ...gast, e: 60000, f: 50000, g: 40000, h: 30000, i: 20000, j: 10000 }
    const cols = datosGrafica([...pres, ...sin], g, { incluirSinPresupuesto: true })
    expect(cols).toHaveLength(8)
    const otras = cols[7]
    expect(otras).toMatchObject({
      categoria: null,
      etiqueta: 'Otras',
      icono: 'receipt',
      tocable: false,
      alturaAgua: 1,
      pct: 0,
      presupuesto: null,
    })
    expect(otras?.gastado).toBe(30000 + 20000 + 10000)
    expect(cols.slice(4).map((c) => c.categoria?.id)).toEqual(['e', 'f', 'g', undefined])
    expect(cols[4]).toMatchObject({ alturaAgua: 1, tocable: true, pct: 0 })
  })

  it('7 presupuestadas: 7 columnas, ninguna agrupada (y nunca se colapsan)', () => {
    const siete = Array.from({ length: 7 }, (_, i) => cat(`p${i}`, i, 100000))
    const sin = cat('x', 9, null)
    const cols = datosGrafica([...siete, sin], { x: 5000 }, { incluirSinPresupuesto: true })
    expect(cols).toHaveLength(8)
    expect(cols.some((c) => c.etiqueta === 'Otras')).toBe(false)
    expect(datosGrafica(siete, {}, { incluirSinPresupuesto: false })).toHaveLength(7)
    const nueve = Array.from({ length: 9 }, (_, i) => cat(`q${i}`, i, 100000))
    expect(datosGrafica(nueve, {}, { incluirSinPresupuesto: true })).toHaveLength(9)
  })

  it('omite sin presupuesto cuando no se piden o no tienen gasto, y no muta', () => {
    const cs = [cat('a', 0, 100000), cat('x', 1, null), cat('y', 2, null)]
    const copia = JSON.stringify(cs)
    expect(datosGrafica(cs, { a: 1, x: 9, y: 0 }, { incluirSinPresupuesto: false })).toHaveLength(1)
    const cols = datosGrafica(cs, { a: 1, x: 9, y: 0 }, { incluirSinPresupuesto: true })
    expect(cols.map((c) => c.categoria?.id)).toEqual(['a', 'x'])
    expect(cols[1]?.alturaTarro).toBe(0.25)
    expect(JSON.stringify(cs)).toBe(copia)
  })
})

describe('datosGrafica con presupuestadas que llenan el tope', () => {
  const ocho = Array.from({ length: 8 }, (_, i) => cat(`p${i}`, i, 100000))
  it('8 presupuestadas + 2 sin presupuesto: 9 columnas, Otras suma todo', () => {
    const cs = [...ocho, cat('x', 8, null), cat('y', 9, null)]
    const cols = datosGrafica(
      cs,
      { x: 50000, y: 30000 },
      { incluirSinPresupuesto: true, maxColumnas: 8 },
    )
    expect(cols).toHaveLength(9)
    expect(cols[8]?.alturaTarro).toBe(0.8)
    expect(cols[8]).toMatchObject({
      categoria: null,
      etiqueta: 'Otras',
      gastado: 80000,
      tocable: false,
      alturaAgua: 1,
    })
  })
  it('8 presupuestadas sin gasto sin presupuesto: 8 columnas', () => {
    const cols = datosGrafica(ocho, {}, { incluirSinPresupuesto: true, maxColumnas: 8 })
    expect(cols).toHaveLength(8)
  })
})

describe('datosGrafica: altura de Otras', () => {
  it('10 sin presupuesto de 100 cada una: Otras recortada a 1 con 300', () => {
    const cs = Array.from({ length: 10 }, (_, i) => cat(`u${i}`, i, null))
    const g = Object.fromEntries(cs.map((c) => [c.id, 100]))
    const cols = datosGrafica(cs, g, { incluirSinPresupuesto: true, maxColumnas: 8 })
    expect(cols).toHaveLength(8)
    expect(cols[7]).toMatchObject({ etiqueta: 'Otras', gastado: 300, alturaTarro: 1 })
  })
})

describe('v2.1.1: pago de tarjeta fuera de presupuestos', () => {
  it('el pago de tarjeta no cuenta en deuda; las compras con tarjeta sí cuentan', () => {
    const movs = [
      mov({ categoriaId: 'deuda', monto: 500000, liquidaTarjeta: '2026-11', tarjetaId: 't1' }),
      mov({ categoriaId: 'deuda', monto: 80000 }),
      mov({ categoriaId: 'varios', metodoPago: 'tc', tarjetaId: 't1', monto: 30000 }),
      mov({ categoriaId: 'varios', metodoPago: 'tc', tarjetaId: 't1', monto: 20000, pagadoCon: 'x' }),
    ]
    const g = gastadoPorCategoria(movs, '2026-11', categoriasIniciales())
    expect(g.deuda).toBe(80000)
    expect(g.varios).toBe(50000)
  })
})

describe('totalesMes por régimen (corte 2026-12)', () => {
  const movs = [
    mov({ mes: '2026-11', monto: 100, metodoPago: 'tc', tarjetaId: 't1' }),
    mov({ mes: '2026-11', monto: 50 }),
    mov({ mes: '2026-12', fecha: '2026-12-03', monto: 300, metodoPago: 'tc', tarjetaId: 't1' }),
    mov({ mes: '2026-12', fecha: '2026-12-03', monto: 20 }),
    mov({ mes: '2026-12', fecha: '2026-12-10', monto: 100, categoriaId: 'deuda' }),
    mov({ mes: '2026-12', fecha: '2026-12-01', tipo: 'ingreso', categoriaId: null, monto: 1000 }),
  ]
  it('noviembre (antiguo): excluye la compra con tarjeta', () => {
    expect(totalesMes(movs, '2026-11', '2026-12').gastos).toBe(50)
  })
  it('diciembre (nuevo): suma todos los gastos, compras con tarjeta incluidas', () => {
    expect(totalesMes(movs, '2026-12', '2026-12')).toEqual({ ingresos: 1000, gastos: 420, saldo: 580 })
  })
  it('esMesAntiguo', () => {
    expect(esMesAntiguo('2026-12', '2026-11')).toBe(true)
    expect(esMesAntiguo('2026-12', '2026-12')).toBe(false)
    expect(esMesAntiguo('2026-12', '2027-01')).toBe(false)
  })
})

describe('gastadoPorCategoriaYMetodo', () => {
  it('parte efectivo/tarjeta por categoría, excluye pagos antiguos e ignora ingresos', () => {
    const movs = [
      mov({ categoriaId: 'varios', monto: 50 }),
      mov({ categoriaId: 'varios', monto: 100, metodoPago: 'tc', tarjetaId: 't1' }),
      mov({ categoriaId: 'deuda', monto: 500, tarjetaId: 't1', liquidaTarjeta: '2026-10' }),
      mov({ tipo: 'ingreso', categoriaId: null, monto: 9000 }),
      mov({ categoriaId: 'varios', monto: 7, mes: '2026-10' }),
    ]
    const cats = categoriasIniciales()
    const r = gastadoPorCategoriaYMetodo(movs, '2026-11', cats)
    expect(r.varios).toEqual({ efectivo: 50, tarjeta: 100 })
    expect(r.deuda).toEqual({ efectivo: 0, tarjeta: 0 })
    expect(Object.keys(r).sort()).toEqual(cats.map((c) => c.id).sort())
    const total = gastadoPorCategoria(movs, '2026-11', cats)
    for (const c of cats) expect(r[c.id]!.efectivo + r[c.id]!.tarjeta).toBe(total[c.id])
  })
})

describe('tarjetas del mes', () => {
  const t3: Tarjeta = { id: 't3', nombre: 'Amex' }
  const visa: Tarjeta = { id: 't1', nombre: 'Visa' }
  const master: Tarjeta = { id: 't2', nombre: 'Master' }
  const tarjetas = [visa, master, t3]
  const compra = (p: Partial<Movimiento>) => mov({ metodoPago: 'tc', ...p })
  const movs = [
    compra({ tarjetaId: 't1', categoriaId: 'varios' }),
    compra({ tarjetaId: 't2', categoriaId: 'casa', pagadoCon: 'v1' }),
    compra({ tarjetaId: null, categoriaId: 'ahorro' }),
    compra({ tarjetaId: 'borrada', categoriaId: 'deuda' }),
  ]
  it('tarjetasConCompras: en el orden de tarjetas', () => {
    expect(tarjetasConCompras(movs, tarjetas, '2026-11')).toEqual([visa, master])
  })
  it('tarjetasSinPagar: ignora tarjetaId null o desconocido', () => {
    expect(tarjetasSinPagar(movs, tarjetas, '2026-11')).toEqual([visa])
  })
  it('tarjetasSinPagarPorCategoria', () => {
    expect(tarjetasSinPagarPorCategoria(movs, tarjetas, '2026-11', categoriasIniciales())).toEqual({
      varios: [visa],
      casa: [],
      ahorro: [],
      deuda: [],
    })
  })
  it('sin compras con tarjeta: [] en las tres', () => {
    const solo = [mov()]
    expect(tarjetasConCompras(solo, tarjetas, '2026-11')).toEqual([])
    expect(tarjetasSinPagar(solo, tarjetas, '2026-11')).toEqual([])
    expect(
      Object.values(tarjetasSinPagarPorCategoria(solo, tarjetas, '2026-11', categoriasIniciales())),
    ).toEqual([[], [], [], []])
  })
})

describe('itemsTarjetaDelMes con pagosTarjeta', () => {
  it('pagos del grupo: solo los de esa tarjeta y mes, en el orden del array; "Sin tarjeta" no tiene pagos', () => {
    const movs = [
      mov({ metodoPago: 'tc', tarjetaId: 't1' }),
      mov({ metodoPago: 'tc', tarjetaId: null }),
    ]
    const p1: PagoTarjeta = { id: 'a', tarjetaId: 't1', mes: '2026-11', fecha: '2026-11-20' }
    const p2: PagoTarjeta = { id: 'b', tarjetaId: 't2', mes: '2026-11', fecha: '2026-11-21' }
    const p3: PagoTarjeta = { id: 'c', tarjetaId: 't1', mes: '2026-10', fecha: '2026-10-21' }
    const p4: PagoTarjeta = { id: 'd', tarjetaId: 't1', mes: '2026-11', fecha: '2026-11-25' }
    const grupos = itemsTarjetaDelMes(movs, [t1, t2], '2026-11', [p1, p2, p3, p4])
    const visa = grupos.find((g) => g.tarjeta?.id === 't1')!
    const sin = grupos.find((g) => g.tarjeta === null)!
    expect(visa.pagos).toEqual([p1, p4])
    expect(sin.pagos).toEqual([])
  })
})
