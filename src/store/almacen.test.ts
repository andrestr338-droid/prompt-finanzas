import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { DatosMovimiento } from '../lib/acciones'
import { mensajeUmbral } from '../lib/presupuestos'
import { almacenVacio } from '../lib/tipos'
import type { Almacen } from '../lib/tipos'
import { iniciarAlmacen, registrarOnUmbral, useAlmacen } from './almacen'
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
    categoria: 'varios',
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

function leerV2(s: Storage): Almacen | null {
  return JSON.parse(s.getItem(CLAVE_V2) ?? 'null') as Almacen | null
}

const opciones = { ventana: null }

beforeEach(() => {
  vi.useFakeTimers()
  useToasts.getState().cerrar()
  registrarOnUmbral(() => {})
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
    s.setItem(CLAVE_V2, JSON.stringify(guardado))
    iniciarAlmacen(s, AHORA, opciones)
    expect(useAlmacen.getState().origenCarga).toBe('v2')
    expect(useAlmacen.getState().config.nombreUsuario).toBe('Ana')
  })
})

describe('acciones del store', () => {
  it('gasto que cruza el 80 % → toast de umbral, onUmbral y fc_v2 a los 150 ms', () => {
    const s = new StorageFalso()
    iniciarAlmacen(s, AHORA, opciones)
    const onUmbral = vi.fn()
    registrarOnUmbral(onUmbral)
    useAlmacen.getState().fijarPresupuesto('varios', 500000)
    const mov = useAlmacen.getState().agregarMovimiento(gasto(420000))
    expect(mov?.monto).toBe(420000)
    const esperado = mensajeUmbral('varios', 84, MES)
    expect(useToasts.getState().actual).toMatchObject({ mensaje: esperado, tipo: 'alerta' })
    expect(onUmbral).toHaveBeenCalledWith(esperado)
    s.escrituras = []
    vi.advanceTimersByTime(149)
    expect(s.escrituras).toEqual([])
    vi.advanceTimersByTime(1)
    expect(s.escrituras).toEqual([CLAVE_V2])
    expect(leerV2(s)?.movimientos.map((m) => m.id)).toEqual([mov?.id])
    expect(leerV2(s)?.presupuestos).toEqual([{ categoria: 'varios', montoMensual: 500000 }])
  })

  it('sin cruzar umbral o sin presupuesto → sin toast', () => {
    const s = new StorageFalso()
    iniciarAlmacen(s, AHORA, opciones)
    useAlmacen.getState().agregarMovimiento(gasto(420000, { categoria: 'casa' }))
    expect(useToasts.getState().actual).toBeNull()
    useAlmacen.getState().fijarPresupuesto('varios', 500000)
    useAlmacen.getState().agregarMovimiento(gasto(100000))
    expect(useToasts.getState().actual).toBeNull()
  })

  it('editarMovimiento que cruza el 100 % → toast de umbral', () => {
    const s = new StorageFalso()
    iniciarAlmacen(s, AHORA, opciones)
    useAlmacen.getState().fijarPresupuesto('varios', 500000)
    const mov = useAlmacen.getState().agregarMovimiento(gasto(100000))
    expect(useToasts.getState().actual).toBeNull()
    useAlmacen.getState().editarMovimiento(mov?.id ?? '', { monto: 510000 })
    expect(useToasts.getState().actual?.mensaje).toBe(mensajeUmbral('varios', 102, MES))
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
    expect(useAlmacen.getState().reemplazarAlmacen(importado)).toBe(true)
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
    expect(useAlmacen.getState().reemplazarAlmacen(importado)).toBe(true)
    const respaldo = JSON.parse(s.getItem(CLAVE_RESPALDO_IMPORT) ?? 'null') as Almacen
    expect(respaldo.movimientos.map((m) => m.id)).toEqual([mov?.id])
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
    expect(useAlmacen.getState().reemplazarAlmacen(almacenVacio())).toBe(false)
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
    expect(leerV2(s)).toEqual(almacenVacio())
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
