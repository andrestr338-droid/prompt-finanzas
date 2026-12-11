import { describe, expect, it } from 'vitest'
import { bajarCategoria, subirCategoria } from '../features/categorias/orden'
import {
  ErrorAccion,
  actualizarConfig,
  agregarDeuda,
  agregarFijo,
  agregarMeta,
  agregarMovimiento,
  agregarTarjeta,
  agregarCategoria,
  aportarAMeta,
  contarUsoCategoria,
  corregirSaldoDeuda,
  destildarFijo,
  editarCategoria,
  editarDeuda,
  editarFijo,
  editarMeta,
  editarMovimiento,
  editarTarjeta,
  eliminarCategoria,
  eliminarDeuda,
  eliminarFijo,
  eliminarMeta,
  eliminarMovimiento,
  eliminarTarjeta,
  fijarAvisosPorDefecto,
  deshacerPagoTarjeta,
  pagarTarjeta,
  reordenarCategorias,
  sincronizarFijosConDeudas,
  terminarFijo,
  tildarFijo,
} from './acciones'
import type { Ctx, DatosMovimiento } from './acciones'
import type { DatosCategoria } from './categorias'
import { hoy } from './fechas'
import type { Mes } from './fechas'
import { montoActualMeta, saldoDeuda, totalesMes } from './selectores'
import { almacenDePrueba } from './pruebas'
import { almacenVacio } from './tipos'
import type { Almacen, Categoria, Deuda, Fijo, Meta, Movimiento } from './tipos'

const AHORA = new Date(2026, 10, 27, 10, 0)

function crearCtx(ahora: Date = AHORA, prefijo = 'id'): Ctx {
  let n = 0
  return {
    ahora,
    nuevoId: () => {
      n += 1
      return `${prefijo}${n}`
    },
  }
}

function almacenCon(p: Partial<Almacen> = {}): Almacen {
  return almacenDePrueba(p)
}

// Ejecuta la acción y verifica que el almacén de entrada no cambió.
function inmutable<T>(a: Almacen, accion: (a: Almacen) => T): T {
  const copia = structuredClone(a)
  const resultado = accion(a)
  expect(a).toStrictEqual(copia)
  return resultado
}

function gasto(p: Partial<DatosMovimiento> = {}): DatosMovimiento {
  return {
    tipo: 'gasto',
    monto: 25000,
    categoriaId: 'varios',
    descripcion: 'Almuerzo',
    fecha: '2026-11-27',
    mes: '2026-11',
    metodoPago: 'efectivo',
    tarjetaId: null,
    tipoIngreso: null,
    fuente: null,
    ...p,
  }
}

function mov(p: Partial<Movimiento> = {}): Movimiento {
  return {
    id: 'm1',
    ...gasto(),
    pagadoCon: null,
    liquidaTarjeta: null,
    abonoCapital: null,
    fijoId: null,
    deudaId: null,
    metaId: null,
    creadoEn: '2026-11-20T10:00:00.000Z',
    ...p,
  }
}

function fijo(p: Partial<Fijo> = {}): Fijo {
  return {
    id: 'f1',
    nombre: 'Netflix',
    monto: 45000,
    categoriaId: 'varios',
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

function datosDeuda(p: Partial<Omit<Deuda, 'id' | 'saldoRegistradoEn'>> = {}) {
  return {
    nombre: 'Crédito carro',
    tipo: 'vehiculo' as const,
    saldoTotal: 20000000,
    saldoRegistrado: 10000000,
    tasaInteres: 1.5,
    cuotaMensual: 620000,
    cuotaManejo: 0,
    fechaInicio: '2026-01-15',
    notas: '',
    ...p,
  }
}

function meta(p: Partial<Meta> = {}): Meta {
  return {
    id: 'meta1',
    nombre: 'Viaje',
    icono: 'plane',
    montoObjetivo: 3000000,
    montoInicial: 100000,
    frecuenciaAhorro: 'mensual',
    aporteMensual: 200000,
    fechaLimite: null,
    prioridad: 1,
    ...p,
  }
}

const visa = { id: 't1', nombre: 'Visa Bancolombia' }

describe('agregarMovimiento', () => {
  it('crea el movimiento con id, creadoEn y campos de enlace en null', () => {
    const a = almacenVacio()
    const { almacen, movimiento } = inmutable(a, (x) => agregarMovimiento(x, gasto(), crearCtx()))
    expect(movimiento).toStrictEqual({
      ...gasto(),
      id: 'id1',
      pagadoCon: null,
      liquidaTarjeta: null,
      abonoCapital: null,
      fijoId: null,
      deudaId: null,
      metaId: null,
      creadoEn: AHORA.toISOString(),
    })
    expect(almacen.movimientos).toStrictEqual([movimiento])
  })

  it.each([0, -1, 1.5, Number.NaN])('rechaza monto %s', (monto) => {
    expect(() => agregarMovimiento(almacenVacio(), gasto({ monto }), crearCtx())).toThrow(
      ErrorAccion,
    )
  })

  it('rechaza fecha inexistente y mes inválido', () => {
    expect(() =>
      agregarMovimiento(almacenVacio(), gasto({ fecha: '2026-02-30' }), crearCtx()),
    ).toThrow(ErrorAccion)
    expect(() => agregarMovimiento(almacenVacio(), gasto({ mes: '2026-13' }), crearCtx())).toThrow(
      ErrorAccion,
    )
  })

  it('rechaza un gasto con categoriaId inexistente o null', () => {
    expect(() =>
      agregarMovimiento(almacenVacio(), gasto({ categoriaId: 'zzz' }), crearCtx()),
    ).toThrow(new ErrorAccion('Elige una categoría válida'))
    expect(() =>
      agregarMovimiento(almacenVacio(), gasto({ categoriaId: null }), crearCtx()),
    ).toThrow('Elige una categoría válida')
  })

  it('editar un gasto a una categoría inexistente lanza; a una existente funciona', () => {
    const a = almacenCon({ movimientos: [mov()] })
    expect(() => editarMovimiento(a, 'm1', { categoriaId: 'zzz' })).toThrow(
      'Elige una categoría válida',
    )
    expect(editarMovimiento(a, 'm1', { categoriaId: 'casa' }).movimientos[0]?.categoriaId).toBe(
      'casa',
    )
  })

  it('un ingreso guarda categoriaId null, efectivo y sin tarjeta', () => {
    const a = almacenCon({ tarjetas: [visa] })
    const datos = gasto({
      tipo: 'ingreso',
      categoriaId: 'casa',
      metodoPago: 'tc',
      tarjetaId: 't1',
      tipoIngreso: 'fijo',
      fuente: 'Salario',
    })
    const { movimiento } = agregarMovimiento(a, datos, crearCtx())
    expect(movimiento.categoriaId).toBeNull()
    expect(movimiento.metodoPago).toBe('efectivo')
    expect(movimiento.tarjetaId).toBeNull()
    expect(movimiento.tipoIngreso).toBe('fijo')
    expect(movimiento.fuente).toBe('Salario')
  })

  it('tc exige una tarjeta existente; con tarjeta queda pendiente', () => {
    expect(() =>
      agregarMovimiento(almacenVacio(), gasto({ metodoPago: 'tc', tarjetaId: 'nope' }), crearCtx()),
    ).toThrow(ErrorAccion)
    const a = almacenCon({ tarjetas: [visa] })
    const { movimiento } = agregarMovimiento(
      a,
      gasto({ metodoPago: 'tc', tarjetaId: 't1' }),
      crearCtx(),
    )
    expect(movimiento.tarjetaId).toBe('t1')
    expect(movimiento.pagadoCon).toBeNull()
  })

  it('un gasto en efectivo descarta tarjetaId', () => {
    const a = almacenCon({ tarjetas: [visa] })
    const { movimiento } = agregarMovimiento(a, gasto({ tarjetaId: 't1' }), crearCtx())
    expect(movimiento.tarjetaId).toBeNull()
  })
})

describe('tildarFijo / destildarFijo', () => {
  it('tildar crea el movimiento de spec §5.3 y el pago', () => {
    const a = almacenCon({ fijos: [fijo()] })
    const r = inmutable(a, (x) => tildarFijo(x, 'f1', '2026-11', crearCtx()))
    expect(r.movimientos).toStrictEqual([
      {
        id: 'id1',
        tipo: 'gasto',
        monto: 45000,
        categoriaId: 'varios',
        descripcion: 'Netflix',
        fecha: hoy(AHORA),
        mes: '2026-11',
        metodoPago: 'efectivo',
        tarjetaId: null,
        pagadoCon: null,
        liquidaTarjeta: null,
        abonoCapital: null,
        tipoIngreso: null,
        fuente: null,
        fijoId: 'f1',
        deudaId: null,
        metaId: null,
        creadoEn: AHORA.toISOString(),
      },
    ])
    expect(r.fijos[0]?.pagos).toStrictEqual([
      { mes: '2026-11', movimientoId: 'id1', fecha: '2026-11-27', automatico: false },
    ])
  })

  it('tildar dos veces el mismo mes, o fuera de desde/hasta, lanza', () => {
    const a = tildarFijo(almacenCon({ fijos: [fijo()] }), 'f1', '2026-11', crearCtx())
    expect(() => tildarFijo(a, 'f1', '2026-11', crearCtx(AHORA, 'x'))).toThrow(ErrorAccion)
    expect(() => tildarFijo(a, 'f1', '2026-09', crearCtx(AHORA, 'x'))).toThrow(ErrorAccion)
    const terminado = almacenCon({ fijos: [fijo({ hasta: '2026-10' })] })
    expect(() => tildarFijo(terminado, 'f1', '2026-11', crearCtx())).toThrow(ErrorAccion)
    expect(() => tildarFijo(almacenVacio(), 'f1', '2026-11', crearCtx())).toThrow(ErrorAccion)
  })

  it('destildar borra el movimiento y el pago', () => {
    const a = tildarFijo(almacenCon({ fijos: [fijo()] }), 'f1', '2026-11', crearCtx())
    const r = inmutable(a, (x) => destildarFijo(x, 'f1', '2026-11'))
    expect(r.movimientos).toStrictEqual([])
    expect(r.fijos[0]?.pagos).toStrictEqual([])
  })

  it('destildar un pago migrado (movimientoId null) solo quita la marca', () => {
    const otro = mov({ id: 'm9' })
    const a = almacenCon({
      movimientos: [otro],
      fijos: [
        fijo({
          pagos: [{ mes: '2026-11', movimientoId: null, fecha: '2026-11-03', automatico: false }],
        }),
      ],
    })
    const r = destildarFijo(a, 'f1', '2026-11')
    expect(r.movimientos).toStrictEqual([otro])
    expect(r.fijos[0]?.pagos).toStrictEqual([])
  })

  it('destildar un fijo cuyo movimiento ya está en un pago de tarjeta lanza y no cambia nada', () => {
    const tildado = tildarFijo(
      almacenCon({ fijos: [fijo()], tarjetas: [visa], corteTarjeta: '2026-12' }),
      'f1',
      '2026-11',
      crearCtx(),
    )
    const conTc = editarMovimiento(tildado, 'id1', { metodoPago: 'tc', tarjetaId: 't1' })
    const { almacen } = pagarTarjeta(conTc, 't1', '2026-11', crearCtx(AHORA, 'p'))
    expect(almacen.movimientos[0]?.pagadoCon).toBe('p1')
    const copia = structuredClone(almacen)
    expect(() => destildarFijo(almacen, 'f1', '2026-11')).toThrow(
      'Ya está incluido en un pago de tarjeta',
    )
    expect(almacen).toStrictEqual(copia)
  })

  it('destildar con un movimientoId que ya no existe solo quita la marca', () => {
    const a = almacenCon({
      fijos: [
        fijo({
          pagos: [
            { mes: '2026-11', movimientoId: 'borrado', fecha: '2026-11-03', automatico: false },
          ],
        }),
      ],
    })
    expect(destildarFijo(a, 'f1', '2026-11').fijos[0]?.pagos).toStrictEqual([])
  })

  it('destildar un mes sin pago lanza', () => {
    expect(() => destildarFijo(almacenCon({ fijos: [fijo()] }), 'f1', '2026-11')).toThrow(
      ErrorAccion,
    )
  })
})

describe('editar / eliminar movimiento con fijoId', () => {
  const tildado = (): Almacen =>
    tildarFijo(almacenCon({ fijos: [fijo()] }), 'f1', '2026-11', crearCtx())

  it('eliminarMovimiento deja el fijo sin ese pago', () => {
    const a = tildado()
    const r = inmutable(a, (x) => eliminarMovimiento(x, 'id1'))
    expect(r.movimientos).toStrictEqual([])
    expect(r.fijos[0]?.pagos).toStrictEqual([])
  })

  it('editar monto no cambia fijo.monto; editar mes y fecha mueve el pago', () => {
    const a = tildado()
    const r1 = inmutable(a, (x) => editarMovimiento(x, 'id1', { monto: 50000 }))
    expect(r1.movimientos[0]?.monto).toBe(50000)
    expect(r1.fijos[0]?.monto).toBe(45000)
    const r2 = inmutable(r1, (x) =>
      editarMovimiento(x, 'id1', { mes: '2026-10', fecha: '2026-11-03' }),
    )
    expect(r2.movimientos[0]?.mes).toBe('2026-10')
    expect(r2.fijos[0]?.pagos).toStrictEqual([
      { mes: '2026-10', movimientoId: 'id1', fecha: '2026-11-03', automatico: false },
    ])
  })

  it('mover el movimiento a un mes que ya tiene pago del fijo lanza', () => {
    const a = tildarFijo(tildado(), 'f1', '2026-10', crearCtx(AHORA, 'x'))
    expect(() => editarMovimiento(a, 'id1', { mes: '2026-10' })).toThrow(ErrorAccion)
  })

  it('no permite cambiar el tipo, montos inválidos ni ids inexistentes', () => {
    const a = tildado()
    expect(() => editarMovimiento(a, 'id1', { tipo: 'ingreso' })).toThrow(ErrorAccion)
    expect(() => editarMovimiento(a, 'id1', { monto: 0 })).toThrow(ErrorAccion)
    expect(() => editarMovimiento(a, 'id1', { fecha: '2026-02-30' })).toThrow(ErrorAccion)
    expect(() => editarMovimiento(a, 'nope', { monto: 1 })).toThrow(ErrorAccion)
    expect(() => eliminarMovimiento(a, 'nope')).toThrow(ErrorAccion)
  })
})

describe('fijos manuales', () => {
  it('un fijo automático exige día 1..31; sin automático el día se ignora', () => {
    const base = { nombre: 'Netflix', monto: 45000, categoriaId: 'varios', desde: '2026-11' }
    const ok = agregarFijo(almacenVacio(), { ...base, automatico: true, dia: 15 }, crearCtx())
    expect(ok.fijos[0]).toMatchObject({
      automatico: true,
      dia: 15,
      automaticoDesde: '2026-11',
      omitidos: [],
    })
    expect(() =>
      agregarFijo(almacenVacio(), { ...base, automatico: true, dia: null }, crearCtx()),
    ).toThrow('Elige el día del mes')
    for (const dia of [0, 32, 40, 1.5]) {
      expect(() =>
        agregarFijo(almacenVacio(), { ...base, automatico: true, dia }, crearCtx()),
      ).toThrow('Elige un día entre 1 y 31')
    }
    const manual = agregarFijo(almacenVacio(), { ...base, dia: 9 }, crearCtx())
    expect(manual.fijos[0]).toMatchObject({ automatico: false, dia: null })
  })

  it('editarFijo puede activar el automático con su día', () => {
    const a = almacenCon({ fijos: [fijo()] })
    expect(() => editarFijo(a, 'f1', { automatico: true })).toThrow(ErrorAccion)
    expect(() => editarFijo(a, 'f1', { automatico: true, dia: 40 })).toThrow(
      'Elige un día entre 1 y 31',
    )
    const r = editarFijo(a, 'f1', { automatico: true, dia: 3 }, crearCtx())
    expect(r.fijos[0]).toMatchObject({ automatico: true, dia: 3, automaticoDesde: '2026-11' })
    // Desactivar deja automaticoDesde como está; reactivar lo reinicia al mes actual.
    const off = editarFijo(r, 'f1', { automatico: false }, crearCtx(new Date(2027, 0, 5)))
    expect(off.fijos[0]).toMatchObject({ automatico: false, dia: null, automaticoDesde: '2026-11' })
    const on = editarFijo(off, 'f1', { automatico: true, dia: 4 }, crearCtx(new Date(2027, 0, 5)))
    expect(on.fijos[0]!.automaticoDesde).toBe('2027-01')
  })

  it('reactivar el automático meses después reinicia automaticoDesde al mes actual', () => {
    const a = almacenCon({ fijos: [fijo()] })
    const on1 = editarFijo(a, 'f1', { automatico: true, dia: 3 }, crearCtx(new Date(2026, 0, 10)))
    expect(on1.fijos[0]!.automaticoDesde).toBe('2026-01')
    const off = editarFijo(on1, 'f1', { automatico: false }, crearCtx(new Date(2026, 1, 10)))
    const on2 = editarFijo(off, 'f1', { automatico: true, dia: 3 }, crearCtx(new Date(2026, 5, 10)))
    expect(on2.fijos[0]!.automaticoDesde).toBe('2026-06')
    // Editar otra cosa estando activo no lo mueve.
    const sigue = editarFijo(on2, 'f1', { monto: 1 }, crearCtx(new Date(2026, 8, 10)))
    expect(sigue.fijos[0]!.automaticoDesde).toBe('2026-06')
  })

  it('destildar un pago automático omite el mes (ordenado, sin repetidos); uno manual no', () => {
    const conPago = (automatico: boolean) =>
      tildarFijo(
        almacenCon({ fijos: [fijo({ omitidos: ['2026-12'] })] }),
        'f1',
        '2026-11',
        crearCtx(),
        { automatico },
      )
    const auto = destildarFijo(conPago(true), 'f1', '2026-11')
    expect(auto.fijos[0]!.omitidos).toEqual(['2026-11', '2026-12'])
    const manual = destildarFijo(conPago(false), 'f1', '2026-11')
    expect(manual.fijos[0]!.omitidos).toEqual(['2026-12'])
  })

  it('tildar a mano un mes omitido lo quita de omitidos', () => {
    const a = almacenCon({ fijos: [fijo({ omitidos: ['2026-11', '2026-12'] })] })
    const r = tildarFijo(a, 'f1', '2026-11', crearCtx())
    expect(r.fijos[0]!.omitidos).toEqual(['2026-12'])
    expect(r.fijos[0]!.pagos[0]!.automatico).toBe(false)
  })

  it('agregarFijo crea origen manual, hasta null y sin pagos', () => {
    const a = almacenVacio()
    const r = inmutable(a, (x) =>
      agregarFijo(
        x,
        { nombre: 'Arriendo', monto: 1200000, categoriaId: 'casa', desde: '2026-11' },
        crearCtx(),
      ),
    )
    expect(r.fijos).toStrictEqual([
      {
        id: 'id1',
        nombre: 'Arriendo',
        monto: 1200000,
        categoriaId: 'casa',
        origen: 'manual',
        deudaId: null,
        desde: '2026-11',
        hasta: null,
        pagos: [],
        automatico: false,
        dia: null,
        automaticoDesde: null,
        omitidos: [],
      },
    ])
    expect(() =>
      agregarFijo(a, { nombre: '', monto: 1, categoriaId: 'casa', desde: '2026-11' }, crearCtx()),
    ).toThrow(ErrorAccion)
    expect(() =>
      agregarFijo(a, { nombre: 'X', monto: 0, categoriaId: 'casa', desde: '2026-11' }, crearCtx()),
    ).toThrow(ErrorAccion)
    expect(() =>
      agregarFijo(a, { nombre: 'X', monto: 1, categoriaId: 'zzz', desde: '2026-11' }, crearCtx()),
    ).toThrow('Elige una categoría válida')
  })

  it('editarFijo cambia la categoría solo a una existente', () => {
    const a = almacenCon({ fijos: [fijo()] })
    expect(editarFijo(a, 'f1', { categoriaId: 'casa' }).fijos[0]?.categoriaId).toBe('casa')
    expect(() => editarFijo(a, 'f1', { categoriaId: 'zzz' })).toThrow('Elige una categoría válida')
  })

  it('editarFijo y terminarFijo validan; hasta no puede ser antes de desde', () => {
    const a = almacenCon({ fijos: [fijo()] })
    const r = inmutable(a, (x) => editarFijo(x, 'f1', { monto: 50000, nombre: 'Netflix 4K' }))
    expect(r.fijos[0]).toMatchObject({ monto: 50000, nombre: 'Netflix 4K' })
    const t = inmutable(a, (x) => terminarFijo(x, 'f1', '2026-12'))
    expect(t.fijos[0]?.hasta).toBe('2026-12')
    expect(() => terminarFijo(a, 'f1', '2026-09')).toThrow(ErrorAccion)
    expect(() => terminarFijo(a, 'f1', '2026-13')).toThrow(ErrorAccion)
  })

  it('eliminarFijo conserva sus movimientos con fijoId null', () => {
    const a = tildarFijo(almacenCon({ fijos: [fijo()] }), 'f1', '2026-11', crearCtx())
    const r = inmutable(a, (x) => eliminarFijo(x, 'f1'))
    expect(r.fijos).toStrictEqual([])
    expect(r.movimientos).toHaveLength(1)
    expect(r.movimientos[0]?.fijoId).toBeNull()
  })
})

describe('deudas ↔ fijos', () => {
  it('agregarDeuda con cuota 620.000 crea su fijo de deuda desde el mes actual', () => {
    const a = almacenVacio()
    const r = inmutable(a, (x) => agregarDeuda(x, datosDeuda(), crearCtx()))
    expect(r.deudas).toStrictEqual([
      { ...datosDeuda(), id: 'id1', saldoRegistradoEn: AHORA.toISOString() },
    ])
    expect(r.fijos).toStrictEqual([
      {
        id: 'id2',
        nombre: 'Crédito carro',
        monto: 620000,
        categoriaId: 'deuda',
        origen: 'deuda',
        deudaId: 'id1',
        desde: '2026-11',
        hasta: null,
        pagos: [],
        automatico: false,
        dia: null,
        automaticoDesde: null,
        omitidos: [],
      },
    ])
  })

  it('agregarDeuda sin cuota no crea fijo; datos inválidos lanzan', () => {
    const r = agregarDeuda(almacenVacio(), datosDeuda({ cuotaMensual: 0 }), crearCtx())
    expect(r.fijos).toStrictEqual([])
    expect(() =>
      agregarDeuda(almacenVacio(), datosDeuda({ cuotaMensual: -5 }), crearCtx()),
    ).toThrow(ErrorAccion)
    expect(() => agregarDeuda(almacenVacio(), datosDeuda({ nombre: '  ' }), crearCtx())).toThrow(
      ErrorAccion,
    )
  })

  it('editarDeuda sincroniza nombre y monto; cuota 0 termina el fijo en el mes actual', () => {
    const a = agregarDeuda(almacenVacio(), datosDeuda(), crearCtx())
    const r = inmutable(a, (x) =>
      editarDeuda(x, 'id1', { cuotaMensual: 700000, nombre: 'Carro' }, crearCtx(AHORA, 'x')),
    )
    expect(r.fijos[0]).toMatchObject({ monto: 700000, nombre: 'Carro', hasta: null })
    const diciembre = crearCtx(new Date(2026, 11, 5, 9, 0), 'y')
    const cero = inmutable(r, (x) => editarDeuda(x, 'id1', { cuotaMensual: 0 }, diciembre))
    expect(cero.fijos).toHaveLength(1)
    expect(cero.fijos[0]).toMatchObject({ hasta: '2026-12', monto: 700000 })
  })

  it('editarDeuda de 0 a >0: reabre si terminó este mes, si no crea un fijo nuevo', () => {
    const a = agregarDeuda(almacenVacio(), datosDeuda({ cuotaMensual: 0 }), crearCtx())
    const conCuota = editarDeuda(a, 'id1', { cuotaMensual: 300000 }, crearCtx(AHORA, 'x'))
    expect(conCuota.fijos).toStrictEqual([
      expect.objectContaining({ id: 'x1', monto: 300000, desde: '2026-11', hasta: null }),
    ])
    const terminado = editarDeuda(conCuota, 'id1', { cuotaMensual: 0 }, crearCtx(AHORA, 'y'))
    const reabierto = editarDeuda(terminado, 'id1', { cuotaMensual: 1000 }, crearCtx(AHORA, 'z'))
    expect(reabierto.fijos).toStrictEqual([
      expect.objectContaining({ id: 'x1', monto: 1000, hasta: null }),
    ])
    const marzo = crearCtx(new Date(2027, 2, 2, 9, 0), 'w')
    const nuevo = editarDeuda(terminado, 'id1', { cuotaMensual: 1000 }, marzo)
    expect(nuevo.fijos).toStrictEqual([
      expect.objectContaining({ id: 'x1', hasta: '2026-11' }),
      expect.objectContaining({ id: 'w1', monto: 1000, desde: '2027-03', hasta: null }),
    ])
  })

  it('el fijo de una deuda solo permite editar desde/hasta', () => {
    const a = agregarDeuda(almacenVacio(), datosDeuda(), crearCtx())
    expect(() => editarFijo(a, 'id2', { monto: 1 })).toThrow(ErrorAccion)
    expect(() => editarFijo(a, 'id2', { nombre: 'Otro' })).toThrow(ErrorAccion)
    expect(editarFijo(a, 'id2', { hasta: '2027-01' }).fijos[0]?.hasta).toBe('2027-01')
    expect(() => eliminarFijo(a, 'id2')).toThrow(ErrorAccion)
  })

  it('eliminarFijo borra un fijo de deuda huérfano y deja sus pagos como gastos sueltos', () => {
    const huerfano = fijo({ id: 'f9', origen: 'deuda', deudaId: 'no-existe', categoriaId: 'deuda' })
    const a = almacenCon({
      fijos: [huerfano],
      movimientos: [mov({ id: 'p1', fijoId: 'f9', deudaId: 'no-existe', categoriaId: 'deuda' })],
    })
    const r = inmutable(a, (x) => eliminarFijo(x, 'f9'))
    expect(r.fijos).toStrictEqual([])
    expect(r.movimientos).toHaveLength(1)
    expect(r.movimientos[0]).toMatchObject({ id: 'p1', fijoId: null, deudaId: null })
  })

  it('eliminarDeuda borra su fijo y deja sus movimientos sin deudaId ni fijoId', () => {
    const a = agregarDeuda(almacenVacio(), datosDeuda(), crearCtx())
    const conCuota = tildarFijo(a, 'id2', '2026-11', crearCtx(AHORA, 'x'))
    const r = inmutable(conCuota, (x) => eliminarDeuda(x, 'id1'))
    expect(r.deudas).toStrictEqual([])
    expect(r.fijos).toStrictEqual([])
    expect(r.movimientos).toHaveLength(1)
    expect(r.movimientos[0]).toMatchObject({ deudaId: null, fijoId: null, monto: 620000 })
  })

  it('eliminarDeuda usa el ctx inyectado al sincronizar', () => {
    const a = agregarDeuda(almacenVacio(), datosDeuda(), crearCtx())
    const otra = { ...datosDeuda({ nombre: 'Tarjeta' }), id: 'd2', saldoRegistradoEn: '' }
    const sinFijo = almacenCon({ ...a, deudas: [...a.deudas, otra] })
    const r = eliminarDeuda(sinFijo, 'id1', crearCtx(new Date(2027, 0, 5, 9, 0), 'z'))
    expect(r.fijos).toStrictEqual([
      expect.objectContaining({ id: 'z1', deudaId: 'd2', desde: '2027-01' }),
    ])
  })

  it('tildar la cuota baja el saldo; corregir lo fija; una cuota posterior lo vuelve a bajar', () => {
    const a = agregarDeuda(almacenVacio(), datosDeuda(), crearCtx())
    const deuda = (x: Almacen): Deuda => x.deudas[0] as Deuda
    const t1 = tildarFijo(a, 'id2', '2026-11', crearCtx(new Date(2026, 10, 27, 11, 0), 'a'))
    expect(saldoDeuda(deuda(t1), t1.movimientos)).toBe(10000000 - 620000)
    const c = inmutable(t1, (x) =>
      corregirSaldoDeuda(x, 'id1', 5000000, crearCtx(new Date(2026, 10, 27, 12, 0))),
    )
    expect(deuda(c).saldoRegistradoEn).toBe(new Date(2026, 10, 27, 12, 0).toISOString())
    expect(saldoDeuda(deuda(c), c.movimientos)).toBe(5000000)
    const t2 = tildarFijo(c, 'id2', '2026-12', crearCtx(new Date(2026, 11, 3, 9, 0), 'b'))
    expect(saldoDeuda(deuda(t2), t2.movimientos)).toBe(5000000 - 620000)
    expect(() => corregirSaldoDeuda(c, 'id1', -1, crearCtx())).toThrow(ErrorAccion)
  })

  it('tildar una deuda con cuota de manejo: monto = suma, abonoCapital = cuota', () => {
    const a = agregarDeuda(
      almacenVacio(),
      datosDeuda({ tipo: 'tarjeta', cuotaMensual: 450000, cuotaManejo: 32000 }),
      crearCtx(),
    )
    expect(a.fijos[0]?.monto).toBe(482000)
    const r = tildarFijo(a, 'id2', '2026-11', crearCtx(new Date(2026, 10, 27, 11, 0), 'x'))
    expect(r.movimientos[0]).toMatchObject({
      monto: 482000,
      abonoCapital: 450000,
      deudaId: 'id1',
      fijoId: 'id2',
      categoriaId: 'deuda',
    })
    expect(saldoDeuda(r.deudas[0] as Deuda, r.movimientos)).toBe(10000000 - 450000)
  })

  it('editar el monto de una cuota recalcula abonoCapital', () => {
    const a = agregarDeuda(
      almacenVacio(),
      datosDeuda({ cuotaMensual: 450000, cuotaManejo: 32000 }),
      crearCtx(),
    )
    const t = tildarFijo(a, 'id2', '2026-11', crearCtx(AHORA, 'x'))
    const r = editarMovimiento(t, 'x1', { monto: 532000 })
    expect(r.movimientos[0]).toMatchObject({ monto: 532000, abonoCapital: 500000 })
    expect(editarMovimiento(t, 'x1', { monto: 10000 }).movimientos[0]?.abonoCapital).toBe(0)
  })

  it('sincronizarFijosConDeudas quita fijos de deudas inexistentes y suelta sus movimientos', () => {
    const huerfano = fijo({ id: 'f9', origen: 'deuda', deudaId: 'nope', categoriaId: 'deuda' })
    const cuota = mov({ id: 'm1', fijoId: 'f9', deudaId: 'nope', abonoCapital: 1000 })
    const a = almacenCon({ fijos: [huerfano, fijo()], movimientos: [cuota] })
    const r = inmutable(a, (x) => sincronizarFijosConDeudas(x, crearCtx()))
    expect(r.fijos).toStrictEqual([fijo()])
    expect(r.movimientos[0]).toMatchObject({ fijoId: null, deudaId: null })
  })

  it('sincronizarFijosConDeudas devuelve a Deuda un fijo de deuda con otra categoría', () => {
    const a = agregarDeuda(almacenVacio(), datosDeuda(), crearCtx())
    const f = a.fijos[0]
    if (f === undefined) throw new Error('sin fijo de deuda')
    const movido = { ...a, fijos: [{ ...f, categoriaId: 'varios' }] }
    const r = inmutable(movido, (x) => sincronizarFijosConDeudas(x, crearCtx()))
    expect(r.fijos[0]).toStrictEqual({ ...f, categoriaId: 'deuda' })
  })
})

describe('metas', () => {
  it('agregarMeta asigna prioridad = metas.length + 1', () => {
    const datos: Omit<Meta, 'id' | 'prioridad'> = {
      nombre: 'Viaje',
      icono: 'plane',
      montoObjetivo: 3000000,
      montoInicial: 100000,
      frecuenciaAhorro: 'mensual',
      aporteMensual: 200000,
      fechaLimite: null,
    }
    const a = almacenCon({ metas: [meta()] })
    const r = inmutable(a, (x) => agregarMeta(x, { ...datos, nombre: 'Moto' }, crearCtx()))
    expect(r.metas[1]).toStrictEqual({ ...datos, nombre: 'Moto', id: 'id1', prioridad: 2 })
    expect(() => agregarMeta(a, { ...datos, montoObjetivo: 0 }, crearCtx())).toThrow(ErrorAccion)
  })

  it('editarMeta fusiona y valida', () => {
    const a = almacenCon({ metas: [meta()] })
    const r = inmutable(a, (x) => editarMeta(x, 'meta1', { aporteMensual: 300000 }))
    expect(r.metas[0]?.aporteMensual).toBe(300000)
    expect(() => editarMeta(a, 'meta1', { fechaLimite: '2026-02-30' })).toThrow(ErrorAccion)
  })

  it('aportarAMeta crea gasto de ahorro y montoActualMeta sube; eliminarMeta suelta el aporte', () => {
    const a = almacenCon({ metas: [meta()] })
    const { almacen, movimiento } = inmutable(a, (x) =>
      aportarAMeta(x, 'meta1', 200000, '2026-11-03', crearCtx()),
    )
    expect(movimiento).toMatchObject({
      tipo: 'gasto',
      categoriaId: 'ahorro',
      monto: 200000,
      metaId: 'meta1',
      descripcion: 'Aporte a Viaje',
      fecha: '2026-11-03',
      mes: '2026-11',
      metodoPago: 'efectivo',
    })
    expect(montoActualMeta(almacen.metas[0] as Meta, almacen.movimientos)).toBe(300000)
    const r = inmutable(almacen, (x) => eliminarMeta(x, 'meta1'))
    expect(r.metas).toStrictEqual([])
    expect(r.movimientos).toHaveLength(1)
    expect(r.movimientos[0]?.metaId).toBeNull()
  })

  it('aportarAMeta lanza si la meta no existe o el monto es inválido', () => {
    const a = almacenCon({ metas: [meta()] })
    expect(() => aportarAMeta(a, 'nope', 1000, '2026-11-03', crearCtx())).toThrow(ErrorAccion)
    expect(() => aportarAMeta(a, 'meta1', 0, '2026-11-03', crearCtx())).toThrow(ErrorAccion)
    expect(() => aportarAMeta(a, 'meta1', 1000, '2026-02-30', crearCtx())).toThrow(ErrorAccion)
  })

  it('eliminarMeta renumera las prioridades restantes', () => {
    const a = almacenCon({
      metas: [meta(), meta({ id: 'meta2', prioridad: 2 }), meta({ id: 'meta3', prioridad: 3 })],
    })
    const r = eliminarMeta(a, 'meta1')
    expect(r.metas.map((m) => [m.id, m.prioridad])).toStrictEqual([
      ['meta2', 1],
      ['meta3', 2],
    ])
  })
})

describe('tarjetas', () => {
  const conPendientes = (corteTarjeta: Mes = '2026-12'): Almacen => {
    const a = almacenCon({ tarjetas: [visa], corteTarjeta })
    const r1 = agregarMovimiento(
      a,
      gasto({ monto: 28000, metodoPago: 'tc', tarjetaId: 't1' }),
      crearCtx(AHORA, 'i'),
    )
    const r2 = agregarMovimiento(
      r1.almacen,
      gasto({ monto: 35000, metodoPago: 'tc', tarjetaId: 't1' }),
      crearCtx(AHORA, 'j'),
    )
    return r2.almacen
  }

  it('agregar y editar tarjeta; nombre vacío lanza', () => {
    const r = inmutable(almacenVacio(), (x) => agregarTarjeta(x, 'Visa', crearCtx()))
    expect(r.tarjetas).toStrictEqual([{ id: 'id1', nombre: 'Visa' }])
    expect(editarTarjeta(r, 'id1', 'Visa Oro').tarjetas[0]?.nombre).toBe('Visa Oro')
    expect(() => agregarTarjeta(almacenVacio(), ' ', crearCtx())).toThrow(ErrorAccion)
  })

  it('eliminarTarjeta pone tarjetaId null en sus movimientos', () => {
    const a = conPendientes()
    const r = inmutable(a, (x) => eliminarTarjeta(x, 't1'))
    expect(r.tarjetas).toStrictEqual([])
    expect(r.movimientos.map((m) => m.tarjetaId)).toStrictEqual([null, null])
  })

  it('pagarTarjeta crea el pago por la suma de pendientes y los marca pagados', () => {
    const a = conPendientes()
    const { almacen, movimiento, pago } = inmutable(a, (x) =>
      pagarTarjeta(x, 't1', '2026-11', crearCtx(AHORA, 'p')),
    )
    expect(pago).toBeNull()
    expect(movimiento).toStrictEqual({
      id: 'p1',
      tipo: 'gasto',
      monto: 63000,
      categoriaId: 'deuda',
      descripcion: 'Pago tarjeta Visa Bancolombia — Noviembre 2026',
      fecha: '2026-11-27',
      mes: '2026-11',
      metodoPago: 'efectivo',
      tarjetaId: 't1',
      pagadoCon: null,
      liquidaTarjeta: '2026-11',
      abonoCapital: null,
      tipoIngreso: null,
      fuente: null,
      fijoId: null,
      deudaId: null,
      metaId: null,
      creadoEn: AHORA.toISOString(),
    })
    expect(almacen.movimientos.filter((m) => m.pagadoCon === 'p1').map((m) => m.id)).toStrictEqual([
      'i1',
      'j1',
    ])
    expect(() => pagarTarjeta(almacen, 't1', '2026-11', crearCtx(AHORA, 'q'))).toThrow(ErrorAccion)
    expect(() => pagarTarjeta(a, 'nope', '2026-11', crearCtx())).toThrow(ErrorAccion)
  })

  it('una compra posterior queda pendiente y el siguiente pago suma solo esa', () => {
    const { almacen } = pagarTarjeta(conPendientes(), 't1', '2026-11', crearCtx(AHORA, 'p'))
    const nueva = agregarMovimiento(
      almacen,
      gasto({ monto: 9000, metodoPago: 'tc', tarjetaId: 't1' }),
      crearCtx(AHORA, 'k'),
    )
    expect(nueva.movimiento.pagadoCon).toBeNull()
    const segundo = pagarTarjeta(nueva.almacen, 't1', '2026-11', crearCtx(AHORA, 'q'))
    expect(segundo.movimiento?.monto).toBe(9000)
  })

  it('eliminar el pago devuelve los items a pendientes', () => {
    const { almacen } = pagarTarjeta(conPendientes(), 't1', '2026-11', crearCtx(AHORA, 'p'))
    const r = inmutable(almacen, (x) => eliminarMovimiento(x, 'p1'))
    expect(r.movimientos.map((m) => [m.id, m.pagadoCon])).toStrictEqual([
      ['i1', null],
      ['j1', null],
    ])
  })

  it('mes nuevo: pagarTarjeta crea la marca y no crea movimiento', () => {
    const { almacen, movimiento, pago } = inmutable(conPendientes('2026-11'), (x) =>
      pagarTarjeta(x, 't1', '2026-11', crearCtx(AHORA, 'p')),
    )
    expect(movimiento).toBeNull()
    expect(pago).toStrictEqual({ id: 'p1', tarjetaId: 't1', mes: '2026-11', fecha: '2026-11-27' })
    expect(almacen.pagosTarjeta).toStrictEqual([pago])
    expect(almacen.movimientos).toHaveLength(2)
    expect(almacen.movimientos.map((m) => m.pagadoCon)).toStrictEqual(['p1', 'p1'])
  })

  it('mes nuevo sin pendientes → ErrorAccion', () => {
    const a = almacenCon({ tarjetas: [visa], corteTarjeta: '2026-11' })
    expect(() => pagarTarjeta(a, 't1', '2026-11', crearCtx())).toThrow(ErrorAccion)
    const { almacen } = pagarTarjeta(
      conPendientes('2026-11'),
      't1',
      '2026-11',
      crearCtx(AHORA, 'p'),
    )
    expect(() => pagarTarjeta(almacen, 't1', '2026-11', crearCtx(AHORA, 'q'))).toThrow(ErrorAccion)
  })

  it('mes nuevo: segundo pago marca solo la compra posterior; deshacer el segundo deja la primera marcada', () => {
    const { almacen } = pagarTarjeta(
      conPendientes('2026-11'),
      't1',
      '2026-11',
      crearCtx(AHORA, 'p'),
    )
    const nueva = agregarMovimiento(
      almacen,
      gasto({ monto: 9000, metodoPago: 'tc', tarjetaId: 't1' }),
      crearCtx(AHORA, 'k'),
    )
    const segundo = pagarTarjeta(nueva.almacen, 't1', '2026-11', crearCtx(AHORA, 'q'))
    expect(segundo.pago?.id).toBe('q1')
    expect(segundo.almacen.pagosTarjeta.map((p) => p.id)).toStrictEqual(['p1', 'q1'])
    expect(segundo.almacen.movimientos.map((m) => [m.id, m.pagadoCon])).toStrictEqual([
      ['i1', 'p1'],
      ['j1', 'p1'],
      ['k1', 'q1'],
    ])
    const r = inmutable(segundo.almacen, (x) => deshacerPagoTarjeta(x, 'q1'))
    expect(r.pagosTarjeta.map((p) => p.id)).toStrictEqual(['p1'])
    expect(r.movimientos.map((m) => m.pagadoCon)).toStrictEqual(['p1', 'p1', null])
  })

  it('deshacerPagoTarjeta borra la marca y vuelve a pendientes; id desconocido → ErrorAccion', () => {
    const { almacen } = pagarTarjeta(
      conPendientes('2026-11'),
      't1',
      '2026-11',
      crearCtx(AHORA, 'p'),
    )
    const r = inmutable(almacen, (x) => deshacerPagoTarjeta(x, 'p1'))
    expect(r.pagosTarjeta).toStrictEqual([])
    expect(r.movimientos.map((m) => m.pagadoCon)).toStrictEqual([null, null])
    expect(() => deshacerPagoTarjeta(almacen, 'nope')).toThrow('No se encontró el pago')
  })

  it('un item marcado por un PagoTarjeta no se puede borrar ni cambiar monto/mes/tarjeta', () => {
    const { almacen } = pagarTarjeta(
      conPendientes('2026-11'),
      't1',
      '2026-11',
      crearCtx(AHORA, 'p'),
    )
    expect(() => editarMovimiento(almacen, 'i1', { monto: 1 })).toThrow(
      'Ya está incluido en un pago de tarjeta',
    )
    expect(() => editarMovimiento(almacen, 'i1', { mes: '2026-10' })).toThrow(ErrorAccion)
    expect(() => editarMovimiento(almacen, 'i1', { tarjetaId: null })).toThrow(ErrorAccion)
    expect(() => eliminarMovimiento(almacen, 'i1')).toThrow(
      'Ya está incluido en un pago de tarjeta',
    )
  })

  it('eliminarTarjeta borra sus pagosTarjeta y deja pagadoCon null y tarjetaId null en sus compras', () => {
    const { almacen } = pagarTarjeta(
      conPendientes('2026-11'),
      't1',
      '2026-11',
      crearCtx(AHORA, 'p'),
    )
    const r = inmutable(almacen, (x) => eliminarTarjeta(x, 't1'))
    expect(r.pagosTarjeta).toStrictEqual([])
    expect(r.movimientos.map((m) => [m.tarjetaId, m.pagadoCon])).toStrictEqual([
      [null, null],
      [null, null],
    ])
  })

  it('pago antiguo hecho en un mes nuevo: conserva el mes de la tarjeta, fecha de hoy', () => {
    const ctx = crearCtx(new Date(2026, 11, 10, 10, 0), 'p')
    const { almacen, movimiento, pago } = pagarTarjeta(
      conPendientes('2026-12'),
      't1',
      '2026-11',
      ctx,
    )
    expect(pago).toBeNull()
    expect(movimiento).not.toBeNull()
    expect(movimiento).toMatchObject({
      mes: '2026-11',
      fecha: '2026-12-10',
      liquidaTarjeta: '2026-11',
    })
    expect(totalesMes(almacen.movimientos, '2026-11', '2026-12').gastos).toBe(63000)
    expect(totalesMes(almacen.movimientos, '2026-12', '2026-12').gastos).toBe(0)
  })

  it('un item pagado solo permite editar descripción y categoría, y no se puede borrar', () => {
    const { almacen } = pagarTarjeta(conPendientes(), 't1', '2026-11', crearCtx(AHORA, 'p'))
    expect(() => editarMovimiento(almacen, 'i1', { monto: 1 })).toThrow(ErrorAccion)
    expect(() => editarMovimiento(almacen, 'i1', { monto: 1 })).toThrow(
      'Ya está incluido en un pago de tarjeta',
    )
    expect(() => editarMovimiento(almacen, 'i1', { mes: '2026-10' })).toThrow(ErrorAccion)
    expect(() => editarMovimiento(almacen, 'i1', { tarjetaId: null })).toThrow(ErrorAccion)
    expect(() => editarMovimiento(almacen, 'i1', { metodoPago: 'efectivo' })).toThrow(ErrorAccion)
    const r = inmutable(almacen, (x) =>
      editarMovimiento(x, 'i1', { descripcion: 'x', categoriaId: 'casa' }),
    )
    expect(r.movimientos[0]).toMatchObject({
      descripcion: 'x',
      categoriaId: 'casa',
      pagadoCon: 'p1',
    })
    expect(() => eliminarMovimiento(almacen, 'i1')).toThrow(
      'Ya está incluido en un pago de tarjeta',
    )
  })

  it('un item pagado en v1 se puede borrar, pero no cambiar monto/mes/tarjeta/método', () => {
    const v1 = mov({ id: 'v', metodoPago: 'tc', tarjetaId: 't1', pagadoCon: 'v1' })
    const a = almacenCon({ tarjetas: [visa], movimientos: [v1] })
    const r = inmutable(a, (x) => eliminarMovimiento(x, 'v'))
    expect(r.movimientos).toStrictEqual([])
    expect(() => editarMovimiento(a, 'v', { monto: 1 })).toThrow(
      'Ya está incluido en un pago de tarjeta',
    )
    expect(() => editarMovimiento(a, 'v', { mes: '2026-10' })).toThrow(ErrorAccion)
    expect(() => editarMovimiento(a, 'v', { tarjetaId: null })).toThrow(ErrorAccion)
    expect(() => editarMovimiento(a, 'v', { metodoPago: 'efectivo' })).toThrow(ErrorAccion)
  })

  it('un item con pago real enlazado sigue sin poder borrarse', () => {
    const { almacen } = pagarTarjeta(conPendientes(), 't1', '2026-11', crearCtx(AHORA, 'p'))
    expect(almacen.movimientos[0]?.pagadoCon).toBe('p1')
    expect(() => eliminarMovimiento(almacen, 'i1')).toThrow(ErrorAccion)
  })

  it('un item pendiente se borra libremente y se puede editar', () => {
    const a = conPendientes()
    expect(eliminarMovimiento(a, 'i1').movimientos.map((m) => m.id)).toStrictEqual(['j1'])
    expect(editarMovimiento(a, 'i1', { monto: 30000 }).movimientos[0]?.monto).toBe(30000)
  })

  it('el pago de tarjeta no permite cambiar monto, mes ni tarjeta', () => {
    const { almacen } = pagarTarjeta(conPendientes(), 't1', '2026-11', crearCtx(AHORA, 'p'))
    expect(() => editarMovimiento(almacen, 'p1', { monto: 1 })).toThrow(ErrorAccion)
    expect(() => editarMovimiento(almacen, 'p1', { mes: '2026-10' })).toThrow(ErrorAccion)
    const r = editarMovimiento(almacen, 'p1', { descripcion: 'Pago Visa' })
    expect(r.movimientos[2]).toMatchObject({ descripcion: 'Pago Visa', tarjetaId: 't1' })
  })

  it('un item tc sin tarjeta (tarjeta borrada) se puede editar en descripción', () => {
    const a = eliminarTarjeta(conPendientes(), 't1')
    expect(editarMovimiento(a, 'i1', { descripcion: 'x' }).movimientos[0]?.descripcion).toBe('x')
  })
})

describe('categorías', () => {
  const datosComida: DatosCategoria = {
    nombre: 'Comida',
    icono: 'utensils',
    color: 'durazno',
    presupuesto: 700000,
    avisos: [80, 100],
  }

  const comida: Categoria = {
    id: 'comida',
    ...datosComida,
    sistema: null,
    orden: 2,
  }

  // Varios 0, Casa 1, Comida 2, Ahorro 3, Deuda 4.
  function conComida(p: Partial<Almacen> = {}): Almacen {
    const base = almacenVacio().categorias.map((c) =>
      c.sistema === 'ahorro' || c.sistema === 'deuda' ? { ...c, orden: c.orden + 1 } : c,
    )
    return almacenCon({ categorias: [...base, comida], ...p })
  }

  const datosDe = (c: Categoria): DatosCategoria => ({
    nombre: c.nombre,
    icono: c.icono,
    color: c.color,
    presupuesto: c.presupuesto,
    avisos: c.avisos,
  })

  const ordenes = (a: Almacen): Record<string, number> =>
    Object.fromEntries(a.categorias.map((c) => [c.id, c.orden]))

  it('agregarCategoria la inserta antes de ahorro y deuda, que pasan a 3 y 4', () => {
    const a = almacenVacio()
    const r = inmutable(a, (x) => agregarCategoria(x, { ...datosComida, nombre: '  Comida ' }))
    expect(r.categorias).toHaveLength(5)
    const nueva = r.categorias.find((c) => c.nombre === 'Comida')
    expect(nueva).toMatchObject({
      icono: 'utensils',
      color: 'durazno',
      presupuesto: 700000,
      avisos: [80, 100],
      sistema: null,
      orden: 2,
    })
    expect(typeof nueva?.id).toBe('string')
    expect(['varios', 'casa', 'ahorro', 'deuda']).not.toContain(nueva?.id)
    expect(ordenes(r)).toMatchObject({ varios: 0, casa: 1, ahorro: 3, deuda: 4 })
  })

  it('agregarCategoria normaliza los avisos y genera ids distintos', () => {
    const r1 = agregarCategoria(almacenVacio(), { ...datosComida, avisos: [100, 80, 80] })
    const r2 = agregarCategoria(r1, { ...datosComida, nombre: 'Salidas' })
    const nuevas = r2.categorias.filter((c) => c.sistema === null && c.id !== 'casa')
    expect(nuevas[0]?.avisos).toStrictEqual([80, 100])
    expect(new Set(nuevas.map((c) => c.id)).size).toBe(2)
    expect(ordenes(r2)).toMatchObject({ ahorro: 4, deuda: 5 })
  })

  it('agregarCategoria rechaza un nombre repetido sin distinguir mayúsculas y datos inválidos', () => {
    const a = conComida()
    expect(() => agregarCategoria(a, { ...datosComida, nombre: ' comida' })).toThrow(
      new ErrorAccion('Ya hay una categoría con ese nombre'),
    )
    expect(() => agregarCategoria(a, { ...datosComida, nombre: 'Otra', icono: 'nope' })).toThrow(
      ErrorAccion,
    )
    expect(() => agregarCategoria(a, { ...datosComida, nombre: 'Otra', presupuesto: 1.5 })).toThrow(
      ErrorAccion,
    )
  })

  it('editarCategoria cambia los datos sin tocar id, sistema ni orden', () => {
    const a = conComida()
    const r = inmutable(a, (x) =>
      editarCategoria(x, 'comida', { ...datosComida, nombre: 'Mercado', avisos: [100, 50] }),
    )
    expect(r.categorias.find((c) => c.id === 'comida')).toStrictEqual({
      ...comida,
      nombre: 'Mercado',
      avisos: [50, 100],
    })
    expect(() => editarCategoria(a, 'nope', datosComida)).toThrow(
      new ErrorAccion('Esa categoría no existe'),
    )
    expect(() => editarCategoria(a, 'casa', datosComida)).toThrow(
      'Ya hay una categoría con ese nombre',
    )
  })

  it('editarCategoria rechaza presupuesto en ahorro', () => {
    const a = almacenVacio()
    const ahorro = a.categorias.find((c) => c.id === 'ahorro') as Categoria
    expect(() => editarCategoria(a, 'ahorro', { ...datosDe(ahorro), presupuesto: 100 })).toThrow(
      new ErrorAccion('El ahorro no lleva presupuesto'),
    )
    const r = editarCategoria(a, 'ahorro', { ...datosDe(ahorro), nombre: 'Guardado' })
    expect(r.categorias.find((c) => c.id === 'ahorro')).toMatchObject({
      nombre: 'Guardado',
      sistema: 'ahorro',
    })
  })

  it('editarCategoria con presupuesto null limpia sus avisosDisparados en todos los meses', () => {
    const a = conComida({
      avisosDisparados: {
        '2026-10': { comida: [80] },
        '2026-11': { comida: [80, 100], casa: [80] },
      },
    })
    const r = inmutable(a, (x) =>
      editarCategoria(x, 'comida', { ...datosComida, presupuesto: null }),
    )
    expect(r.categorias.find((c) => c.id === 'comida')?.presupuesto).toBeNull()
    expect(r.avisosDisparados).toStrictEqual({ '2026-11': { casa: [80] } })
  })

  it('editarCategoria con presupuesto conserva sus avisosDisparados', () => {
    const a = conComida({ avisosDisparados: { '2026-11': { comida: [80] } } })
    const r = editarCategoria(a, 'comida', { ...datosComida, presupuesto: 800000 })
    expect(r.avisosDisparados).toStrictEqual({ '2026-11': { comida: [80] } })
  })

  it('eliminarCategoria pasa sus movimientos y fijos a Varios y devuelve cuántos movió', () => {
    const a = conComida({
      movimientos: [
        mov({ id: 'a', categoriaId: 'comida', mes: '2026-10', fecha: '2026-10-05' }),
        mov({ id: 'b', categoriaId: 'comida', mes: '2026-11' }),
        mov({ id: 'c', categoriaId: 'comida', mes: '2026-11' }),
        mov({ id: 'd', categoriaId: 'casa' }),
      ],
      fijos: [fijo({ id: 'f1', categoriaId: 'comida' }), fijo({ id: 'f2', categoriaId: 'casa' })],
      avisosDisparados: {
        '2026-10': { comida: [80] },
        '2026-11': { comida: [80, 100], casa: [80] },
      },
    })
    expect(contarUsoCategoria(a, 'comida')).toStrictEqual({ movimientos: 3, fijos: 1 })
    const { almacen, movidos } = inmutable(a, (x) => eliminarCategoria(x, 'comida'))
    expect(movidos).toStrictEqual({ movimientos: 3, fijos: 1 })
    expect(almacen.movimientos.map((m) => [m.id, m.categoriaId])).toStrictEqual([
      ['a', 'varios'],
      ['b', 'varios'],
      ['c', 'varios'],
      ['d', 'casa'],
    ])
    expect(almacen.fijos.map((f) => [f.id, f.categoriaId])).toStrictEqual([
      ['f1', 'varios'],
      ['f2', 'casa'],
    ])
    expect(almacen.categorias.some((c) => c.id === 'comida')).toBe(false)
    expect(almacen.avisosDisparados).toStrictEqual({ '2026-11': { casa: [80] } })
    expect(ordenes(almacen)).toStrictEqual({ varios: 0, casa: 1, ahorro: 2, deuda: 3 })
  })

  it('eliminarCategoria rechaza las de sistema, varios y las inexistentes', () => {
    const a = conComida()
    for (const id of ['deuda', 'ahorro', 'varios']) {
      expect(() => eliminarCategoria(a, id)).toThrow(
        new ErrorAccion('Esa categoría no se puede eliminar'),
      )
    }
    expect(() => eliminarCategoria(a, 'nope')).toThrow(new ErrorAccion('Esa categoría no existe'))
  })

  it('contarUsoCategoria cuenta 0 si nada la usa', () => {
    expect(contarUsoCategoria(conComida(), 'comida')).toStrictEqual({ movimientos: 0, fijos: 0 })
  })

  it('reordenarCategorias sigue los ids dados y deja ahorro y deuda al final', () => {
    const a = conComida()
    const r = inmutable(a, (x) => reordenarCategorias(x, ['comida', 'varios', 'casa']))
    expect(ordenes(r)).toStrictEqual({ comida: 0, varios: 1, casa: 2, ahorro: 3, deuda: 4 })
    const malos = [
      ['comida', 'varios'],
      ['comida', 'varios', 'casa', 'ahorro'],
      ['comida', 'varios', 'varios'],
      ['comida', 'varios', 'zzz'],
    ]
    for (const ids of malos) {
      expect(() => reordenarCategorias(a, ids)).toThrow(
        new ErrorAccion('Orden de categorías inválido'),
      )
    }
  })
})

describe('subirCategoria / bajarCategoria', () => {
  const ids = ['a', 'b', 'c']
  it('mueven un lugar', () => {
    expect(subirCategoria(ids, 'b')).toStrictEqual(['b', 'a', 'c'])
    expect(bajarCategoria(ids, 'b')).toStrictEqual(['a', 'c', 'b'])
  })
  it('subir la primera no hace nada; bajar la última no hace nada', () => {
    expect(subirCategoria(ids, 'a')).toStrictEqual(ids)
    expect(bajarCategoria(ids, 'c')).toStrictEqual(ids)
  })
  it('id desconocido no cambia nada y no muta la entrada', () => {
    expect(subirCategoria(ids, 'z')).toStrictEqual(ids)
    expect(ids).toStrictEqual(['a', 'b', 'c'])
  })
})

describe('config', () => {
  it('fijarAvisosPorDefecto normaliza; un arreglo vacío quita los avisos por defecto', () => {
    const a = almacenVacio()
    const r = inmutable(a, (x) => fijarAvisosPorDefecto(x, [100, 50, 50]))
    expect(r.config.avisosPorDefecto).toStrictEqual([50, 100])
    expect(fijarAvisosPorDefecto(a, []).config.avisosPorDefecto).toStrictEqual([])
  })

  it('actualizarConfig fusiona superficialmente', () => {
    const a = almacenVacio()
    const r = inmutable(a, (x) => actualizarConfig(x, { nombreUsuario: 'Andrés' }))
    expect(r.config).toStrictEqual({ ...a.config, nombreUsuario: 'Andrés' })
  })
})

describe('ErrorAccion', () => {
  it('es un Error con name ErrorAccion', () => {
    const e = new ErrorAccion('x')
    expect(e).toBeInstanceOf(Error)
    expect(e.name).toBe('ErrorAccion')
  })
})
