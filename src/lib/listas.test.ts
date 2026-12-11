import { describe, expect, it } from 'vitest'
import { fraseEliminarLista, nombreCortoLista, nombreListaValido, razonNoEliminar } from './listas'

describe('nombreCortoLista', () => {
  it('deja intacto un nombre de hasta 14 caracteres', () => {
    expect(nombreCortoLista('Personal')).toBe('Personal')
    expect(nombreCortoLista('12345678901234')).toBe('12345678901234')
  })
  it('recorta a 14 y agrega "…" cuando se pasa', () => {
    expect(nombreCortoLista('123456789012345')).toBe('12345678901234…')
  })
})

describe('nombreListaValido', () => {
  it('exige entre 1 y 24 caracteres sin contar espacios de los bordes', () => {
    expect(nombreListaValido('')).toBe(false)
    expect(nombreListaValido('   ')).toBe(false)
    expect(nombreListaValido(' Negocio ')).toBe(true)
    expect(nombreListaValido('a'.repeat(24))).toBe(true)
    expect(nombreListaValido('a'.repeat(25))).toBe(false)
  })
})

describe('fraseEliminarLista', () => {
  it('cuenta movimientos, fijos, deudas y metas', () => {
    expect(fraseEliminarLista({ movimientos: 12, fijos: 3, deudas: 1, metas: 2 })).toBe(
      'Se borran sus 12 movimientos, 3 fijos, 1 deuda y 2 metas.',
    )
    expect(fraseEliminarLista({ movimientos: 1, fijos: 1, deudas: 2, metas: 1 })).toBe(
      'Se borran sus 1 movimiento, 1 fijo, 2 deudas y 1 meta.',
    )
  })
})

describe('razonNoEliminar', () => {
  it('explica por qué no se puede eliminar la única o la activa', () => {
    expect(razonNoEliminar(1, false)).toBe('Debe quedar al menos una lista.')
    expect(razonNoEliminar(2, true)).toBe('Cambia a otra lista para poder eliminar esta.')
  })
  it('devuelve null si se puede', () => {
    expect(razonNoEliminar(2, false)).toBeNull()
  })
})
