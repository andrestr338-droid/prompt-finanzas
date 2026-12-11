import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { DatosMovimiento } from '../lib/acciones'
import { categoriasIniciales } from '../lib/categorias'
import { MENSAJE_LISTA_ACTIVA, MENSAJE_LISTA_ULTIMA } from '../lib/exportar'
import { almacenVacio, archivoDesdeVista, vistaDesdeArchivo } from '../lib/tipos'
import type { Almacen, AlmacenArchivo, Categoria } from '../lib/tipos'
import { iniciarAlmacen, registrarOnAviso, useAlmacen } from './almacen'
import { useAvisos } from './avisos'
import { CLAVE_MIGRADO, CLAVE_RESPALDO_IMPORT, CLAVE_V2 } from './persistencia'
import { useToasts } from './toasts'

const AHORA = new Date(2026, 10, 27, 10, 0)
const MES = '2026-11'

class StorageFalso implements Storage {
  private datos = new Map<string, string>()
  escrituras: string[] = []

  get length(): number {
    return this.datos.size
  }
  clear(): void {
    this.datos.clear()
  }
  getItem(clave: string): string | null {
    return this.datos.get(clave) ?? null
  }
  key(i: number): string | null {
    return [...this.datos.keys()][i] ?? null
  }
  removeItem(clave: string): void {
    this.datos.delete(clave)
  }
  setItem(clave: string, valor: string): void {
    this.escrituras.push(clave)
    this.datos.set(clave, String(valor))
  }
}

class StorageSinRespaldo extends StorageFalso {
  override setItem(clave: string, valor: string): void {
    if (clave === CLAVE_RESPALDO_IMPORT) {
      throw new DOMException('Cuota excedida', 'QuotaExceededError')
    }
    super.setItem(clave, valor)
  }
}

class StorageLleno extends StorageFalso {
  override setItem(): void {
    throw new DOMException('Cuota excedida', 'QuotaExceededError')
  }
}

function gasto(monto: number, extra: Partial<DatosMovimiento> = {}): DatosMovimiento {
  return {
    tipo: 'gasto',
    monto,
    categoriaId: 'varios',
    descripcion: 'Mercado',
    fecha: '2026-11-20',
    mes: MES,
    metodoPago: 'efectivo',
    tarjetaId: null,
    tipoIngreso: null,
    fuente: null,
    ...extra,
  }
}

// El fc_v2 guardado (v5) visto como la lista activa.
function leerV2(s: Storage): Almacen | null {
  const a = JSON.parse(s.getItem(CLAVE_V2) ?? 'null') as AlmacenArchivo | null
  return a === null ? null : vistaDesdeArchivo(a)
}

const opciones = { ventana: null }

const COMIDA: Categoria = {
  id: 'comida',
  nombre: 'Comida',
  icono: 'utensils',
  color: 'durazno',
  presupuesto: 700000,
  avisos: [80, 100],
  sistema: null,
  orden: 1,
}

// Inicia con Comida (700.000, avisos 80/100) entre Varios y Casa, y el interruptor encendido.
function iniciarConComida(s: Storage = new StorageFalso()): void {
  iniciarAlmacen(s, AHORA, opciones)
  const e = useAlmacen.getState()
  const resto = e.categorias.map((c) => (c.orden >= 1 ? { ...c, orden: c.orden + 1 } : c))
  useAlmacen.setState({
    categorias: [...resto, COMIDA].sort((a, b) => a.orden - b.orden),
    config: { ...e.config, notificacionesPresupuesto: true, modo: 'avanzada' },
  })
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(AHORA)
  useToasts.getState().cerrar()
  useAvisos.getState().cerrar()
  registrarOnAviso(() => {})
})
afterEach(() => {
  vi.useRealTimers()
})

describe('iniciarAlmacen', () => {
  it('carga, marca cargado y origenCarga', () => {
    const s = new StorageFalso()
    expect(useAlmacen.getState().cargado).toBe(false)
    const r = iniciarAlmacen(s, AHORA, opciones)
    expect(r.origen).toBe('vacio')
    const e = useAlmacen.getState()
    expect(e.cargado).toBe(true)
    expect(e.origenCarga).toBe('vacio')
    expect(e.movimientos).toEqual([])
  })

  it('con fc_v2 guardado → origen v2 y estado igual al guardado', () => {
    const s = new StorageFalso()
    const a = almacenVacio()
    const guardado: Almacen = { ...a, config: { ...a.config, nombreUsuario: 'Ana' } }
    s.setItem(CLAVE_V2, JSON.stringify(archivoDesdeVista(guardado, {})))
    iniciarAlmacen(s, AHORA, opciones)
    expect(useAlmacen.getState().origenCarga).toBe('v2')
    expect(useAlmacen.getState().config.nombreUsuario).toBe('Ana')
  })
})

describe('acciones del store', () => {
  it('agregar un gasto programa fc_v2 a los 150 ms', () => {
    const s = new StorageFalso()
    iniciarAlmacen(s, AHORA, opciones)
    const mov = useAlmacen.getState().agregarMovimiento(gasto(420000))
    expect(mov?.monto).toBe(420000)
    s.escrituras = []
    vi.advanceTimersByTime(149)
    expect(s.escrituras).toEqual([])
    vi.advanceTimersByTime(1)
    expect(s.escrituras).toEqual([CLAVE_V2])
    expect(leerV2(s)?.movimientos.map((m) => m.id)).toEqual([mov?.id])
  })

  it('monto inválido → toast de alerta y estado sin cambios', () => {
    const s = new StorageFalso()
    iniciarAlmacen(s, AHORA, opciones)
    const antes = useAlmacen.getState().movimientos
    const r = useAlmacen.getState().agregarMovimiento(gasto(-5))
    expect(r).toBeUndefined()
    expect(useToasts.getState().actual).toMatchObject({
      mensaje: 'El monto debe ser un número entero mayor que 0',
      tipo: 'alerta',
    })
    expect(useAlmacen.getState().movimientos).toBe(antes)
    s.escrituras = []
    vi.advanceTimersByTime(1000)
    expect(s.escrituras).toEqual([])
  })

  it('errores que no son ErrorAccion se propagan', () => {
    iniciarAlmacen(new StorageFalso(), AHORA, opciones)
    const ctx = {
      ahora: AHORA,
      nuevoId: () => {
        throw new TypeError('roto')
      },
    }
    expect(() => useAlmacen.getState().agregarMovimiento(gasto(1000), ctx)).toThrow(TypeError)
  })

  it('cambiar solo `cargado` no programa escritura', () => {
    const s = new StorageFalso()
    iniciarAlmacen(s, AHORA, opciones)
    s.escrituras = []
    useAlmacen.setState({ cargado: true, origenCarga: 'v2' })
    vi.advanceTimersByTime(1000)
    expect(s.escrituras).toEqual([])
  })

  it('si la escritura falla → toast "No se pudo guardar"', () => {
    const s = new StorageLleno()
    iniciarAlmacen(s, AHORA, opciones)
    useAlmacen.getState().agregarMovimiento(gasto(1000))
    vi.advanceTimersByTime(150)
    expect(useToasts.getState().actual).toMatchObject({
      mensaje: 'No se pudo guardar. Exporta un respaldo.',
      tipo: 'alerta',
    })
  })

  it('reiniciar destruye el persistor anterior (no escribe en el storage viejo)', () => {
    const viejo = new StorageFalso()
    iniciarAlmacen(viejo, AHORA, opciones)
    const nuevo = new StorageFalso()
    iniciarAlmacen(nuevo, AHORA, opciones)
    viejo.escrituras = []
    nuevo.escrituras = []
    useAlmacen.getState().agregarMovimiento(gasto(1000))
    vi.advanceTimersByTime(150)
    expect(viejo.escrituras).toEqual([])
    expect(nuevo.escrituras).toEqual([CLAVE_V2])
  })
})

describe('corregirSaldoDeuda devuelve si se aplicó', () => {
  it('true al corregir; false (y toast) si la deuda no existe', () => {
    iniciarAlmacen(new StorageFalso(), AHORA, opciones)
    useAlmacen.getState().agregarDeuda({
      nombre: 'Banco',
      tipo: 'bancario',
      saldoTotal: 1_000_000,
      saldoRegistrado: 1_000_000,
      tasaInteres: 1,
      cuotaMensual: 100_000,
      cuotaManejo: 0,
      fechaInicio: '2026-11-01',
      notas: '',
    })
    const id = useAlmacen.getState().deudas[0]?.id ?? ''
    expect(useAlmacen.getState().corregirSaldoDeuda(id, 0)).toBe(true)
    expect(useAlmacen.getState().deudas[0]?.saldoRegistrado).toBe(0)
    const antes = useAlmacen.getState().deudas
    expect(useAlmacen.getState().corregirSaldoDeuda('no-existe', 5)).toBe(false)
    expect(useAlmacen.getState().deudas).toBe(antes)
    expect(useToasts.getState().actual).toMatchObject({ tipo: 'alerta' })
  })
})

describe('reemplazar, rehacer y borrar', () => {
  it('reemplazarAlmacen con el almacén vacío no escribe respaldo y reemplaza', () => {
    const s = new StorageSinRespaldo()
    iniciarAlmacen(s, AHORA, opciones)
    s.escrituras = []
    const importado = { ...almacenVacio(), tarjetas: [{ id: 't1', nombre: 'Visa' }] }
    expect(useAlmacen.getState().reemplazarAlmacen(archivoDesdeVista(importado, {}))).toBe(true)
    expect(s.getItem(CLAVE_RESPALDO_IMPORT)).toBeNull()
    expect(useAlmacen.getState().tarjetas).toEqual(importado.tarjetas)
    vi.advanceTimersByTime(150)
    expect(s.escrituras).toEqual([CLAVE_V2])
  })

  it('reemplazarAlmacen guarda el respaldo previo y reemplaza', () => {
    const s = new StorageFalso()
    iniciarAlmacen(s, AHORA, opciones)
    const mov = useAlmacen.getState().agregarMovimiento(gasto(1000))
    const importado = almacenVacio()
    expect(useAlmacen.getState().reemplazarAlmacen(archivoDesdeVista(importado, {}))).toBe(true)
    const respaldo = JSON.parse(s.getItem(CLAVE_RESPALDO_IMPORT) ?? 'null') as AlmacenArchivo
    expect(respaldo.datos.personal?.movimientos.map((m) => m.id)).toEqual([mov?.id])
    expect(useAlmacen.getState().movimientos).toEqual([])
    vi.advanceTimersByTime(150)
    expect(leerV2(s)).toEqual(importado)
  })

  it('reemplazarAlmacen aborta si no se puede guardar el respaldo', () => {
    const s = new StorageSinRespaldo()
    iniciarAlmacen(s, AHORA, opciones)
    const mov = useAlmacen.getState().agregarMovimiento(gasto(1000))
    vi.advanceTimersByTime(150)
    const antes = useAlmacen.getState().movimientos
    s.escrituras = []
    expect(useAlmacen.getState().reemplazarAlmacen(archivoDesdeVista(almacenVacio(), {}))).toBe(
      false,
    )
    expect(useToasts.getState().actual).toMatchObject({
      mensaje: 'No se pudo guardar la copia de seguridad. No se importó nada.',
      tipo: 'alerta',
    })
    expect(useAlmacen.getState().movimientos).toBe(antes)
    vi.advanceTimersByTime(1000)
    expect(s.escrituras).toEqual([])
    expect(leerV2(s)?.movimientos.map((m) => m.id)).toEqual([mov?.id])
  })

  it('borrarTodo vacía el estado y fc_v2; no toca claves v1', () => {
    const s = new StorageFalso()
    s.setItem('fc_transacciones', '[]')
    s.setItem(CLAVE_MIGRADO, '2026-01-01T00:00:00.000Z')
    iniciarAlmacen(s, AHORA, opciones)
    useAlmacen.getState().agregarMovimiento(gasto(1000))
    useAlmacen.getState().borrarTodo()
    expect(useAlmacen.getState().movimientos).toEqual([])
    vi.advanceTimersByTime(150)
    // creadaEn de la lista depende del reloj: se compara todo lo demás.
    expect({ ...leerV2(s), listas: [] }).toEqual({ ...almacenVacio(), listas: [] })
    expect(s.getItem('fc_transacciones')).toBe('[]')
  })

  it('rehacerMigracion vuelve a migrar desde v1', () => {
    const s = new StorageFalso()
    const tx = [{ id: 'p1', tipo: 'gasto', monto: 10000, categoria: 'comida', fecha: '2026-11-02' }]
    s.setItem('fc_transacciones', JSON.stringify(tx))
    iniciarAlmacen(s, AHORA, opciones)
    expect(useAlmacen.getState().origenCarga).toBe('migrado')
    useAlmacen.getState().borrarTodo()
    expect(useAlmacen.getState().movimientos).toEqual([])
    useAlmacen.getState().rehacerMigracion()
    expect(useAlmacen.getState().origenCarga).toBe('migrado')
    expect(useAlmacen.getState().movimientos.map((m) => m.id)).toEqual(['p1'])
    expect(s.getItem('fc_transacciones')).toBe(JSON.stringify(tx))
  })
})

describe('avisos de presupuesto', () => {
  it('en modo Simple no avisa ni marca; al pasar a Avanzada el mismo gasto sí dispara', () => {
    iniciarConComida()
    useAlmacen.getState().actualizarConfig({ modo: 'simple' })
    const onAviso = vi.fn()
    registrarOnAviso(onAviso)
    const mov = useAlmacen.getState().agregarMovimiento(gasto(720000, { categoriaId: 'comida' }))
    expect(useAvisos.getState().actual).toBeNull()
    expect(onAviso).not.toHaveBeenCalled()
    expect(useAlmacen.getState().avisosDisparados).toEqual({})
    // Mismo store: se pasa a Avanzada y un gasto equivalente (desde cero) sí dispara y marca.
    useAlmacen.getState().actualizarConfig({ modo: 'avanzada' })
    useAlmacen.getState().eliminarMovimiento(mov?.id ?? '')
    useAlmacen.getState().agregarMovimiento(gasto(720000, { categoriaId: 'comida' }))
    expect(useAvisos.getState().actual?.titulo).toBe('Comida al 100 %')
    expect(useAlmacen.getState().avisosDisparados['2026-11']?.['comida']).toEqual([80, 100])
    expect(onAviso).toHaveBeenCalledTimes(1)
  })

  it('720.000 en Comida (700.000, avisos 80/100) → un aviso "al 100 %", marca ambos y notifica', () => {
    const s = new StorageFalso()
    iniciarConComida(s)
    const onAviso = vi.fn()
    registrarOnAviso(onAviso)
    useAlmacen.getState().agregarMovimiento(gasto(720000, { categoriaId: 'comida' }))
    expect(useAvisos.getState().actual).toMatchObject({
      titulo: 'Comida al 100 %',
      cuerpo: 'Llevas $ 720.000 de $ 700.000 en noviembre',
      categoriaId: 'comida',
      icono: 'utensils',
      mes: '2026-11',
    })
    expect(useAlmacen.getState().avisosDisparados['2026-11']?.['comida']).toEqual([80, 100])
    expect(onAviso).toHaveBeenCalledTimes(1)
    expect(onAviso).toHaveBeenCalledWith(
      'Comida al 100 %',
      'Llevas $ 720.000 de $ 700.000 en noviembre',
      { tag: 'presupuesto-comida-2026-11-100', silent: false },
    )
    expect(useToasts.getState().actual).toBeNull()
    vi.advanceTimersByTime(150)
    expect(leerV2(s)?.avisosDisparados).toEqual({ '2026-11': { comida: [80, 100] } })
  })

  it('bajar y volver a subir el mismo mes no repite el aviso', () => {
    iniciarConComida()
    const mov = useAlmacen.getState().agregarMovimiento(gasto(720000, { categoriaId: 'comida' }))
    const id = useAvisos.getState().actual?.id
    expect(id).toBeDefined()
    useAlmacen.getState().editarMovimiento(mov?.id ?? '', { monto: 300000 })
    useAlmacen.getState().editarMovimiento(mov?.id ?? '', { monto: 720000 })
    expect(useAvisos.getState().actual?.id).toBe(id)
    expect(useAlmacen.getState().avisosDisparados['2026-11']?.['comida']).toEqual([80, 100])
  })

  it('editarMovimiento se evalúa contra la categoría de destino', () => {
    iniciarConComida()
    const mov = useAlmacen.getState().agregarMovimiento(gasto(600000))
    expect(useAvisos.getState().actual).toBeNull()
    useAlmacen.getState().editarMovimiento(mov?.id ?? '', { categoriaId: 'comida' })
    expect(useAvisos.getState().actual?.titulo).toBe('Comida al 80 %')
    expect(useAlmacen.getState().avisosDisparados['2026-11']?.['comida']).toEqual([80])
  })

  it('el aviso lleva el mes del gasto, no el mes actual', () => {
    iniciarConComida()
    useAlmacen
      .getState()
      .agregarMovimiento(
        gasto(600000, { categoriaId: 'comida', mes: '2026-10', fecha: '2026-10-20' }),
      )
    expect(useAvisos.getState().actual).toMatchObject({ categoriaId: 'comida', mes: '2026-10' })
  })

  it('editarMovimiento se evalúa contra el mes de destino', () => {
    iniciarConComida()
    useAlmacen.getState().agregarMovimiento(gasto(500000, { categoriaId: 'comida' }))
    const mov = useAlmacen
      .getState()
      .agregarMovimiento(
        gasto(100000, { categoriaId: 'comida', mes: '2026-10', fecha: '2026-10-20' }),
      )
    expect(useAvisos.getState().actual).toBeNull()
    useAlmacen.getState().editarMovimiento(mov?.id ?? '', { mes: '2026-11' })
    expect(useAvisos.getState().actual?.titulo).toBe('Comida al 80 %')
    expect(useAlmacen.getState().avisosDisparados['2026-11']?.['comida']).toEqual([80])
  })

  it('sin presupuesto o sin cruzar → sin aviso ni marca', () => {
    iniciarConComida()
    useAlmacen.getState().agregarMovimiento(gasto(5000000))
    useAlmacen.getState().agregarMovimiento(gasto(100000, { categoriaId: 'comida' }))
    expect(useAvisos.getState().actual).toBeNull()
    expect(useAlmacen.getState().avisosDisparados).toEqual({})
  })

  it('un ingreso no evalúa avisos', () => {
    iniciarConComida()
    useAlmacen.getState().agregarMovimiento({
      ...gasto(900000),
      tipo: 'ingreso',
      categoriaId: null,
      tipoIngreso: 'variable',
      fuente: 'Venta',
    })
    expect(useAvisos.getState().actual).toBeNull()
  })

  it('tildarFijo que cruza el 80 % → aviso', () => {
    iniciarConComida()
    useAlmacen
      .getState()
      .agregarFijo({ nombre: 'Mercado mes', monto: 600000, categoriaId: 'comida', desde: MES })
    const fijoId = useAlmacen.getState().fijos[0]?.id ?? ''
    useAlmacen.getState().tildarFijo(fijoId, MES)
    expect(useAvisos.getState().actual?.titulo).toBe('Comida al 80 %')
    expect(useAlmacen.getState().avisosDisparados['2026-11']?.['comida']).toEqual([80])
  })

  it('pagarTarjeta con Deuda presupuestada → sin aviso (v2.1.1: el pago no cuenta en presupuestos)', () => {
    iniciarConComida()
    const e = useAlmacen.getState()
    useAlmacen.setState({
      corteTarjeta: '2026-12', // noviembre en régimen antiguo: el pago es un movimiento en Deuda
      categorias: e.categorias.map((c) => (c.id === 'deuda' ? { ...c, presupuesto: 500000 } : c)),
    })
    useAlmacen.getState().agregarTarjeta('Visa')
    const tarjetaId = useAlmacen.getState().tarjetas[0]?.id ?? ''
    useAlmacen.getState().agregarMovimiento(gasto(450000, { metodoPago: 'tc', tarjetaId }))
    expect(useAvisos.getState().actual).toBeNull()
    useAlmacen.getState().pagarTarjeta(tarjetaId, MES)
    expect(useAvisos.getState().actual).toBeNull()
    expect(useAlmacen.getState().avisosDisparados['2026-11']?.['deuda']).toBeUndefined()
  })

  it('pagarTarjeta en mes nuevo con Deuda presupuestada → marca sin aviso ni movimiento', () => {
    iniciarConComida()
    const e = useAlmacen.getState()
    useAlmacen.setState({
      corteTarjeta: MES,
      categorias: e.categorias.map((c) => (c.id === 'deuda' ? { ...c, presupuesto: 500000 } : c)),
    })
    useAlmacen.getState().agregarTarjeta('Visa')
    const tarjetaId = useAlmacen.getState().tarjetas[0]?.id ?? ''
    useAlmacen.getState().agregarMovimiento(gasto(450000, { metodoPago: 'tc', tarjetaId }))
    const r = useAlmacen.getState().pagarTarjeta(tarjetaId, MES)
    expect(r?.movimiento).toBeNull()
    expect(r?.pago).toMatchObject({ tarjetaId, mes: MES })
    expect(useAvisos.getState().actual).toBeNull()
    expect(useAlmacen.getState().avisosDisparados['2026-11']?.['deuda']).toBeUndefined()
  })

  it('mes nuevo: la marca se guarda en fc_v2 y deshacerPagoTarjeta la quita', () => {
    const s = new StorageFalso()
    iniciarConComida(s)
    useAlmacen.setState({ corteTarjeta: MES })
    useAlmacen.getState().agregarTarjeta('Visa')
    const tarjetaId = useAlmacen.getState().tarjetas[0]?.id ?? ''
    useAlmacen.getState().agregarMovimiento(gasto(450000, { metodoPago: 'tc', tarjetaId }))
    const r = useAlmacen.getState().pagarTarjeta(tarjetaId, MES)
    const pagoId = r?.pago?.id ?? ''
    expect(pagoId).not.toBe('')
    expect(useAlmacen.getState().movimientos[0]?.pagadoCon).toBe(pagoId)
    vi.advanceTimersByTime(200)
    expect(leerV2(s)?.pagosTarjeta).toHaveLength(1)
    useAlmacen.getState().deshacerPagoTarjeta(pagoId)
    expect(useAlmacen.getState().pagosTarjeta).toStrictEqual([])
    expect(useAlmacen.getState().movimientos[0]?.pagadoCon).toBeNull()
  })

  it('con el interruptor apagado el aviso flotante sale igual y onAviso no se llama', () => {
    iniciarConComida()
    const e = useAlmacen.getState()
    useAlmacen.setState({ config: { ...e.config, notificacionesPresupuesto: false } })
    const onAviso = vi.fn()
    registrarOnAviso(onAviso)
    useAlmacen.getState().agregarMovimiento(gasto(600000, { categoriaId: 'comida' }))
    expect(useAvisos.getState().actual?.titulo).toBe('Comida al 80 %')
    expect(useAlmacen.getState().avisosDisparados['2026-11']?.['comida']).toEqual([80])
    expect(onAviso).not.toHaveBeenCalled()
  })

  it('sin sonido → notificación silenciosa', () => {
    iniciarConComida()
    const e = useAlmacen.getState()
    useAlmacen.setState({ config: { ...e.config, sonidoAvisos: false } })
    const onAviso = vi.fn()
    registrarOnAviso(onAviso)
    useAlmacen.getState().agregarMovimiento(gasto(600000, { categoriaId: 'comida' }))
    expect(onAviso).toHaveBeenCalledWith('Comida al 80 %', expect.any(String), {
      tag: 'presupuesto-comida-2026-11-80',
      silent: true,
    })
  })

  it('al evaluar se podan los meses viejos de avisosDisparados', () => {
    iniciarConComida()
    useAlmacen.setState({
      avisosDisparados: { '2026-01': { comida: [80] }, '2026-09': { comida: [100] } },
    })
    useAlmacen.getState().agregarMovimiento(gasto(600000, { categoriaId: 'comida' }))
    expect(useAlmacen.getState().avisosDisparados).toEqual({
      '2026-09': { comida: [100] },
      '2026-11': { comida: [80] },
    })
  })

  it('probarAviso con la primera categoría presupuestada: al 80 %, sin marcar', () => {
    iniciarConComida()
    const onAviso = vi.fn()
    registrarOnAviso(onAviso)
    useAlmacen.getState().probarAviso()
    expect(useAvisos.getState().actual).toMatchObject({
      titulo: 'Comida al 80 %',
      cuerpo: 'Llevas $ 560.000 de $ 700.000 en noviembre',
      categoriaId: 'comida',
      mes: '2026-11',
    })
    expect(onAviso).toHaveBeenCalledTimes(1)
    expect(useAlmacen.getState().avisosDisparados).toEqual({})
  })

  it('probarAviso sin presupuestos usa Varios con valores de ejemplo', () => {
    iniciarAlmacen(new StorageFalso(), AHORA, opciones)
    const onAviso = vi.fn()
    registrarOnAviso(onAviso)
    useAlmacen.getState().probarAviso()
    expect(useAvisos.getState().actual).toMatchObject({
      titulo: 'Varios al 80 %',
      cuerpo: 'Llevas $ 560.000 de $ 700.000 en noviembre',
      categoriaId: 'varios',
      icono: 'receipt',
      mes: '2026-11',
    })
    expect(onAviso).not.toHaveBeenCalled() // interruptor apagado por defecto
    expect(useAlmacen.getState().avisosDisparados).toEqual({})
    expect(useAlmacen.getState().categorias.find((c) => c.id === 'varios')?.presupuesto).toBeNull()
  })
})

describe('categorías en el store', () => {
  const datos = {
    nombre: 'Transporte',
    icono: 'utensils',
    color: 'azul' as const,
    presupuesto: 200000,
  }

  it('agregarCategoria la guarda en fc_v2; un nombre repetido → false y toast', () => {
    const s = new StorageFalso()
    iniciarAlmacen(s, AHORA, opciones)
    expect(useAlmacen.getState().agregarCategoria({ ...datos, avisos: [80, 100] })).toBe(true)
    vi.advanceTimersByTime(150)
    expect(leerV2(s)?.categorias.map((c) => c.nombre)).toContain('Transporte')
    expect(useAlmacen.getState().agregarCategoria({ ...datos, avisos: [80, 100] })).toBe(false)
    expect(useToasts.getState().actual).toMatchObject({ tipo: 'alerta' })
  })

  it('editarCategoria devuelve si se aplicó', () => {
    iniciarConComida()
    expect(
      useAlmacen
        .getState()
        .editarCategoria('comida', { ...datos, nombre: 'Mercado', avisos: [50] }),
    ).toBe(true)
    expect(useAlmacen.getState().categorias.find((c) => c.id === 'comida')?.nombre).toBe('Mercado')
    expect(useAlmacen.getState().editarCategoria('no-existe', { ...datos, avisos: [] })).toBe(false)
  })

  it('eliminarCategoria devuelve el conteo y la categoría desaparece', () => {
    iniciarConComida()
    useAlmacen.getState().agregarMovimiento(gasto(1000, { categoriaId: 'comida' }))
    useAlmacen.getState().agregarMovimiento(gasto(2000, { categoriaId: 'comida' }))
    useAlmacen
      .getState()
      .agregarFijo({ nombre: 'Mercado', monto: 1000, categoriaId: 'comida', desde: MES })
    expect(useAlmacen.getState().contarUsoCategoria('comida')).toEqual({ movimientos: 2, fijos: 1 })
    expect(useAlmacen.getState().eliminarCategoria('comida')).toEqual({ movimientos: 2, fijos: 1 })
    const e = useAlmacen.getState()
    expect(e.categorias.some((c) => c.id === 'comida')).toBe(false)
    expect(e.movimientos.every((m) => m.categoriaId === 'varios')).toBe(true)
    expect(useAlmacen.getState().eliminarCategoria('varios')).toBeUndefined()
    expect(useToasts.getState().actual).toMatchObject({ tipo: 'alerta' })
  })

  it('reordenarCategorias y fijarAvisosPorDefecto', () => {
    iniciarConComida()
    expect(useAlmacen.getState().reordenarCategorias(['casa', 'comida', 'varios'])).toBe(true)
    expect(useAlmacen.getState().categorias.map((c) => c.id)).toEqual([
      'casa',
      'comida',
      'varios',
      'ahorro',
      'deuda',
    ])
    expect(useAlmacen.getState().reordenarCategorias(['casa'])).toBe(false)
    expect(useAlmacen.getState().fijarAvisosPorDefecto([100, 50])).toBe(true)
    expect(useAlmacen.getState().config.avisosPorDefecto).toEqual([50, 100])
  })
})

describe('toasts', () => {
  it('se cierra solo a los 2.500 ms y uno nuevo reinicia el temporizador', () => {
    useToasts.getState().mostrar('Hola')
    expect(useToasts.getState().actual).toMatchObject({ mensaje: 'Hola', tipo: 'normal' })
    vi.advanceTimersByTime(2000)
    useToasts.getState().mostrar('Otro', 'alerta')
    vi.advanceTimersByTime(2000)
    expect(useToasts.getState().actual?.mensaje).toBe('Otro')
    vi.advanceTimersByTime(500)
    expect(useToasts.getState().actual).toBeNull()
  })
})

describe('fijos automáticos en el store', () => {
  const datos = { nombre: 'Arriendo', monto: 1200000, categoriaId: 'varios', desde: '2026-10' }

  it('agregar un fijo automático registra el mes y avisa con "Ver" → /fijos', () => {
    iniciarAlmacen(new StorageFalso(), AHORA, opciones)
    useAlmacen.getState().agregarFijo({ ...datos, automatico: true, dia: 5 })
    const e = useAlmacen.getState()
    expect(e.fijos[0]!.automaticoDesde).toBe(MES)
    expect(e.fijos[0]!.pagos).toMatchObject([{ mes: MES, fecha: '2026-11-05', automatico: true }])
    expect(e.movimientos).toHaveLength(1)
    expect(useToasts.getState().actual).toMatchObject({
      mensaje: 'Se registró 1 fijo: Arriendo',
      accion: { texto: 'Ver', to: '/fijos' },
    })
    // Un toast con acción dura 5 s; los demás 2,5 s.
    vi.advanceTimersByTime(2600)
    expect(useToasts.getState().actual).not.toBeNull()
    vi.advanceTimersByTime(2500)
    expect(useToasts.getState().actual).toBeNull()
  })

  it('registrarAutomaticos(hoy) devuelve cuántos registró y no duplica', () => {
    iniciarAlmacen(new StorageFalso(), AHORA, opciones)
    useAlmacen.getState().agregarFijo({ ...datos, automatico: true, dia: 28 })
    expect(useAlmacen.getState().movimientos).toHaveLength(0)
    expect(useAlmacen.getState().registrarAutomaticos('2026-11-28')).toBe(1)
    expect(useAlmacen.getState().registrarAutomaticos('2026-11-28')).toBe(0)
    expect(useAlmacen.getState().movimientos).toHaveLength(1)
  })

  it('avisos de presupuesto: un fijo automático que cruza el 100 % avisa una vez (avanzada)', () => {
    iniciarConComida()
    const onAviso = vi.fn()
    registrarOnAviso(onAviso)
    useAlmacen
      .getState()
      .agregarFijo({
        ...datos,
        monto: 720000,
        categoriaId: 'comida',
        desde: MES,
        automatico: true,
        dia: 5,
      })
    expect(onAviso).toHaveBeenCalledTimes(1)
    expect(useAvisos.getState().actual?.titulo).toBe('Comida al 100 %')
    expect(useAlmacen.getState().avisosDisparados[MES]?.['comida']).toEqual([80, 100])
    expect(useAlmacen.getState().registrarAutomaticos()).toBe(0)
    expect(onAviso).toHaveBeenCalledTimes(1)
  })

  it('avisos de presupuesto: en Simple no dispara nada', () => {
    iniciarConComida()
    useAlmacen.getState().actualizarConfig({ modo: 'simple' })
    const onAviso = vi.fn()
    registrarOnAviso(onAviso)
    useAlmacen
      .getState()
      .agregarFijo({
        ...datos,
        monto: 720000,
        categoriaId: 'comida',
        desde: MES,
        automatico: true,
        dia: 5,
      })
    expect(useAlmacen.getState().movimientos).toHaveLength(1)
    expect(onAviso).not.toHaveBeenCalled()
    expect(useAlmacen.getState().avisosDisparados).toEqual({})
  })

  it('al arrancar registra los pendientes', () => {
    const s = new StorageFalso()
    iniciarAlmacen(s, AHORA, opciones)
    useAlmacen.getState().agregarFijo({ ...datos, automatico: true, dia: 28 })
    vi.advanceTimersByTime(5000)
    iniciarAlmacen(s, new Date(2026, 10, 29, 9, 0), opciones)
    expect(useAlmacen.getState().movimientos).toHaveLength(1)
  })
})

describe('listas múltiples', () => {
  it('crearLista activa la nueva, vacía y con las categorías iniciales; la otra conserva sus datos', () => {
    iniciarAlmacen(new StorageFalso(), AHORA, opciones)
    const mov = useAlmacen.getState().agregarMovimiento(gasto(1000))
    const id = useAlmacen.getState().crearLista({ nombre: 'Empresa', icono: 'briefcase' })
    const e = useAlmacen.getState()
    expect(id).toBeDefined()
    expect(e.listaActiva).toBe(id)
    expect(e.listas.map((l) => l.nombre)).toEqual(['Personal', 'Empresa'])
    expect(e.listas[1]?.icono).toBe('briefcase')
    expect(e.movimientos).toEqual([])
    expect(e.categorias).toEqual(categoriasIniciales())
    expect(e.otrasListas.personal?.movimientos.map((m) => m.id)).toEqual([mov?.id])
  })

  it('cambiarLista guarda la activa en otrasListas y carga la elegida', () => {
    iniciarAlmacen(new StorageFalso(), AHORA, opciones)
    const mov = useAlmacen.getState().agregarMovimiento(gasto(1000))
    const id = useAlmacen.getState().crearLista({ nombre: 'Empresa', icono: 'briefcase' }) as string
    const otra = useAlmacen.getState().agregarMovimiento(gasto(5000))
    expect(useAlmacen.getState().cambiarLista('personal')).toBe(true)
    const e = useAlmacen.getState()
    expect(e.listaActiva).toBe('personal')
    expect(e.movimientos.map((m) => m.id)).toEqual([mov?.id])
    expect(Object.keys(e.otrasListas)).toEqual([id])
    expect(e.otrasListas[id]?.movimientos.map((m) => m.id)).toEqual([otra?.id])
    expect(useAlmacen.getState().cambiarLista('no-existe')).toBe(false)
  })

  it('cambiarLista registra de inmediato los automáticos de la lista que se activa', () => {
    iniciarAlmacen(new StorageFalso(), AHORA, opciones)
    const id = useAlmacen.getState().crearLista({ nombre: 'Empresa', icono: 'briefcase' }) as string
    useAlmacen.setState({
      fijos: [
        {
          id: 'fa',
          nombre: 'Hosting',
          monto: 50000,
          categoriaId: 'varios',
          origen: 'manual',
          deudaId: null,
          desde: MES,
          hasta: null,
          pagos: [],
          automatico: true,
          dia: 5,
          automaticoDesde: MES,
          omitidos: [],
        },
      ],
    })
    useAlmacen.getState().cambiarLista('personal')
    expect(useAlmacen.getState().movimientos).toHaveLength(0)
    useToasts.getState().cerrar()
    expect(useAlmacen.getState().cambiarLista(id)).toBe(true)
    const e = useAlmacen.getState()
    expect(e.fijos[0]?.pagos).toHaveLength(1)
    expect(e.movimientos).toHaveLength(1)
    expect(useToasts.getState().actual?.accion?.texto).toBe('Ver')
  })

  it('reemplazarAlmacen registra los automáticos del archivo importado', () => {
    iniciarAlmacen(new StorageFalso(), AHORA, opciones)
    const base = almacenVacio()
    const importado: Almacen = {
      ...base,
      fijos: [
        {
          id: 'fa',
          nombre: 'Hosting',
          monto: 50000,
          categoriaId: 'varios',
          origen: 'manual',
          deudaId: null,
          desde: MES,
          hasta: null,
          pagos: [],
          automatico: true,
          dia: 5,
          automaticoDesde: MES,
          omitidos: [],
        },
      ],
    }
    expect(useAlmacen.getState().reemplazarAlmacen(archivoDesdeVista(importado, {}))).toBe(true)
    const e = useAlmacen.getState()
    expect(e.fijos[0]?.pagos).toHaveLength(1)
    expect(e.movimientos).toHaveLength(1)
    expect(useToasts.getState().actual?.accion?.texto).toBe('Ver')
  })

  it('agregarMovimiento tras cambiar de lista cae en la nueva', () => {
    iniciarAlmacen(new StorageFalso(), AHORA, opciones)
    useAlmacen.getState().agregarMovimiento(gasto(1000))
    useAlmacen.getState().crearLista({ nombre: 'Empresa', icono: 'briefcase' })
    useAlmacen.getState().agregarMovimiento(gasto(2000))
    expect(useAlmacen.getState().movimientos).toHaveLength(1)
    expect(useAlmacen.getState().otrasListas.personal?.movimientos).toHaveLength(1)
  })

  it('un nombre repetido sin distinguir mayúsculas → false y toast', () => {
    iniciarAlmacen(new StorageFalso(), AHORA, opciones)
    useAlmacen.getState().crearLista({ nombre: 'Empresa', icono: 'briefcase' })
    expect(useAlmacen.getState().crearLista({ nombre: 'empresa', icono: 'user' })).toBeUndefined()
    expect(useToasts.getState().actual).toMatchObject({
      mensaje: 'Ya existe una lista con ese nombre',
      tipo: 'alerta',
    })
    expect(useAlmacen.getState().listas).toHaveLength(2)
  })

  it('nombre vacío o de más de 24 caracteres → rechazado', () => {
    iniciarAlmacen(new StorageFalso(), AHORA, opciones)
    expect(useAlmacen.getState().crearLista({ nombre: '  ', icono: 'user' })).toBeUndefined()
    expect(
      useAlmacen.getState().crearLista({ nombre: 'x'.repeat(25), icono: 'user' }),
    ).toBeUndefined()
    expect(useAlmacen.getState().listas).toHaveLength(1)
  })

  it('editarLista cambia nombre e icono; no permite repetir el de otra', () => {
    iniciarAlmacen(new StorageFalso(), AHORA, opciones)
    const id = useAlmacen.getState().crearLista({ nombre: 'Empresa', icono: 'briefcase' }) as string
    expect(useAlmacen.getState().editarLista(id, { nombre: 'Negocio', icono: 'user' })).toBe(true)
    expect(useAlmacen.getState().listas[1]).toMatchObject({ nombre: 'Negocio', icono: 'user' })
    expect(useAlmacen.getState().editarLista(id, { nombre: 'PERSONAL', icono: 'user' })).toBe(false)
    expect(useAlmacen.getState().editarLista(id, { nombre: 'negocio', icono: 'user' })).toBe(true)
  })

  it('eliminarLista: la activa → false con aviso; la última → false con aviso; otra → desaparece', () => {
    iniciarAlmacen(new StorageFalso(), AHORA, opciones)
    expect(useAlmacen.getState().eliminarLista('personal')).toBe(false)
    expect(useToasts.getState().actual).toMatchObject({ mensaje: MENSAJE_LISTA_ULTIMA })
    const id = useAlmacen.getState().crearLista({ nombre: 'Empresa', icono: 'briefcase' }) as string
    expect(useAlmacen.getState().eliminarLista(id)).toBe(false)
    expect(useToasts.getState().actual).toMatchObject({ mensaje: MENSAJE_LISTA_ACTIVA })
    expect(useAlmacen.getState().eliminarLista('personal')).toBe(true)
    expect(useAlmacen.getState().listas.map((l) => l.id)).toEqual([id])
    expect(useAlmacen.getState().otrasListas).toEqual({})
  })

  it('avisosDisparados viajan con su lista', () => {
    iniciarAlmacen(new StorageFalso(), AHORA, opciones)
    const marcas = { '2026-11': { varios: [80 as const] } }
    useAlmacen.setState({ avisosDisparados: marcas })
    useAlmacen.getState().crearLista({ nombre: 'Empresa', icono: 'briefcase' })
    expect(useAlmacen.getState().avisosDisparados).toEqual({})
    expect(useAlmacen.getState().otrasListas.personal?.avisosDisparados).toEqual(marcas)
    useAlmacen.getState().cambiarLista('personal')
    expect(useAlmacen.getState().avisosDisparados).toEqual(marcas)
  })

  it('el persistor guarda todas las listas y al reiniciar vuelven', () => {
    const s = new StorageFalso()
    iniciarAlmacen(s, AHORA, opciones)
    useAlmacen.getState().agregarMovimiento(gasto(1000))
    useAlmacen.getState().crearLista({ nombre: 'Empresa', icono: 'briefcase' })
    useAlmacen.getState().agregarMovimiento(gasto(2000))
    vi.advanceTimersByTime(150)
    const escrito = JSON.parse(s.getItem(CLAVE_V2) ?? 'null') as AlmacenArchivo
    expect(Object.keys(escrito.datos)).toHaveLength(2)
    expect(escrito.listas).toHaveLength(2)
    iniciarAlmacen(s, AHORA, opciones)
    expect(useAlmacen.getState().listas).toHaveLength(2)
    expect(useAlmacen.getState().movimientos).toHaveLength(1)
    expect(useAlmacen.getState().otrasListas.personal?.movimientos).toHaveLength(1)
  })
})
