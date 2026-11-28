import { describe, expect, it } from 'vitest'
import { parsearFiltro } from './filtro'

describe('parsearFiltro', () => {
  it('reconoce los filtros válidos', () => {
    expect(parsearFiltro('gastos')).toBe('gastos')
    expect(parsearFiltro('ingresos')).toBe('ingresos')
    expect(parsearFiltro('tarjetas')).toBe('tarjetas')
  })
  it('ausente o inválido es todo', () => {
    expect(parsearFiltro(null)).toBe('todo')
    expect(parsearFiltro('')).toBe('todo')
    expect(parsearFiltro('todo')).toBe('todo')
    expect(parsearFiltro('xyz')).toBe('todo')
  })
})
