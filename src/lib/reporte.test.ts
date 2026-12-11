import { describe, expect, it } from 'vitest'
import { generarReporte, generarTextoReporte } from './reporte'
import { almacenVacio } from './tipos'
import type { Almacen, Deuda, Fijo, Meta, Movimiento } from './tipos'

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

const deuda: Deuda = {
  id: 'd1',
  nombre: 'Banco',
  tipo: 'bancario',
  saldoTotal: 5_000_000,
  saldoRegistrado: 5_000_000,
  saldoRegistradoEn: '2026-01-01T00:00:00.000Z',
  tasaInteres: 1.5,
  cuotaMensual: 400_000,
  cuotaManejo: 20_000,
  fechaInicio: '2026-01-01',
  notas: '',
}

function fijoDeuda(p: Partial<Fijo> = {}): Fijo {
  return {
    id: 'fd1',
    nombre: 'Banco',
    monto: 420_000,
    categoriaId: 'deuda',
    origen: 'deuda',
    deudaId: 'd1',
    desde: '2026-01',
    hasta: null,
    pagos: [],
    automatico: false,
    dia: null,
    automaticoDesde: null,
    omitidos: [],
    ...p,
  }
}

const meta: Meta = {
  id: 'meta1',
  nombre: 'Fondo de emergencia',
  icono: 'shield',
  montoObjetivo: 1_000_000,
  montoInicial: 100_000,
  frecuenciaAhorro: 'mensual',
  aporteMensual: 100_000,
  fechaLimite: null,
  prioridad: 1,
}

function almacen(): Almacen {
  const a = almacenVacio()
  a.corteTarjeta = '2026-12'
  a.deudas = [deuda]
  a.fijos = [fijoDeuda()]
  a.metas = [meta]
  a.categorias = a.categorias.map((c) => (c.id === 'varios' ? { ...c, presupuesto: 100_000 } : c))
  a.movimientos = [
    mov({ tipo: 'ingreso', monto: 3_000_000, categoriaId: null, tipoIngreso: 'fijo' }),
    mov({ monto: 80_000, categoriaId: 'varios' }),
    mov({ monto: 30_000, categoriaId: 'casa', mes: '2026-10', fecha: '2026-10-05' }),
    mov({ monto: 50_000, categoriaId: 'varios', metodoPago: 'tc', tarjetaId: 't1' }),
    mov({
      monto: 70_000,
      categoriaId: 'varios',
      metodoPago: 'tc',
      tarjetaId: 't1',
      pagadoCon: 'pago1',
    }),
    mov({
      monto: 420_000,
      categoriaId: 'deuda',
      deudaId: 'd1',
      abonoCapital: 400_000,
      // fecha de otro mes: el reporte filtra por `mes`, no por `fecha`
      fecha: '2026-12-01',
      creadoEn: '2026-11-10T11:00:00.000Z',
    }),
    mov({ monto: 100_000, categoriaId: 'ahorro', metaId: 'meta1' }),
  ]
  return a
}

describe('generarReporte', () => {
  const r = generarReporte(almacen(), '2026-11')

  it('totales del mes (sin items tc en gastos)', () => {
    expect(r.mes).toBe('2026-11')
    expect(r.ingresos).toBe(3_000_000)
    expect(r.gastos).toBe(80_000 + 420_000 + 100_000)
    expect(r.saldo).toBe(r.ingresos - r.gastos)
  })

  it('gastosPorCategoria tiene las cuatro claves e incluye items de tarjeta', () => {
    expect(Object.keys(r.gastosPorCategoria).sort()).toEqual(['ahorro', 'casa', 'deuda', 'varios'])
    expect(r.gastosPorCategoria.varios).toBe(80_000 + 50_000 + 70_000)
    expect(r.gastosPorCategoria.casa).toBe(0)
  })

  it('servicioDeuda suma la cuota tildada del mes (filtra por mes, no por fecha)', () => {
    expect(r.servicioDeuda).toBe(420_000)
  })

  it('comprasTarjeta: Σ gastosPorCategoria − comprasTarjeta + pagosTarjeta === gastos', () => {
    expect(r.comprasTarjeta).toBe(120_000)
    const sumaCats = Object.values(r.gastosPorCategoria).reduce((s, v) => s + v, 0)
    expect(sumaCats - r.comprasTarjeta + r.pagosTarjeta).toBe(r.gastos)
  })

  it('cuota tildada de 450.000 con cuotasDeudaMes 482.000: pendiente 32.000, sin doble conteo', () => {
    const a = almacenVacio()
    a.corteTarjeta = '2026-12'
    a.deudas = [{ ...deuda, cuotaMensual: 450_000, cuotaManejo: 32_000 }]
    a.fijos = [fijoDeuda({ monto: 482_000 })]
    a.movimientos = [
      mov({ tipo: 'ingreso', monto: 1_000_000, categoriaId: null, tipoIngreso: 'fijo' }),
      mov({ monto: 450_000, categoriaId: 'deuda', deudaId: 'd1', abonoCapital: 418_000 }),
    ]
    const x = generarReporte(a, '2026-11')
    expect(x.cuotasDeudaMes).toBe(482_000)
    expect(x.cuotasPagadasMes).toBe(450_000)
    expect(x.deudaPendienteMes).toBe(32_000)
    expect(x.saldoNeto).toBe(1_000_000 - 450_000 - 32_000)
  })

  it('cuotasDeudaMes sale de los fijos de deuda vigentes en el mes, no de las cuotas actuales', () => {
    const a = almacenVacio()
    a.corteTarjeta = '2026-12'
    a.deudas = [
      deuda,
      { ...deuda, id: 'd2', nombre: 'Pagada', cuotaMensual: 300_000, cuotaManejo: 0 },
    ]
    a.fijos = [
      fijoDeuda(),
      // deuda pagada: su fijo terminó en octubre
      fijoDeuda({ id: 'fd2', deudaId: 'd2', monto: 300_000, hasta: '2026-10' }),
      // fijo que empieza después del mes del reporte
      fijoDeuda({ id: 'fd3', deudaId: 'd3', monto: 90_000, desde: '2026-12' }),
    ]
    const x = generarReporte(a, '2026-11')
    expect(x.cuotasDeudaMes).toBe(420_000)
    expect(x.deudaPendienteMes).toBe(420_000)
    expect(x.deudas.map((d) => d.cuotaMes)).toEqual([420_000, 0])
    expect(generarReporte(a, '2026-10').cuotasDeudaMes).toBe(720_000)
  })

  it('tarjetaPendiente suma solo items tc con pagadoCon null', () => {
    expect(r.tarjetaPendiente).toBe(50_000)
  })

  it('cuotas, totalDeudas y saldo neto', () => {
    expect(r.cuotasDeudaMes).toBe(420_000)
    expect(r.totalDeudas).toBe(5_000_000 - 400_000)
    expect(r.cuotasPagadasMes).toBe(420_000)
    expect(r.deudaPendienteMes).toBe(0)
    expect(r.saldoNeto).toBe(r.ingresos - r.gastos - r.deudaPendienteMes)
    expect(r.deudas[0]).toMatchObject({ id: 'd1', saldoActual: 4_600_000, cuotaMes: 420_000 })
  })

  it('metas con montoActual derivado y pct', () => {
    expect(r.metas[0]).toMatchObject({ id: 'meta1', montoActual: 200_000, pct: 20 })
  })

  it('presupuestoVsReal solo de categorías con presupuesto', () => {
    expect(r.presupuestoVsReal).toEqual([
      { categoriaId: 'varios', presupuesto: 100_000, gastado: 200_000, pct: 200 },
    ])
  })
})

describe('generarTextoReporte', () => {
  const r = generarReporte(almacen(), '2026-11')
  const texto = generarTextoReporte(r)

  it('empieza con la regla ═ y contiene el nombre del mes', () => {
    expect(texto.startsWith('═'.repeat(34))).toBe(true)
    expect(texto).toContain('Noviembre 2026')
  })

  it('incluye las secciones esperadas', () => {
    for (const s of [
      'INGRESOS',
      'GASTOS',
      'SERVICIO DE DEUDA',
      'TARJETAS PENDIENTES',
      'RESULTADO DEL MES',
      'ESTADO DE DEUDAS',
      'METAS',
      'PRESUPUESTOS',
    ]) {
      expect(texto).toContain(s)
    }
    expect(texto).toContain('Casa')
    expect(texto).toContain('Compras con tarjeta')
    expect(texto).toContain('−$ 120.000')
    expect(texto).toContain('(no salen de caja)')
    expect(texto).toContain('TOTAL GASTOS (caja)')
    expect(texto).toContain('TOTAL PAGADO EN DEUDA')
    expect(texto).toContain('Deuda pendiente de pagar')
    expect(texto).toContain('Fondo de emergencia')
    expect(texto).toContain('20 % completada')
  })

  it('sin emojis ni caracteres fuera del BMP', () => {
    expect(texto).not.toMatch(/[\u{10000}-\u{10FFFF}]/u)
    expect(texto).not.toContain('✅')
    expect(texto).not.toContain('⚠')
  })

  it('marca OK o ATENCIÓN según el saldo neto', () => {
    const malo = generarTextoReporte({ ...r, saldoNeto: -10 })
    expect(malo).toContain('ATENCIÓN')
    const bueno = generarTextoReporte({ ...r, saldoNeto: 10 })
    expect(bueno).toContain(' OK')
    expect(bueno).not.toContain('ATENCIÓN')
  })

  it('omite TARJETAS PENDIENTES y PRESUPUESTOS cuando no aplican', () => {
    const t = generarTextoReporte({ ...r, tarjetaPendiente: 0, presupuestoVsReal: [] })
    expect(t).not.toContain('TARJETAS PENDIENTES')
    expect(t).not.toContain('PRESUPUESTOS')
  })
})

describe('pagos de tarjeta en el reporte (v2.1.1)', () => {
  const a = almacenVacio()
  a.corteTarjeta = '2026-12'
  a.tarjetas = [{ id: 't1', nombre: 'Visa' }]
  a.movimientos = [
    mov({ monto: 20_000 }),
    mov({ monto: 100_000, metodoPago: 'tc', tarjetaId: 't1', pagadoCon: 'pago1' }),
    mov({ monto: 50_000, metodoPago: 'tc', tarjetaId: 't1' }),
    mov({
      id: 'pago1',
      monto: 100_000,
      categoriaId: 'deuda',
      tarjetaId: 't1',
      liquidaTarjeta: '2026-11',
    }),
  ]
  const r = generarReporte(a, '2026-11')

  it('el pago no cuenta en Deuda y va aparte en pagosTarjeta', () => {
    expect(r.gastosPorCategoria.varios).toBe(170_000)
    expect(r.gastosPorCategoria.deuda).toBe(0)
    expect(r.pagosTarjeta).toBe(100_000)
    expect(r.gastos).toBe(120_000)
  })

  it('cuadra: Σ categorías − compras con tarjeta + pagos de tarjeta === gastos (caja)', () => {
    const sumaCats = Object.values(r.gastosPorCategoria).reduce((s, v) => s + v, 0)
    expect(r.comprasTarjeta).toBe(150_000)
    expect(sumaCats - r.comprasTarjeta + r.pagosTarjeta).toBe(r.gastos)
  })

  it('el texto lleva la línea "Pagos de tarjeta" y el total pagado en deuda sin ambigüedad', () => {
    const texto = generarTextoReporte(r)
    expect(texto).toMatch(/Pagos de tarjeta\s+\$ 100\.000/)
    expect(texto).toMatch(/TOTAL PAGADO EN DEUDA\s+\$ 100\.000\s+\(cuotas y pagos de tarjeta\)/)
  })
})

describe('reporte por régimen (v2.2)', () => {
  function almacenCorte(): Almacen {
    const a = almacenVacio()
    a.corteTarjeta = '2026-12'
    a.tarjetas = [
      { id: 't1', nombre: 'Visa' },
      { id: 't2', nombre: 'Master' },
    ]
    a.deudas = [deuda]
    a.fijos = [fijoDeuda()]
    const compraAntigua = (p: Partial<Movimiento> = {}) =>
      mov({ monto: 50_000, metodoPago: 'tc', tarjetaId: 't1', ...p })
    const compraNueva = (p: Partial<Movimiento> = {}) =>
      mov({
        monto: 50_000,
        metodoPago: 'tc',
        tarjetaId: 't1',
        mes: '2026-12',
        fecha: '2026-12-03',
        ...p,
      })
    a.movimientos = [
      mov({ tipo: 'ingreso', monto: 1_000_000, categoriaId: null, tipoIngreso: 'fijo' }),
      compraAntigua(),
      mov({
        tipo: 'ingreso',
        monto: 1_000_000,
        categoriaId: null,
        tipoIngreso: 'fijo',
        mes: '2026-12',
        fecha: '2026-12-01',
      }),
      mov({ monto: 20_000, mes: '2026-12', fecha: '2026-12-02' }),
      compraNueva(),
      compraNueva({ tarjetaId: 't2', pagadoCon: 'x' }),
      mov({
        monto: 60_000,
        categoriaId: 'deuda',
        deudaId: 'd1',
        mes: '2026-12',
        fecha: '2026-12-04',
      }),
    ]
    return a
  }

  it('mes antiguo: antiguo === true; el texto trae "Compras con tarjeta", "Pagos de tarjeta" y "TOTAL GASTOS (caja)"', () => {
    const a = almacenCorte()
    a.movimientos.push(
      mov({ monto: 50_000, categoriaId: 'deuda', tarjetaId: 't1', liquidaTarjeta: '2026-11' }),
    )
    const r = generarReporte(a, '2026-11')
    expect(r.antiguo).toBe(true)
    const t = generarTextoReporte(r)
    expect(t).toContain('Compras con tarjeta')
    expect(t).toContain('Pagos de tarjeta')
    expect(t).toContain('TOTAL GASTOS (caja)')
    expect(t).toContain('Gastos (caja)')
  })

  it('mes nuevo: antiguo === false; gastos incluye las compras con tarjeta; el texto no trae "Compras con tarjeta" ni "Pagos de tarjeta" ni "(caja)"', () => {
    const r = generarReporte(almacenCorte(), '2026-12')
    expect(r.antiguo).toBe(false)
    expect(r.gastos).toBe(20_000 + 50_000 + 50_000 + 60_000)
    const t = generarTextoReporte(r)
    expect(t).not.toContain('Compras con tarjeta')
    expect(t).not.toContain('Pagos de tarjeta')
    expect(t).not.toContain('(caja)')
    expect(t).toContain('TOTAL GASTOS')
  })

  it('tarjetasSinPagar === ["Visa"] y el texto trae "Por pagar" y "(Visa)"; sin pendientes no hay "TARJETAS PENDIENTES"', () => {
    const a = almacenCorte()
    const r = generarReporte(a, '2026-12')
    expect(r.tarjetasSinPagar).toEqual(['Visa'])
    const t = generarTextoReporte(r)
    expect(t).toContain('Por pagar')
    expect(t).toContain('(Visa)')
    a.movimientos = a.movimientos.map((m) =>
      m.pagadoCon === null && m.metodoPago === 'tc' ? { ...m, pagadoCon: 'x' } : m,
    )
    const r2 = generarReporte(a, '2026-12')
    expect(r2.tarjetasSinPagar).toEqual([])
    expect(generarTextoReporte(r2)).not.toContain('TARJETAS PENDIENTES')
  })

  it('mes nuevo: "TOTAL PAGADO EN DEUDA" sin la nota "(cuotas y pagos de tarjeta)"', () => {
    const t = generarTextoReporte(generarReporte(almacenCorte(), '2026-12'))
    expect(t).toContain('TOTAL PAGADO EN DEUDA')
    expect(t).not.toContain('(cuotas y pagos de tarjeta)')
  })
})
