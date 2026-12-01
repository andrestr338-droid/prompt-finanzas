import { describe, expect, it } from 'vitest'
import { aDatos, calcularPuedeGuardar, formInicial, fraseUso, type FormCategoria } from './useFormularioCategoria'
import type { Categoria } from '../../lib/tipos'

const comida: Categoria = {
  id: 'c1',
  nombre: 'Comida',
  icono: 'utensils',
  color: 'durazno',
  presupuesto: 700000,
  avisos: [50, 80, 100],
  sistema: null,
  orden: 4,
}

const valido: FormCategoria = {
  nombre: 'Comida',
  icono: 'utensils',
  color: 'durazno',
  conPresupuesto: true,
  presupuesto: 700000,
  avisos: [80, 100],
}

describe('fraseUso', () => {
  it('sin uso', () => expect(fraseUso({ movimientos: 0, fijos: 0 })).toBe('No tiene gastos.'))
  it('un gasto', () => expect(fraseUso({ movimientos: 1, fijos: 0 })).toBe('Su gasto pasará a Varios.'))
  it('varios gastos', () =>
    expect(fraseUso({ movimientos: 3, fijos: 0 })).toBe('Sus 3 gastos pasarán a Varios.'))
  it('un fijo', () => expect(fraseUso({ movimientos: 0, fijos: 1 })).toBe('Su fijo pasará a Varios.'))
  it('gastos y un fijo', () =>
    expect(fraseUso({ movimientos: 48, fijos: 1 })).toBe('Sus 48 gastos y su fijo pasarán a Varios.'))
  it('solo fijos', () => expect(fraseUso({ movimientos: 0, fijos: 3 })).toBe('Sus 3 fijos pasarán a Varios.'))
  it('un gasto y un fijo', () =>
    expect(fraseUso({ movimientos: 1, fijos: 1 })).toBe('Su gasto y su fijo pasarán a Varios.'))
  it('gastos y fijos', () =>
    expect(fraseUso({ movimientos: 2, fijos: 2 })).toBe('Sus 2 gastos y sus 2 fijos pasarán a Varios.'))
})

describe('formInicial', () => {
  it('nueva arranca con los avisos por defecto, recibo y gris', () => {
    const f = formInicial('nueva', undefined, [90])
    expect(f.avisos).toEqual([90])
    expect(f.icono).toBe('receipt')
    expect(f.color).toBe('gris')
    expect(f.conPresupuesto).toBe(false)
    expect(f.nombre).toBe('')
  })
  it('editar toma la categoría', () => {
    const f = formInicial('editar', comida, [90])
    expect(f.conPresupuesto).toBe(true)
    expect(f.presupuesto).toBe(700000)
    expect(f.avisos).toEqual([50, 80, 100])
    expect(f.nombre).toBe('Comida')
  })
  it('editar sin presupuesto', () => {
    const f = formInicial('editar', { ...comida, presupuesto: null }, [90])
    expect(f.conPresupuesto).toBe(false)
    expect(f.presupuesto).toBe(0)
  })
})

describe('aDatos', () => {
  it('sin presupuesto da null', () => {
    expect(aDatos({ ...valido, conPresupuesto: false }).presupuesto).toBeNull()
  })
  it('con presupuesto lo conserva y normaliza los avisos', () => {
    const d = aDatos({ ...valido, avisos: [100, 50, 100] })
    expect(d.presupuesto).toBe(700000)
    expect(d.avisos).toEqual([50, 100])
  })
})

describe('calcularPuedeGuardar', () => {
  it('nombre vacío', () => expect(calcularPuedeGuardar('El nombre debe tener entre 1 y 24 caracteres', { ...valido, nombre: '' })).toBe(false))
  it('nombre repetido', () => expect(calcularPuedeGuardar('Ya hay una categoría con ese nombre', valido)).toBe(false))
  it('presupuesto activo en 0', () =>
    expect(calcularPuedeGuardar(null, { ...valido, presupuesto: 0 })).toBe(false))
  it('válido', () => expect(calcularPuedeGuardar(null, valido)).toBe(true))
  it('sin presupuesto y monto 0 es válido', () =>
    expect(calcularPuedeGuardar(null, { ...valido, conPresupuesto: false, presupuesto: 0 })).toBe(true))
})
