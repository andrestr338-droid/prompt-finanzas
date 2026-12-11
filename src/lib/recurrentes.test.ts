import { describe, expect, it } from 'vitest'
import { agregarDeuda, destildarFijo, editarFijo, tildarFijo } from './acciones'
import type { Ctx } from './acciones'
import { registrarAutomaticos, textoRegistrados } from './recurrentes'
import { almacenDePrueba } from './pruebas'
import type { Almacen, Fijo } from './tipos'

function crearCtx(): Ctx {
  let n = 0
  return {
    ahora: new Date(2026, 11, 11, 10, 0),
    nuevoId: () => {
      n += 1
      return `id${n}`
    },
  }
}

function fijo(p: Partial<Fijo> = {}): Fijo {
  return {
    id: 'f1',
    nombre: 'Arriendo',
    monto: 1200000,
    categoriaId: 'varios',
    origen: 'manual',
    deudaId: null,
    desde: '2026-10',
    hasta: null,
    pagos: [],
    automatico: true,
    dia: 5,
    automaticoDesde: '2026-11',
    omitidos: [],
    ...p,
  }
}

const con = (f: Fijo, extra: Partial<Almacen> = {}): Almacen =>
  almacenDePrueba({ fijos: [f], ...extra })

const meses = (r: ReturnType<typeof registrarAutomaticos>) => r.registrados.map((x) => x.mes)

describe('registrarAutomaticos', () => {
  it('registra desde automaticoDesde hasta el mes de hoy, con la fecha del día; no antes', () => {
    const r = registrarAutomaticos(con(fijo()), '2026-12-11', crearCtx())
    expect(r.registrados.map((x) => [x.mes, x.fecha])).toEqual([
      ['2026-11', '2026-11-05'],
      ['2026-12', '2026-12-05'],
    ])
    const pagos = r.almacen.fijos[0]!.pagos
    expect(pagos).toHaveLength(2)
    expect(pagos.every((p) => p.automatico)).toBe(true)
    const mov = r.almacen.movimientos.find((m) => m.mes === '2026-12')!
    expect(mov).toMatchObject({ fecha: '2026-12-05', monto: 1200000, fijoId: 'f1' })
  })

  it('reactivar meses después solo registra el mes actual, no los intermedios', () => {
    const base = con(fijo({ automatico: false, dia: null, automaticoDesde: '2026-01', desde: '2026-01' }))
    const ctx = { ...crearCtx(), ahora: new Date(2026, 5, 20) }
    const on = editarFijo(base, 'f1', { automatico: true, dia: 5 }, ctx)
    const r = registrarAutomaticos(on, '2026-06-20', ctx)
    expect(meses(r)).toEqual(['2026-06'])
  })

  it('no registra el mes cuyo día aún no llegó', () => {
    const r = registrarAutomaticos(con(fijo({ dia: 20 })), '2026-12-11', crearCtx())
    expect(meses(r)).toEqual(['2026-11'])
  })

  it('día 31 en un mes corto cae el último día del mes', () => {
    const r = registrarAutomaticos(
      con(fijo({ dia: 31, desde: '2026-01', automaticoDesde: '2026-02' })),
      '2026-03-05',
      crearCtx(),
    )
    expect(r.registrados[0]).toMatchObject({ mes: '2026-02', fecha: '2026-02-28' })
  })

  it('respeta hasta', () => {
    const r = registrarAutomaticos(con(fijo({ hasta: '2026-11' })), '2026-12-11', crearCtx())
    expect(meses(r)).toEqual(['2026-11'])
  })

  it('salta los meses omitidos', () => {
    const r = registrarAutomaticos(con(fijo({ omitidos: ['2026-11'] })), '2026-12-11', crearCtx())
    expect(meses(r)).toEqual(['2026-12'])
  })

  it('no duplica un mes ya pagado y es idempotente', () => {
    const base = con(fijo())
    const conPagoDic = tildarFijo(base, 'f1', '2026-12', crearCtx())
    const r1 = registrarAutomaticos(conPagoDic, '2026-12-11', crearCtx())
    expect(meses(r1)).toEqual(['2026-11'])
    const r2 = registrarAutomaticos(r1.almacen, '2026-12-11', crearCtx())
    expect(r2.registrados).toEqual([])
    expect(r2.almacen).toEqual(r1.almacen)
    expect(r2.almacen.movimientos).toHaveLength(2)
  })

  it('un fijo de deuda se registra con deudaId y abonoCapital como tildarFijo', () => {
    const conDeuda = agregarDeuda(
      almacenDePrueba(),
      {
        nombre: 'Crédito carro',
        tipo: 'vehiculo',
        saldoTotal: 20000000,
        saldoRegistrado: 10000000,
        tasaInteres: 1.5,
        cuotaMensual: 600000,
        cuotaManejo: 20000,
        fechaInicio: '2026-10-15',
        notas: '',
      },
      crearCtx(),
    )
    const f = conDeuda.fijos[0]!
    const a: Almacen = {
      ...conDeuda,
      fijos: [{ ...f, desde: '2026-10', automatico: true, dia: 5, automaticoDesde: '2026-12' }],
    }
    const r = registrarAutomaticos(a, '2026-12-11', crearCtx())
    expect(meses(r)).toEqual(['2026-12'])
    const mov = r.almacen.movimientos.find((m) => m.fijoId === f.id)!
    expect(mov.deudaId).toBe(f.deudaId)
    expect(mov.abonoCapital).toBe(600000)
  })

  it('un fijo no automático no registra nada', () => {
    const r = registrarAutomaticos(con(fijo({ automatico: false })), '2026-12-11', crearCtx())
    expect(r.registrados).toEqual([])
  })

  it('destildar un pago automático lo deja omitido y no vuelve a registrarse', () => {
    const r1 = registrarAutomaticos(con(fijo()), '2026-12-11', crearCtx())
    const sin = destildarFijo(r1.almacen, 'f1', '2026-12')
    const r2 = registrarAutomaticos(sin, '2026-12-11', crearCtx())
    expect(r2.registrados).toEqual([])
  })
})

describe('textoRegistrados', () => {
  const f = (nombre: string) => ({ fijo: fijo({ id: nombre, nombre }) })
  it('singular y plural', () => {
    expect(textoRegistrados([f('Arriendo')])).toBe('Se registró 1 fijo: Arriendo')
    expect(textoRegistrados([f('Arriendo'), f('Netflix')])).toBe(
      'Se registraron 2 fijos: Arriendo, Netflix',
    )
  })
  it('máximo 3 nombres y "y N más"', () => {
    expect(textoRegistrados([f('A'), f('B'), f('C'), f('D'), f('E')])).toBe(
      'Se registraron 5 fijos: A, B, C y 2 más',
    )
  })
})
