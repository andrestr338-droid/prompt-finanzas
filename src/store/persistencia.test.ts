import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { categoriasIniciales } from '../lib/categorias'
import { CLAVES_V1, migrarCompleto, migrarDesdeV1, migrarV2aV3 } from '../lib/migracion'
import { almacenVacio, archivoDesdeVista, datosDeVista, datosListaVacios } from '../lib/tipos'
import type { Almacen, AlmacenArchivo } from '../lib/tipos'
import {
  CLAVE_MIGRADO,
  CLAVE_RESPALDO_BORRADO,
  CLAVE_RESPALDO_V3,
  CLAVE_RESPALDO_V4,
  CLAVE_RESPALDO_V5,
  CLAVE_V2,
  AVISO_CORRUPTO,
  CLAVE_V2_CORRUPTO,
  MENSAJE_SIN_COPIA_MIGRACION,
  borrarTodo,
  cargarInicial,
  crearPersistor,
  guardar,
  rehacerMigracion,
  tieneDatos,
} from './persistencia'

const AHORA = new Date(2026, 10, 27, 10, 0)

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
  copia(): Record<string, string> {
    return Object.fromEntries(this.datos)
  }
}

class StorageLleno extends StorageFalso {
  override setItem(): void {
    throw new DOMException('Cuota excedida', 'QuotaExceededError')
  }
}

type Oyente = () => void

class VentanaFalsa {
  oyentes = new Map<string, Set<Oyente>>()
  addEventListener(tipo: string, fn: Oyente): void {
    const set = this.oyentes.get(tipo) ?? new Set<Oyente>()
    set.add(fn)
    this.oyentes.set(tipo, set)
  }
  removeEventListener(tipo: string, fn: Oyente): void {
    this.oyentes.get(tipo)?.delete(fn)
  }
  dispatch(tipo: string): void {
    for (const fn of this.oyentes.get(tipo) ?? []) fn()
  }
}

const TX_V1 = [
  {
    id: 'p1',
    tipo: 'gasto',
    monto: 10000,
    categoria: 'comida',
    descripcion: 'Pan',
    fecha: '2026-11-02',
  },
]

function conV1(s: StorageFalso): void {
  s.setItem('fc_transacciones', JSON.stringify(TX_V1))
  s.setItem('fc_config', JSON.stringify({ nombreUsuario: 'Ana' }))
}

function clavesV1(s: StorageFalso): Record<string, string> {
  const c = s.copia()
  return Object.fromEntries(CLAVES_V1.filter((k) => k in c).map((k) => [k, c[k] ?? '']))
}

function conNombre(): Almacen {
  const a = almacenVacio(AHORA)
  return { ...a, config: { ...a.config, nombreUsuario: 'Ana' } }
}

// Con al menos un registro: solo un almacén con datos se respalda antes de borrar.
function conDatos(): Almacen {
  return { ...conNombre(), tarjetas: [{ id: 't1', nombre: 'Visa' }] }
}

// Storage que lanza QuotaExceededError solo al escribir las claves indicadas.
function storageQueFallaEn(...claves: string[]): StorageFalso {
  class Falla extends StorageFalso {
    override setItem(clave: string, valor: string): void {
      if (claves.includes(clave)) throw new DOMException('Cuota', 'QuotaExceededError')
      super.setItem(clave, valor)
    }
  }
  return new Falla()
}

describe('cargarInicial', () => {
  it('fc_v2 válido → origen v2 y no toca fc_*', () => {
    const s = new StorageFalso()
    const guardado = conNombre()
    s.setItem(CLAVE_V2, JSON.stringify(archivoDesdeVista(guardado, {})))
    conV1(s)
    const antes = s.copia()
    s.escrituras = []
    const r = cargarInicial(s, AHORA)
    expect(r.origen).toBe('v2')
    expect(r.almacen).toEqual(guardado)
    expect(r.avisos).toEqual([])
    expect(s.copia()).toEqual(antes)
    expect(s.escrituras).toEqual([])
  })

  it('solo claves v1 → migra, escribe fc_v2 y fc_v1_migrado; v1 intacta', () => {
    const s = new StorageFalso()
    conV1(s)
    const v1Antes = clavesV1(s)
    const r = cargarInicial(s, AHORA)
    expect(r.origen).toBe('migrado')
    expect(r.almacen.movimientos).toHaveLength(1)
    expect(r.almacen.config.nombreUsuario).toBe('Ana')
    expect(JSON.parse(s.getItem(CLAVE_V2) ?? 'null')).toEqual(archivoDesdeVista(r.almacen, r.otras))
    expect(s.getItem(CLAVE_MIGRADO)).toBe(AHORA.toISOString())
    expect(clavesV1(s)).toEqual(v1Antes)
  })

  it('vacío → origen vacio y fc_v2 = almacenVacio()', () => {
    const s = new StorageFalso()
    const r = cargarInicial(s, AHORA)
    expect(r.origen).toBe('vacio')
    expect(r.almacen).toEqual(almacenVacio(AHORA))
    expect(JSON.parse(s.getItem(CLAVE_V2) ?? 'null')).toEqual(
      archivoDesdeVista(almacenVacio(AHORA), {}),
    )
    expect(s.getItem(CLAVE_MIGRADO)).toBeNull()
  })

  it('fc_v2 corrupto + fc_v1_migrado → origen vacio, aviso, no re-migra', () => {
    const s = new StorageFalso()
    conV1(s)
    s.setItem(CLAVE_V2, '{no es json')
    s.setItem(CLAVE_MIGRADO, '2026-01-01T00:00:00.000Z')
    const v1Antes = clavesV1(s)
    const r = cargarInicial(s, AHORA)
    expect(r.origen).toBe('vacio')
    expect(r.almacen).toEqual(almacenVacio(AHORA))
    expect(r.avisos).toContain(
      'El almacén guardado no se pudo leer; se guardó una copia en fc_v2_corrupto y se empieza vacío',
    )
    expect(s.getItem(CLAVE_MIGRADO)).toBe('2026-01-01T00:00:00.000Z')
    expect(JSON.parse(s.getItem(CLAVE_V2) ?? 'null')).toEqual(
      archivoDesdeVista(almacenVacio(AHORA), {}),
    )
    expect(clavesV1(s)).toEqual(v1Antes)
  })

  it('fc_v2 corrupto → copia el texto crudo en fc_v2_corrupto antes de reemplazarlo', () => {
    const s = new StorageFalso()
    s.setItem(CLAVE_V2, '{no es json')
    s.escrituras = []
    cargarInicial(s, AHORA)
    expect(CLAVE_V2_CORRUPTO).toBe('fc_v2_corrupto')
    expect(s.getItem(CLAVE_V2_CORRUPTO)).toBe('{no es json')
    expect(s.escrituras[0]).toBe(CLAVE_V2_CORRUPTO)
  })

  it('fc_v2 de otra versión → se copia íntegro en fc_v2_corrupto', () => {
    const s = new StorageFalso()
    const crudo = JSON.stringify({ ...almacenVacio(AHORA), version: 6 })
    s.setItem(CLAVE_V2, crudo)
    conV1(s)
    cargarInicial(s, AHORA)
    expect(s.getItem(CLAVE_V2_CORRUPTO)).toBe(crudo)
  })

  it('si no se puede escribir la copia, no lanza', () => {
    const s = new StorageLleno()
    expect(() => cargarInicial(s, AHORA)).not.toThrow()
  })

  it('fc_v2 ilegible y la copia falla → no sobrescribe fc_v2, vacío en memoria y aviso honesto', () => {
    const s = storageQueFallaEn(CLAVE_V2_CORRUPTO)
    s.setItem(CLAVE_V2, '{no es json')
    s.escrituras = []
    const r = cargarInicial(s, AHORA)
    expect(r.origen).toBe('vacio')
    expect(r.almacen).toEqual(almacenVacio(AHORA))
    expect(r.avisos).toEqual([
      'El almacén guardado no se pudo leer ni copiar; no se escribió nada. Exporta un respaldo.',
    ])
    expect(s.getItem(CLAVE_V2)).toBe('{no es json')
    expect(s.escrituras).toEqual([])
  })

  it('fc_v2 ilegible, la copia falla y hay v1 → migra solo en memoria, sin escribir nada', () => {
    const s = storageQueFallaEn(CLAVE_V2_CORRUPTO)
    conV1(s)
    s.setItem(CLAVE_V2, '{no es json')
    s.escrituras = []
    const r = cargarInicial(s, AHORA)
    expect(r.origen).toBe('migrado')
    expect(r.almacen.movimientos).toHaveLength(1)
    expect(s.getItem(CLAVE_V2)).toBe('{no es json')
    expect(s.getItem(CLAVE_MIGRADO)).toBeNull()
    expect(s.escrituras).toEqual([])
  })

  it('migración que no se puede guardar → no marca fc_v1_migrado, avisa y devuelve lo migrado', () => {
    const s = storageQueFallaEn(CLAVE_V2)
    conV1(s)
    const r = cargarInicial(s, AHORA)
    expect(r.origen).toBe('migrado')
    expect(r.almacen.movimientos).toHaveLength(1)
    expect(r.avisos).toContain(
      'No se pudo guardar la migración; se volverá a intentar al abrir la app',
    )
    expect(s.getItem(CLAVE_V2)).toBeNull()
    expect(s.getItem(CLAVE_MIGRADO)).toBeNull()
  })

  it('fc_v2 válido no crea fc_v2_corrupto', () => {
    const s = new StorageFalso()
    s.setItem(CLAVE_V2, JSON.stringify(archivoDesdeVista(almacenVacio(AHORA), {})))
    cargarInicial(s, AHORA)
    expect(s.getItem(CLAVE_V2_CORRUPTO)).toBeNull()
  })

  it('fc_v2 con version desconocida (ni 2 ni 3) se trata como corrupto', () => {
    const s = new StorageFalso()
    s.setItem(CLAVE_V2, JSON.stringify({ ...almacenVacio(AHORA), version: 7 }))
    const r = cargarInicial(s, AHORA)
    expect(r.origen).toBe('vacio')
    expect(r.avisos).toContain(
      'El almacén guardado no se pudo leer; se guardó una copia en fc_v2_corrupto y se empieza vacío',
    )
  })

  it('fc_v2 corrupto sin fc_v1_migrado y con v1 → migra', () => {
    const s = new StorageFalso()
    conV1(s)
    s.setItem(CLAVE_V2, 'basura')
    const r = cargarInicial(s, AHORA)
    expect(r.origen).toBe('migrado')
    expect(r.avisos).toContain(
      'El almacén guardado no se pudo leer; se guardó una copia en fc_v2_corrupto y se empieza vacío',
    )
    expect(r.almacen.movimientos).toHaveLength(1)
  })

  it('v1 ya migrada (fc_v1_migrado) y sin fc_v2 → vacío, sin re-migrar', () => {
    const s = new StorageFalso()
    conV1(s)
    s.setItem(CLAVE_MIGRADO, '2026-01-01T00:00:00.000Z')
    const r = cargarInicial(s, AHORA)
    expect(r.origen).toBe('vacio')
    expect(r.almacen.movimientos).toEqual([])
  })

  it('solo claves v1 → el almacén migrado y escrito ya es v5', () => {
    const s = new StorageFalso()
    conV1(s)
    const r = cargarInicial(s, AHORA)
    expect(r.almacen.version).toBe(5)
    expect(r.almacen.movimientos[0]?.categoriaId).toBe('varios')
    expect(JSON.parse(s.getItem(CLAVE_V2) ?? 'null')).toMatchObject({ version: 5 })
  })
})

describe('cargarInicial: fc_v2 en versión 2', () => {
  const crudoV2 = (): string => JSON.stringify(migrarDesdeV1({ fc_transacciones: TX_V1 }, AHORA))

  it('migra a v5, guarda copia íntegra en fc_v2_respaldo_v3 y fc_v2_respaldo_v5, y reescribe fc_v2 en v5', () => {
    const s = new StorageFalso()
    const crudo = crudoV2()
    s.setItem(CLAVE_V2, crudo)
    const r = cargarInicial(s, AHORA)
    expect(CLAVE_RESPALDO_V3).toBe('fc_v2_respaldo_v3')
    expect(r.origen).toBe('v2')
    expect(r.almacen.version).toBe(5)
    expect(r.almacen.movimientos[0]?.categoriaId).toBe('varios')
    expect(r.avisos).toEqual([])
    expect(s.getItem(CLAVE_RESPALDO_V3)).toBe(crudo)
    expect(s.getItem(CLAVE_RESPALDO_V5)).toBe(crudo)
    expect(r.almacen.listaActiva).toBe('personal')
    const escrito = JSON.parse(s.getItem(CLAVE_V2) ?? 'null') as AlmacenArchivo
    expect(escrito.version).toBe(5)
    expect(escrito).toEqual(archivoDesdeVista(r.almacen, r.otras))
    expect(s.getItem(CLAVE_RESPALDO_V4)).toBeNull() // nunca hubo un v3 guardado
    expect(s.getItem(CLAVE_V2_CORRUPTO)).toBeNull()
  })

  it('no pisa una copia fc_v2_respaldo_v3 que ya existe', () => {
    const s = new StorageFalso()
    s.setItem(CLAVE_RESPALDO_V3, 'copia anterior')
    s.setItem(CLAVE_V2, crudoV2())
    cargarInicial(s, AHORA)
    expect(s.getItem(CLAVE_RESPALDO_V3)).toBe('copia anterior')
  })

  it('segunda carga: lee el v4 ya escrito y no vuelve a escribir', () => {
    const s = new StorageFalso()
    s.setItem(CLAVE_V2, crudoV2())
    const primera = cargarInicial(s, AHORA)
    s.escrituras = []
    const segunda = cargarInicial(s, AHORA)
    expect(segunda.origen).toBe('v2')
    expect(segunda.almacen).toEqual(primera.almacen)
    expect(s.escrituras).toEqual([])
  })

  it('sin espacio (QuotaExceededError) → sigue con el v4 en memoria y avisa una sola vez', () => {
    const s = storageQueFallaEn(CLAVE_RESPALDO_V3, CLAVE_V2)
    const crudo = crudoV2()
    // Siembra fc_v2 saltándose el fallo simulado.
    StorageFalso.prototype.setItem.call(s, CLAVE_V2, crudo)
    const r = cargarInicial(s, AHORA)
    expect(r.origen).toBe('v2')
    expect(r.almacen.version).toBe(5)
    expect(r.avisos).toEqual([MENSAJE_SIN_COPIA_MIGRACION])
    expect(MENSAJE_SIN_COPIA_MIGRACION).toBe(
      'No se pudo guardar la copia de seguridad. Exporta un respaldo.',
    )
    expect(s.getItem(CLAVE_V2)).toBe(crudo)
  })

  it('falla la copia pero fc_v2 se reescribe → almacén guardado en v4 y el aviso', () => {
    const s = storageQueFallaEn(CLAVE_RESPALDO_V3)
    s.setItem(CLAVE_V2, crudoV2())
    const r = cargarInicial(s, AHORA)
    expect(r.almacen.version).toBe(5)
    expect(s.getItem(CLAVE_RESPALDO_V3)).toBeNull()
    const escrito = JSON.parse(s.getItem(CLAVE_V2) ?? 'null') as AlmacenArchivo
    expect(escrito.version).toBe(5)
    expect(escrito).toEqual(archivoDesdeVista(r.almacen, r.otras))
    expect(r.avisos).toEqual([MENSAJE_SIN_COPIA_MIGRACION])
  })

  it('solo falla reescribir fc_v2 → copia guardada, v4 en memoria y el aviso', () => {
    const s = storageQueFallaEn(CLAVE_V2)
    const crudo = crudoV2()
    StorageFalso.prototype.setItem.call(s, CLAVE_V2, crudo)
    const r = cargarInicial(s, AHORA)
    expect(r.almacen.version).toBe(5)
    expect(s.getItem(CLAVE_RESPALDO_V3)).toBe(crudo)
    expect(r.avisos).toEqual([MENSAJE_SIN_COPIA_MIGRACION])
  })

  it('v5 con corteTarjeta indefinido → sigue el camino corrupto', () => {
    const s = new StorageFalso()
    const v5 = archivoDesdeVista(almacenVacio(AHORA), {})
    const crudo = JSON.stringify({
      ...v5,
      datos: { personal: { ...v5.datos.personal, corteTarjeta: undefined } },
    })
    s.setItem(CLAVE_V2, crudo)
    const r = cargarInicial(s, AHORA)
    expect(r.origen).toBe('vacio')
    expect(s.getItem(CLAVE_V2_CORRUPTO)).toBe(crudo)
    expect(s.getItem(CLAVE_RESPALDO_V3)).toBeNull()
  })

  it('version 2 sin forma de almacén → corrupto', () => {
    const s = new StorageFalso()
    s.setItem(CLAVE_V2, JSON.stringify({ version: 2 }))
    const r = cargarInicial(s, AHORA)
    expect(r.origen).toBe('vacio')
    expect(s.getItem(CLAVE_V2_CORRUPTO)).toBe(JSON.stringify({ version: 2 }))
  })
})

describe('cargarInicial: fc_v2 en versión 3', () => {
  const v3 = (): ReturnType<typeof migrarV2aV3> =>
    migrarV2aV3(migrarDesdeV1({ fc_transacciones: TX_V1 }, AHORA), [])
  const crudoV3 = (): string => JSON.stringify(v3())

  it('migra a v5, guarda copia íntegra en fc_v2_respaldo_v4 y fc_v2_respaldo_v5, y reescribe fc_v2 en v5', () => {
    const s = new StorageFalso()
    const crudo = crudoV3()
    s.setItem(CLAVE_V2, crudo)
    const r = cargarInicial(s, AHORA)
    expect(CLAVE_RESPALDO_V4).toBe('fc_v2_respaldo_v4')
    expect(r.origen).toBe('v2')
    expect(r.almacen.version).toBe(5)
    expect(r.almacen.corteTarjeta).toBe('2026-11')
    expect(r.almacen.pagosTarjeta).toEqual([])
    expect(r.almacen.movimientos).toEqual(v3().movimientos)
    expect(r.avisos).toEqual([])
    expect(s.getItem(CLAVE_RESPALDO_V4)).toBe(crudo)
    expect(s.getItem(CLAVE_RESPALDO_V5)).toBe(crudo)
    expect(JSON.parse(s.getItem(CLAVE_V2) ?? 'null')).toEqual(archivoDesdeVista(r.almacen, r.otras))
    expect(s.getItem(CLAVE_RESPALDO_V3)).toBeNull() // no era un v2
    expect(s.getItem(CLAVE_V2_CORRUPTO)).toBeNull()
  })

  it('no pisa una copia fc_v2_respaldo_v4 que ya existe', () => {
    const s = new StorageFalso()
    s.setItem(CLAVE_RESPALDO_V4, 'copia anterior')
    s.setItem(CLAVE_V2, crudoV3())
    cargarInicial(s, AHORA)
    expect(s.getItem(CLAVE_RESPALDO_V4)).toBe('copia anterior')
  })

  it('segunda carga: lee el v4 ya escrito y no vuelve a escribir', () => {
    const s = new StorageFalso()
    s.setItem(CLAVE_V2, crudoV3())
    const primera = cargarInicial(s, AHORA)
    s.escrituras = []
    const segunda = cargarInicial(s, AHORA)
    expect(segunda.origen).toBe('v2')
    expect(segunda.almacen).toEqual(primera.almacen)
    expect(s.escrituras).toEqual([])
  })

  it('sin espacio (QuotaExceededError) → sigue con el v4 en memoria y avisa una sola vez', () => {
    const s = storageQueFallaEn(CLAVE_RESPALDO_V4, CLAVE_V2)
    const crudo = crudoV3()
    StorageFalso.prototype.setItem.call(s, CLAVE_V2, crudo)
    const r = cargarInicial(s, AHORA)
    expect(r.almacen.version).toBe(5)
    expect(r.avisos).toEqual([MENSAJE_SIN_COPIA_MIGRACION])
    expect(s.getItem(CLAVE_V2)).toBe(crudo)
  })

  it('un fc_v2 con version 6 es corrupto: se copia a fc_v2_corrupto y se empieza vacío', () => {
    const s = new StorageFalso()
    const crudo = JSON.stringify({ ...almacenVacio(AHORA), version: 6 })
    s.setItem(CLAVE_V2, crudo)
    const r = cargarInicial(s, AHORA)
    expect(r.origen).toBe('vacio')
    expect(s.getItem(CLAVE_V2_CORRUPTO)).toBe(crudo)
    expect(s.getItem(CLAVE_RESPALDO_V4)).toBeNull()
  })
})

describe('tieneDatos', () => {
  it('categorías iniciales y colecciones vacías → false', () => {
    expect(tieneDatos(almacenVacio(AHORA))).toBe(false)
    expect(tieneDatos({ categorias: categoriasIniciales() })).toBe(false)
  })

  it('solo una categoría con presupuesto → true', () => {
    const cs = categoriasIniciales().map((c) => (c.id === 'casa' ? { ...c, presupuesto: 1 } : c))
    expect(tieneDatos({ categorias: cs })).toBe(true)
  })

  it('una categoría creada por el usuario → true', () => {
    const nueva = { ...categoriasIniciales()[1]!, id: 'u1', nombre: 'Mascotas' }
    expect(tieneDatos({ categorias: [...categoriasIniciales(), nueva] })).toBe(true)
  })

  it('alguna colección con registros → true', () => {
    expect(tieneDatos({ tarjetas: [{ id: 't1', nombre: 'Visa' }] })).toBe(true)
  })
})

describe('guardar', () => {
  it('escribe fc_v2 y devuelve true', () => {
    const s = new StorageFalso()
    expect(guardar(s, conNombre(), {})).toBe(true)
    expect(JSON.parse(s.getItem(CLAVE_V2) ?? 'null')).toEqual(archivoDesdeVista(conNombre(), {}))
  })

  it('setItem lanza QuotaExceededError → false, sin excepción', () => {
    const s = new StorageLleno()
    expect(() => guardar(s, almacenVacio(AHORA), {})).not.toThrow()
    expect(guardar(s, almacenVacio(AHORA), {})).toBe(false)
  })
})

describe('crearPersistor', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('dos programar en 10 ms → una sola escritura a los 150 ms, con el último almacén', () => {
    const s = new StorageFalso()
    const p = crearPersistor(s, { ventana: null })
    p.programar(almacenVacio(AHORA), {})
    vi.advanceTimersByTime(10)
    p.programar(conNombre(), {})
    vi.advanceTimersByTime(149)
    expect(s.escrituras).toEqual([])
    vi.advanceTimersByTime(1)
    expect(s.escrituras).toEqual([CLAVE_V2])
    expect(JSON.parse(s.getItem(CLAVE_V2) ?? 'null')).toEqual(archivoDesdeVista(conNombre(), {}))
    vi.advanceTimersByTime(1000)
    expect(s.escrituras).toEqual([CLAVE_V2])
    p.destruir()
  })

  it('vaciar() escribe ya y cancela el temporizador', () => {
    const s = new StorageFalso()
    const p = crearPersistor(s, { ventana: null })
    p.programar(conNombre(), {})
    expect(p.vaciar()).toBe(true)
    expect(s.escrituras).toEqual([CLAVE_V2])
    vi.advanceTimersByTime(500)
    expect(s.escrituras).toEqual([CLAVE_V2])
    expect(p.vaciar()).toBe(true)
    expect(s.escrituras).toEqual([CLAVE_V2])
    p.destruir()
  })

  it('vaciar() devuelve false si guardar falla', () => {
    const p = crearPersistor(new StorageLleno(), { ventana: null })
    p.programar(almacenVacio(AHORA), {})
    expect(p.vaciar()).toBe(false)
    p.destruir()
  })

  it('evento pagehide escribe ya', () => {
    const s = new StorageFalso()
    const ventana = new VentanaFalsa()
    const p = crearPersistor(s, { ventana })
    p.programar(conNombre(), {})
    ventana.dispatch('pagehide')
    expect(s.escrituras).toEqual([CLAVE_V2])
    p.destruir()
  })

  it('visibilitychange a hidden escribe ya', () => {
    const s = new StorageFalso()
    const ventana = new VentanaFalsa()
    vi.stubGlobal('document', { visibilityState: 'hidden' })
    const p = crearPersistor(s, { ventana })
    p.programar(conNombre(), {})
    ventana.dispatch('visibilitychange')
    expect(s.escrituras).toEqual([CLAVE_V2])
    p.destruir()
    vi.unstubAllGlobals()
  })

  it('destruir() quita oyentes y cancela el temporizador', () => {
    const s = new StorageFalso()
    const ventana = new VentanaFalsa()
    const p = crearPersistor(s, { ventana })
    p.programar(conNombre(), {})
    p.destruir()
    ventana.dispatch('pagehide')
    vi.advanceTimersByTime(500)
    expect(s.escrituras).toEqual([])
    expect(ventana.oyentes.get('pagehide')?.size ?? 0).toBe(0)
    expect(ventana.oyentes.get('visibilitychange')?.size ?? 0).toBe(0)
  })
})

describe('rehacerMigracion y borrarTodo', () => {
  it('rehacerMigracion borra fc_v2 y fc_v1_migrado y vuelve a migrar', () => {
    const s = new StorageFalso()
    conV1(s)
    s.setItem(CLAVE_V2, JSON.stringify(archivoDesdeVista(almacenVacio(AHORA), {})))
    s.setItem(CLAVE_MIGRADO, '2026-01-01T00:00:00.000Z')
    const v1Antes = clavesV1(s)
    const r = rehacerMigracion(s, AHORA)
    expect(r.origen).toBe('migrado')
    expect(r.almacen.movimientos).toHaveLength(1)
    expect(s.getItem(CLAVE_MIGRADO)).toBe(AHORA.toISOString())
    expect(clavesV1(s)).toEqual(v1Antes)
  })

  it('rehacerMigracion sin claves v1 → no borra nada y devuelve la carga actual', () => {
    const s = new StorageFalso()
    const a = almacenVacio(AHORA)
    const guardado: Almacen = { ...a, config: { ...a.config, nombreUsuario: 'Ana' } }
    s.setItem(CLAVE_V2, JSON.stringify(archivoDesdeVista(guardado, {})))
    s.setItem(CLAVE_MIGRADO, '2026-01-01T00:00:00.000Z')
    const antes = s.copia()
    const r = rehacerMigracion(s, AHORA)
    expect(r.origen).toBe('v2')
    expect(r.almacen).toEqual(guardado)
    expect(s.copia()).toEqual(antes)
  })

  it('borrarTodo deja fc_v2 = almacenVacio(AHORA) y fc_transacciones intacta', () => {
    const s = new StorageFalso()
    conV1(s)
    s.setItem(CLAVE_V2, JSON.stringify(archivoDesdeVista(conNombre(), {})))
    const v1Antes = clavesV1(s)
    expect(borrarTodo(s, AHORA)).toEqual(almacenVacio(AHORA))
    expect(JSON.parse(s.getItem(CLAVE_V2) ?? 'null')).toEqual(
      archivoDesdeVista(almacenVacio(AHORA), {}),
    )
    expect(s.getItem('fc_transacciones')).toBe(JSON.stringify(TX_V1))
    expect(clavesV1(s)).toEqual(v1Antes)
  })

  it('borrarTodo guarda antes una copia del fc_v2 vigente', () => {
    const s = new StorageFalso()
    s.setItem(CLAVE_V2, JSON.stringify(archivoDesdeVista(conDatos(), {})))
    const previo = s.getItem(CLAVE_V2)
    borrarTodo(s, AHORA)
    expect(s.getItem(CLAVE_RESPALDO_BORRADO)).toBe(previo)
    expect(JSON.parse(s.getItem(CLAVE_V2) ?? 'null')).toEqual(
      archivoDesdeVista(almacenVacio(AHORA), {}),
    )
  })

  it('rehacerMigracion guarda antes una copia del fc_v2 vigente', () => {
    const s = new StorageFalso()
    conV1(s)
    s.setItem(CLAVE_V2, JSON.stringify(archivoDesdeVista(conDatos(), {})))
    const previo = s.getItem(CLAVE_V2)
    const r = rehacerMigracion(s, AHORA)
    expect(r.origen).toBe('migrado')
    expect(r.copiaFallida).toBeUndefined()
    expect(s.getItem(CLAVE_RESPALDO_BORRADO)).toBe(previo)
  })

  it('si la copia falla, borrarTodo y rehacerMigracion no tocan nada', () => {
    class SinCopia extends StorageFalso {
      override setItem(clave: string, valor: string): void {
        if (clave === CLAVE_RESPALDO_BORRADO) throw new DOMException('Cuota', 'QuotaExceededError')
        super.setItem(clave, valor)
      }
    }
    const s = new SinCopia()
    conV1(s)
    s.setItem(CLAVE_V2, JSON.stringify(archivoDesdeVista(conDatos(), {})))
    s.setItem(CLAVE_MIGRADO, '2026-01-01T00:00:00.000Z')
    const antes = s.copia()
    expect(borrarTodo(s, AHORA)).toBeNull()
    expect(s.copia()).toEqual(antes)
    const r = rehacerMigracion(s, AHORA)
    expect(r.copiaFallida).toBe(true)
    expect(r.origen).toBe('v2')
    expect(s.copia()).toEqual(antes)
  })

  it('almacén vacío → no escribe copia y borrarTodo/rehacerMigracion siguen', () => {
    const s = new StorageFalso()
    conV1(s)
    s.setItem(CLAVE_V2, JSON.stringify(archivoDesdeVista(conNombre(), {})))
    expect(borrarTodo(s, AHORA)).toEqual(almacenVacio(AHORA))
    expect(s.getItem(CLAVE_RESPALDO_BORRADO)).toBeNull()
    const r = rehacerMigracion(s, AHORA)
    expect(r.copiaFallida).toBeUndefined()
    expect(r.origen).toBe('migrado')
    expect(s.getItem(CLAVE_RESPALDO_BORRADO)).toBeNull()
  })

  it('dos borrarTodo seguidos no pisan la copia con el almacén vacío', () => {
    const s = new StorageFalso()
    s.setItem(CLAVE_V2, JSON.stringify(archivoDesdeVista(conDatos(), {})))
    const previo = s.getItem(CLAVE_V2)
    borrarTodo(s, AHORA)
    borrarTodo(s, AHORA)
    expect(s.getItem(CLAVE_RESPALDO_BORRADO)).toBe(previo)
  })

  it('almacén vacío y la copia fallaría → igual procede (no intenta copiar)', () => {
    const s = storageQueFallaEn(CLAVE_RESPALDO_BORRADO)
    s.setItem(CLAVE_V2, JSON.stringify(archivoDesdeVista(conNombre(), {})))
    expect(borrarTodo(s, AHORA)).toEqual(almacenVacio(AHORA))
  })
})

describe('almacén v5: cargarInicial, guardar y listas', () => {
  const crudoV4 = (): string => JSON.stringify(migrarCompleto({ fc_transacciones: TX_V1 }, AHORA))

  it('fc_v2 en versión 4 → copia fc_v2_respaldo_v5, reescribe en v5, origen v2 y lista personal', () => {
    const s = new StorageFalso()
    const crudo = crudoV4()
    s.setItem(CLAVE_V2, crudo)
    const r = cargarInicial(s, AHORA)
    expect(CLAVE_RESPALDO_V5).toBe('fc_v2_respaldo_v5')
    expect(r.origen).toBe('v2')
    expect(r.almacen.version).toBe(5)
    expect(r.almacen.listaActiva).toBe('personal')
    expect(r.almacen.config.modo).toBe('avanzada')
    expect(r.otras).toEqual({})
    expect(r.almacen.movimientos).toHaveLength(1)
    expect(s.getItem(CLAVE_RESPALDO_V5)).toBe(crudo)
    expect(JSON.parse(s.getItem(CLAVE_V2) ?? 'null')).toMatchObject({
      version: 5,
      listaActiva: 'personal',
    })
    expect(s.getItem(CLAVE_V2_CORRUPTO)).toBeNull()
  })

  it('no pisa una copia fc_v2_respaldo_v5 que ya existe', () => {
    const s = new StorageFalso()
    s.setItem(CLAVE_RESPALDO_V5, 'copia anterior')
    s.setItem(CLAVE_V2, crudoV4())
    cargarInicial(s, AHORA)
    expect(s.getItem(CLAVE_RESPALDO_V5)).toBe('copia anterior')
  })

  it('segunda carga de un v5 ya migrado no escribe nada', () => {
    const s = new StorageFalso()
    s.setItem(CLAVE_V2, crudoV4())
    const primera = cargarInicial(s, AHORA)
    s.escrituras = []
    const segunda = cargarInicial(s, AHORA)
    expect(segunda.almacen).toEqual(primera.almacen)
    expect(s.escrituras).toEqual([])
  })

  it('v5 con varias listas → almacen es la activa y otras trae el resto', () => {
    const s = new StorageFalso()
    const a = { ...almacenVacio(AHORA), tarjetas: [{ id: 't1', nombre: 'Visa' }] }
    const empresa = { ...datosListaVacios(AHORA), tarjetas: [{ id: 't2', nombre: 'Amex' }] }
    const listas = [
      ...a.listas,
      { id: 'empresa', nombre: 'Empresa', icono: 'briefcase', creadaEn: AHORA.toISOString() },
    ]
    s.setItem(CLAVE_V2, JSON.stringify(archivoDesdeVista({ ...a, listas }, { empresa })))
    const r = cargarInicial(s, AHORA)
    expect(r.almacen.listaActiva).toBe('personal')
    expect(r.almacen.listas.map((l) => l.id)).toEqual(['personal', 'empresa'])
    expect(r.almacen.tarjetas).toEqual([{ id: 't1', nombre: 'Visa' }])
    expect(Object.keys(r.otras)).toEqual(['empresa'])
    expect(r.otras.empresa?.tarjetas).toEqual([{ id: 't2', nombre: 'Amex' }])
  })

  it('v5 inválido (corteTarjeta indefinido) → fc_v2_corrupto + AVISO_CORRUPTO', () => {
    const s = new StorageFalso()
    const v5 = archivoDesdeVista(almacenVacio(AHORA), {})
    const crudo = JSON.stringify({
      ...v5,
      datos: { personal: { ...v5.datos.personal, corteTarjeta: undefined } },
    })
    s.setItem(CLAVE_V2, crudo)
    const r = cargarInicial(s, AHORA)
    expect(r.origen).toBe('vacio')
    expect(r.avisos).toContain(AVISO_CORRUPTO)
    expect(s.getItem(CLAVE_V2_CORRUPTO)).toBe(crudo)
  })

  it('v5 con pagosTarjeta mal formado → corrupto', () => {
    const s = new StorageFalso()
    const v5 = archivoDesdeVista(almacenVacio(AHORA), {})
    s.setItem(
      CLAVE_V2,
      JSON.stringify({
        ...v5,
        datos: { personal: { ...v5.datos.personal, pagosTarjeta: [{ id: 1 }] } },
      }),
    )
    expect(cargarInicial(s, AHORA).avisos).toContain(AVISO_CORRUPTO)
  })

  it('guardar escribe datos[listaActiva] = vista y conserva las otras listas', () => {
    const s = new StorageFalso()
    const a = { ...almacenVacio(AHORA), tarjetas: [{ id: 't1', nombre: 'Visa' }] }
    const otras = {
      empresa: { ...datosListaVacios(AHORA), tarjetas: [{ id: 't2', nombre: 'Amex' }] },
    }
    const listas = [
      ...a.listas,
      { id: 'empresa', nombre: 'Empresa', icono: 'briefcase', creadaEn: AHORA.toISOString() },
    ]
    expect(guardar(s, { ...a, listas }, otras)).toBe(true)
    const escrito = JSON.parse(s.getItem(CLAVE_V2) ?? 'null') as AlmacenArchivo
    expect(escrito.datos.personal).toEqual(datosDeVista(a))
    expect(escrito.datos.empresa).toEqual(otras.empresa)
    expect(escrito.listaActiva).toBe('personal')
  })

  it('usuario nuevo → modo simple', () => {
    const r = cargarInicial(new StorageFalso(), AHORA)
    expect(r.origen).toBe('vacio')
    expect(r.almacen.config.modo).toBe('simple')
    expect(r.otras).toEqual({})
  })

  it('el persistor escribe también las otras listas', () => {
    vi.useFakeTimers()
    const s = new StorageFalso()
    const p = crearPersistor(s, { ventana: null })
    const otras = { empresa: datosListaVacios(AHORA) }
    p.programar(
      {
        ...almacenVacio(AHORA),
        listas: [
          ...almacenVacio(AHORA).listas,
          { id: 'empresa', nombre: 'E', icono: 'user', creadaEn: '' },
        ],
      },
      otras,
    )
    expect(p.vaciar()).toBe(true)
    expect((JSON.parse(s.getItem(CLAVE_V2) ?? 'null') as AlmacenArchivo).datos.empresa).toEqual(
      otras.empresa,
    )
    p.destruir()
    vi.useRealTimers()
  })
})
