import { describe, expect, it } from 'vitest'
import type { Movimiento } from '../../lib/tipos'
import { conFiltro, conFiltros, filtrarMovimientos, parsearFiltro, parsearFiltros } from './filtro'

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

describe('parsearFiltros', () => {
  it('cat fuerza el filtro gastos', () => {
    expect(parsearFiltros(new URLSearchParams('cat=comida'))).toEqual({
      filtro: 'gastos',
      cat: 'comida',
    })
  })
  it('sin cat devuelve solo el filtro', () => {
    expect(parsearFiltros(new URLSearchParams('filtro=ingresos'))).toEqual({
      filtro: 'ingresos',
      cat: null,
    })
    expect(parsearFiltros(new URLSearchParams('cat='))).toEqual({ filtro: 'todo', cat: null })
  })
  it('tarjetas o ingresos junto con cat descartan cat', () => {
    expect(parsearFiltros(new URLSearchParams('filtro=tarjetas&cat=comida'))).toEqual({
      filtro: 'tarjetas',
      cat: null,
    })
    expect(parsearFiltros(new URLSearchParams('filtro=ingresos&cat=comida'))).toEqual({
      filtro: 'ingresos',
      cat: null,
    })
  })
})

describe('conFiltros', () => {
  it('escribe cat y no filtro', () => {
    expect(conFiltros('/gastos?mes=2026-10', { filtro: 'todo', cat: 'comida' })).toBe(
      '/gastos?mes=2026-10&cat=comida',
    )
    expect(conFiltros('/gastos', { filtro: 'gastos', cat: 'comida' })).toBe('/gastos?cat=comida')
  })
  it('escribe el filtro cuando no hay cat', () => {
    expect(conFiltros('/gastos', { filtro: 'ingresos', cat: null })).toBe('/gastos?filtro=ingresos')
  })
  it('todo sin cat no cambia la ruta', () => {
    expect(conFiltros('/gastos?mes=2026-10', { filtro: 'todo', cat: null })).toBe(
      '/gastos?mes=2026-10',
    )
  })
  it('reemplaza un filtro o cat viejo que ya traía la ruta', () => {
    expect(conFiltros('/gastos?filtro=ingresos&mes=2026-10', { filtro: 'todo', cat: 'casa' })).toBe(
      '/gastos?mes=2026-10&cat=casa',
    )
    expect(conFiltros('/gastos?cat=casa', { filtro: 'tarjetas', cat: null })).toBe(
      '/gastos?filtro=tarjetas',
    )
    expect(conFiltros('/gastos?cat=casa&filtro=gastos', { filtro: 'todo', cat: null })).toBe('/gastos')
  })
})

describe('filtrarMovimientos', () => {
  const base: Movimiento = {
    id: 'x',
    tipo: 'gasto',
    monto: 1000,
    categoriaId: 'comida',
    descripcion: '',
    fecha: '2026-11-10',
    mes: '2026-11',
    metodoPago: 'efectivo',
    tarjetaId: null,
    pagadoCon: null,
    liquidaTarjeta: null,
    abonoCapital: null,
    tipoIngreso: null,
    fuente: null,
    fijoId: null,
    deudaId: null,
    metaId: null,
    creadoEn: '2026-11-10T10:00:00.000Z',
  }
  const efectivo: Movimiento = { ...base, id: 'efectivo' }
  const tarjeta: Movimiento = { ...base, id: 'tarjeta', metodoPago: 'tc', tarjetaId: 't1' }
  const otraCat: Movimiento = { ...base, id: 'otra', categoriaId: 'casa' }
  const ingreso: Movimiento = {
    ...base,
    id: 'ingreso',
    tipo: 'ingreso',
    categoriaId: null,
    tipoIngreso: 'fijo',
  }
  const todos = [efectivo, tarjeta, otraCat, ingreso]
  const ids = (ms: Movimiento[]) => ms.map((m) => m.id)

  it('con cat incluye los ítems de tarjeta de esa categoría', () => {
    expect(ids(filtrarMovimientos(todos, { filtro: 'gastos', cat: 'comida' }))).toEqual([
      'efectivo',
      'tarjeta',
    ])
  })
  it('sin cat excluye los ítems de tarjeta', () => {
    expect(ids(filtrarMovimientos(todos, { filtro: 'todo', cat: null }))).toEqual([
      'efectivo',
      'otra',
      'ingreso',
    ])
    expect(ids(filtrarMovimientos(todos, { filtro: 'gastos', cat: null }))).toEqual([
      'efectivo',
      'otra',
    ])
  })
  it('ingresos deja solo ingresos', () => {
    expect(ids(filtrarMovimientos(todos, { filtro: 'ingresos', cat: null }))).toEqual(['ingreso'])
  })
})
