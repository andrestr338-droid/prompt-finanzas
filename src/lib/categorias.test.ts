import { describe, expect, it } from 'vitest'
import {
  CATEGORIAS_ELEGIBLES,
  CATEGORIAS_PRESUPUESTO,
  ETIQUETA_CATEGORIA,
  esCategoriaGasto,
  esCategoriaPresupuesto,
  mapearCategoriaV1,
} from './categorias'
import { VERSION_ALMACEN, almacenVacio } from './tipos'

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

describe('guardas de categoría', () => {
  it('esCategoriaGasto', () => {
    expect(esCategoriaGasto('casa')).toBe(true)
    expect(esCategoriaGasto('ahorro')).toBe(true)
    expect(esCategoriaGasto('comida')).toBe(false)
    expect(esCategoriaGasto(null)).toBe(false)
  })
  it('esCategoriaPresupuesto excluye ahorro', () => {
    expect(esCategoriaPresupuesto('ahorro')).toBe(false)
    expect(esCategoriaPresupuesto('deuda')).toBe(true)
    expect(esCategoriaPresupuesto('varios')).toBe(true)
    expect(esCategoriaPresupuesto(7)).toBe(false)
  })
})

describe('constantes', () => {
  it('categorías elegibles y de presupuesto', () => {
    expect(CATEGORIAS_ELEGIBLES).toEqual(['varios', 'casa', 'ahorro', 'deuda'])
    expect(CATEGORIAS_PRESUPUESTO).toEqual(['varios', 'casa', 'deuda'])
  })
  it('etiquetas', () => {
    expect(ETIQUETA_CATEGORIA).toEqual({
      varios: 'Varios',
      casa: 'Casa',
      ahorro: 'Ahorro',
      deuda: 'Deuda',
    })
  })
})

describe('almacenVacio', () => {
  it('versión 2, colecciones vacías y config por defecto', () => {
    const a = almacenVacio()
    expect(a.version).toBe(2)
    expect(VERSION_ALMACEN).toBe(2)
    expect(a.movimientos).toEqual([])
    expect(a.fijos).toEqual([])
    expect(a.deudas).toEqual([])
    expect(a.metas).toEqual([])
    expect(a.tarjetas).toEqual([])
    expect(a.presupuestos).toEqual([])
    expect(a.config).toEqual({
      nombreUsuario: '',
      ingresoMensualRef: 0,
      estrategiaDeuda: 'nieve',
      onboardingCompleto: false,
      bannerInstalarCerrado: false,
      notificacionesPresupuesto: false,
    })
  })
})
