import { describe, expect, it } from 'vitest'
import {
  CATEGORIA_AHORRO,
  CATEGORIA_DEUDA,
  CATEGORIA_VARIOS,
  COLORES_CATEGORIA,
  categoriaPorId,
  categoriasConPresupuesto,
  categoriasElegibles,
  categoriasIniciales,
  esColorCategoria,
  esPorcentajeAviso,
  mapearCategoriaV1,
  nombreCategoria,
  normalizarAvisos,
  validarCategoria,
  type DatosCategoria,
} from './categorias'
import { ICONOS_CATEGORIA } from './iconos'
import { VERSION_ALMACEN, almacenVacio, type Categoria } from './tipos'

const cat = (extra: Partial<Categoria> = {}): Categoria => ({
  id: 'x',
  nombre: 'X',
  icono: 'receipt',
  color: 'gris',
  presupuesto: null,
  avisos: [80, 100],
  sistema: null,
  orden: 9,
  ...extra,
})

const datos = (extra: Partial<DatosCategoria> = {}): DatosCategoria => ({
  nombre: 'Comida',
  icono: 'utensils',
  color: 'rosa',
  presupuesto: 500_000,
  avisos: [80, 100],
  ...extra,
})

describe('mapearCategoriaV1', () => {
  it('vivienda y servicios pasan a casa', () => {
    expect(mapearCategoriaV1('vivienda')).toBe('casa')
    expect(mapearCategoriaV1('servicios')).toBe('casa')
  })
  it('ahorro y deuda se conservan', () => {
    expect(mapearCategoriaV1('ahorro')).toBe('ahorro')
    expect(mapearCategoriaV1('deuda')).toBe('deuda')
  })
  it('todo lo demás pasa a varios', () => {
    for (const c of ['comida', 'transporte', 'salud', 'entretenimiento', 'ropa', 'educacion', 'otros']) {
      expect(mapearCategoriaV1(c)).toBe('varios')
    }
    expect(mapearCategoriaV1(undefined)).toBe('varios')
    expect(mapearCategoriaV1(42)).toBe('varios')
    expect(mapearCategoriaV1('inventada')).toBe('varios')
  })
})

describe('categoriasIniciales', () => {
  it('devuelve las cuatro en orden 0..3 con avisos por defecto', () => {
    const cs = categoriasIniciales()
    expect(cs.map((c) => c.id)).toEqual(['varios', 'casa', 'ahorro', 'deuda'])
    expect(cs.map((c) => c.orden)).toEqual([0, 1, 2, 3])
    expect(cs.every((c) => c.avisos.join() === '80,100')).toBe(true)
    expect(cs.map((c) => c.sistema)).toEqual(['varios', null, 'ahorro', 'deuda'])
    expect(cs.map((c) => c.presupuesto)).toEqual([null, null, null, null])
  })
  it('acepta avisos propios sin compartir la referencia', () => {
    const avisos: (50 | 90)[] = [50, 90]
    const cs = categoriasIniciales(avisos)
    expect(cs.map((c) => c.avisos)).toEqual([[50, 90], [50, 90], [50, 90], [50, 90]])
    expect(cs.some((c) => c.avisos === avisos)).toBe(false)
    expect(new Set(cs.map((c) => c.avisos)).size).toBe(4)
  })
  it('constantes de ids de sistema', () => {
    expect([CATEGORIA_VARIOS, CATEGORIA_AHORRO, CATEGORIA_DEUDA]).toEqual(['varios', 'ahorro', 'deuda'])
  })
  it('todos los iconos y colores iniciales son válidos', () => {
    for (const c of categoriasIniciales()) {
      expect(Object.keys(ICONOS_CATEGORIA)).toContain(c.icono)
      expect(esColorCategoria(c.color)).toBe(true)
    }
  })
})

describe('consultas', () => {
  const cs = categoriasIniciales()
  it('categoriaPorId', () => {
    expect(categoriaPorId(cs, 'casa')?.nombre).toBe('Casa')
    expect(categoriaPorId(cs, 'zzz')).toBeUndefined()
  })
  it('nombreCategoria: Varios si no existe, vacío para null', () => {
    expect(nombreCategoria(cs, 'deuda')).toBe('Deuda')
    expect(nombreCategoria(cs, 'zzz')).toBe('Varios')
    expect(nombreCategoria(cs, null)).toBe('')
  })
  it('categoriasElegibles ordena por orden', () => {
    const desordenadas = [...cs].reverse()
    expect(categoriasElegibles(desordenadas).map((c) => c.id)).toEqual(['varios', 'casa', 'ahorro', 'deuda'])
  })
  it('categoriasConPresupuesto filtra las que tienen tope', () => {
    const con = cs.map((c) => (c.id === 'casa' ? { ...c, presupuesto: 900_000 } : c))
    expect(categoriasConPresupuesto(con).map((c) => c.id)).toEqual(['casa'])
  })
})

describe('guardas y normalización', () => {
  it('esColorCategoria / esPorcentajeAviso', () => {
    expect(COLORES_CATEGORIA).toHaveLength(7)
    expect(esColorCategoria('rosa')).toBe(true)
    expect(esColorCategoria('rojo')).toBe(false)
    expect(esPorcentajeAviso(80)).toBe(true)
    expect(esPorcentajeAviso(75)).toBe(false)
    expect(esPorcentajeAviso('80')).toBe(false)
  })
  it('normalizarAvisos filtra, ordena y deduplica', () => {
    expect(normalizarAvisos([100, 80, 80, 75, 'x', 50])).toEqual([50, 80, 100])
    expect(normalizarAvisos('no')).toEqual([])
    expect(normalizarAvisos(null)).toEqual([])
  })
})

describe('validarCategoria', () => {
  const cs = categoriasIniciales()
  it('acepta datos correctos', () => {
    expect(validarCategoria(datos(), cs)).toBeNull()
    expect(validarCategoria(datos({ presupuesto: null }), cs)).toBeNull()
  })
  it('rechaza nombre vacío o de 25 caracteres', () => {
    const msg = 'El nombre debe tener entre 1 y 24 caracteres'
    expect(validarCategoria(datos({ nombre: '' }), cs)).toBe(msg)
    expect(validarCategoria(datos({ nombre: '   ' }), cs)).toBe(msg)
    expect(validarCategoria(datos({ nombre: 'a'.repeat(25) }), cs)).toBe(msg)
    expect(validarCategoria(datos({ nombre: 'a'.repeat(24) }), cs)).toBeNull()
  })
  it('rechaza nombre repetido sin importar mayúsculas ni espacios', () => {
    const con = [...cs, cat({ id: 'u1', nombre: 'Comida' })]
    expect(validarCategoria(datos({ nombre: '  comida ' }), con)).toBe('Ya hay una categoría con ese nombre')
  })
  it('acepta el mismo nombre para la propia categoría', () => {
    const con = [...cs, cat({ id: 'u1', nombre: 'Comida' })]
    expect(validarCategoria(datos({ nombre: 'comida' }), con, 'u1')).toBeNull()
  })
  it('rechaza icono, color y presupuesto inválidos', () => {
    expect(validarCategoria(datos({ icono: 'x' }), cs)).toBe('Elige un icono válido')
    expect(validarCategoria(datos({ color: 'rojo' as never }), cs)).toBe('Elige un color válido')
    const msg = 'El presupuesto debe ser un monto entero mayor que cero'
    expect(validarCategoria(datos({ presupuesto: 0 }), cs)).toBe(msg)
    expect(validarCategoria(datos({ presupuesto: 12.5 }), cs)).toBe(msg)
    expect(validarCategoria(datos({ presupuesto: -3 }), cs)).toBe(msg)
  })
  it('avisos repetidos no se rechazan (se normalizan)', () => {
    expect(validarCategoria(datos({ avisos: [80, 80] }), cs)).toBeNull()
  })
})

describe('almacenVacio', () => {
  it('versión 5, una lista Personal, categorías iniciales, tarjeta sin pagos y config por defecto', () => {
    const a = almacenVacio()
    expect(a.version).toBe(5)
    expect(VERSION_ALMACEN).toBe(5)
    expect(a.listas.map((l) => [l.id, l.nombre, l.icono])).toEqual([['personal', 'Personal', 'user']])
    expect(a.listaActiva).toBe('personal')
    expect(almacenVacio(new Date(2026, 11, 6)).corteTarjeta).toBe('2026-12')
    expect(a.pagosTarjeta).toEqual([])
    expect(a.movimientos).toEqual([])
    expect(a.fijos).toEqual([])
    expect(a.deudas).toEqual([])
    expect(a.metas).toEqual([])
    expect(a.tarjetas).toEqual([])
    expect(a.categorias.map((c) => c.id)).toEqual(['varios', 'casa', 'ahorro', 'deuda'])
    expect(a.avisosDisparados).toEqual({})
    expect(a.config).toEqual({
      nombreUsuario: '',
      ingresoMensualRef: 0,
      estrategiaDeuda: 'nieve',
      onboardingCompleto: false,
      bannerInstalarCerrado: false,
      notificacionesPresupuesto: false,
      avisosPorDefecto: [80, 100],
      sonidoAvisos: true,
      tema: 'oscuro',
      modo: 'simple',
    })
  })
})
