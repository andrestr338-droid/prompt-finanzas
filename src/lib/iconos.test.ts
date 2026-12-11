import { describe, expect, it } from 'vitest'
import { ICONOS_CATEGORIA, ICONOS_META, ETIQUETA_ICONO, iconoCategoria } from './iconos'

describe('iconoCategoria', () => {
  it('devuelve el icono de la clave y cae a receipt si no existe', () => {
    expect(iconoCategoria('home')).not.toBe(iconoCategoria('receipt'))
    expect(iconoCategoria('inexistente')).toBe(iconoCategoria('receipt'))
  })
  it('ignora claves del prototipo', () => {
    expect(iconoCategoria('constructor')).toBe(iconoCategoria('receipt'))
    expect(iconoCategoria('toString')).toBe(iconoCategoria('receipt'))
  })
})

describe('ETIQUETA_ICONO', () => {
  it('las 22 claves de ICONOS_CATEGORIA, en orden', () => {
    expect(Object.keys(ICONOS_CATEGORIA)).toEqual([
      'receipt',
      'home',
      'utensils',
      'coffee',
      'shopping-bag',
      'shopping-cart',
      'car',
      'bus',
      'fuel',
      'wine',
      'gift',
      'dumbbell',
      'heart-pulse',
      'smartphone',
      'shirt',
      'lightbulb',
      'plane',
      'graduation-cap',
      'piggy-bank',
      'credit-card',
      'user',
      'briefcase',
    ])
  })

  it('cubre las claves de ICONOS_CATEGORIA y de ICONOS_META', () => {
    for (const clave of [...Object.keys(ICONOS_CATEGORIA), ...Object.keys(ICONOS_META)])
      expect(ETIQUETA_ICONO[clave]).toBeTruthy()
    for (const nombre of Object.values(ETIQUETA_ICONO)) expect(nombre.length).toBeGreaterThan(0)
  })
})
