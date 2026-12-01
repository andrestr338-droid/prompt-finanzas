import { describe, expect, it } from 'vitest'
import { iconoCategoria } from './iconos'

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
