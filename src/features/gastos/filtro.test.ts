import { describe, expect, it } from 'vitest'
import { conFiltro, parsearFiltro, rutaPresupuesto } from './filtro'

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

describe('conFiltro', () => {
  it('omite el filtro cuando es todo', () => {
    expect(conFiltro('/gastos/nuevo?tipo=gasto', 'todo')).toBe('/gastos/nuevo?tipo=gasto')
  })
  it('agrega el filtro a una ruta sin consulta', () => {
    expect(conFiltro('/gastos/movimientos/a', 'tarjetas')).toBe(
      '/gastos/movimientos/a?filtro=tarjetas',
    )
  })
  it('se mezcla con una consulta existente', () => {
    expect(conFiltro('/gastos/nuevo?tipo=gasto&mes=2026-10', 'gastos')).toBe(
      '/gastos/nuevo?tipo=gasto&mes=2026-10&filtro=gastos',
    )
  })
})

describe('rutaPresupuesto', () => {
  it('desde la raíz no duplica la barra', () =>
    expect(rutaPresupuesto('/', 'varios')).toBe('/presupuestos/varios'))
  it('desde /gastos cuelga de la pestaña', () =>
    expect(rutaPresupuesto('/gastos', 'varios')).toBe('/gastos/presupuestos/varios'))
})
