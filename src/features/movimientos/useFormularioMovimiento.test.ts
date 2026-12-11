import { describe, expect, it } from 'vitest'
import { categoriasIniciales } from '../../lib/categorias'
import type { Movimiento, Tarjeta } from '../../lib/tipos'
import {
  aDatos,
  alCambiarFecha,
  alternarMesAnterior,
  formDesdeInterpretacion,
  formDesdeMovimiento,
  formInicial,
} from './useFormularioMovimiento'

const TARJETAS: Tarjeta[] = [{ id: 't1', nombre: 'Visa' }]
const CATS = categoriasIniciales()

describe('formInicial', () => {
  it('gasto: Varios preseleccionada, fecha de hoy y mes del mes visto', () => {
    const f = formInicial('gasto', '2026-11-27', '2026-11')
    expect(f.categoriaId).toBe('varios')
    expect(f.mes).toBe('2026-11')
    expect(f.fecha).toBe('2026-11-27')
    expect(f.metodoPago).toBe('efectivo')
    expect(f.mesManual).toBe(false)
  })
  it('viendo octubre: el gasto es de octubre y el mes queda manual', () => {
    const f = formInicial('gasto', '2026-11-27', '2026-10')
    expect(f.mes).toBe('2026-10')
    expect(f.mesManual).toBe(true)
  })
})

describe('alternarMesAnterior', () => {
  it('alterna al mes anterior y vuelve', () => {
    const f = formInicial('gasto', '2026-11-27', '2026-11')
    const a = alternarMesAnterior(f)
    expect(a.mes).toBe('2026-10')
    expect(a.mesManual).toBe(true)
    expect(alternarMesAnterior(a).mes).toBe('2026-11')
  })
})

describe('alCambiarFecha', () => {
  it('con mesManual false mueve el mes', () => {
    const f = alCambiarFecha(formInicial('gasto', '2026-11-27', '2026-11'), '2026-10-30')
    expect(f.fecha).toBe('2026-10-30')
    expect(f.mes).toBe('2026-10')
  })
  it('con mesManual true no lo mueve', () => {
    const f = alCambiarFecha(formInicial('gasto', '2026-11-27', '2026-10'), '2026-12-01')
    expect(f.fecha).toBe('2026-12-01')
    expect(f.mes).toBe('2026-10')
  })
})

describe('aDatos', () => {
  it('monto 0 → error', () => {
    const r = aDatos(formInicial('gasto', '2026-11-27', '2026-11'), TARJETAS, CATS)
    expect(r).toHaveProperty('error')
  })
  it("metodoPago 'tc' sin tarjeta → error", () => {
    const f = { ...formInicial('gasto', '2026-11-27', '2026-11'), monto: 45000 }
    expect(aDatos({ ...f, metodoPago: 'tc', tarjetaId: null }, TARJETAS, CATS)).toHaveProperty(
      'error',
    )
    expect(
      aDatos({ ...f, metodoPago: 'tc', tarjetaId: 'no-existe' }, TARJETAS, CATS),
    ).toHaveProperty('error')
    expect(aDatos({ ...f, metodoPago: 'tc', tarjetaId: 't1' }, TARJETAS, CATS)).toMatchObject({
      metodoPago: 'tc',
      tarjetaId: 't1',
    })
  })
  it('gasto válido en efectivo', () => {
    const f = { ...formInicial('gasto', '2026-11-27', '2026-11'), monto: 45000 }
    expect(aDatos(f, TARJETAS, CATS)).toEqual({
      tipo: 'gasto',
      monto: 45000,
      categoriaId: 'varios',
      descripcion: '',
      fecha: '2026-11-27',
      mes: '2026-11',
      metodoPago: 'efectivo',
      tarjetaId: null,
      tipoIngreso: null,
      fuente: null,
    })
  })
  it("tipo 'ingreso' → categoria null, efectivo y sin tarjeta", () => {
    const f = {
      ...formInicial('ingreso', '2026-11-27', '2026-11'),
      monto: 4200000,
      metodoPago: 'tc' as const,
      tarjetaId: 't1',
      fuente: ' Salario ',
    }
    expect(aDatos(f, TARJETAS, CATS)).toMatchObject({
      tipo: 'ingreso',
      categoriaId: null,
      metodoPago: 'efectivo',
      tarjetaId: null,
      tipoIngreso: 'variable',
      fuente: 'Salario',
    })
  })
  it('categoría que no existe en el almacén → error; una existente pasa', () => {
    const f = { ...formInicial('gasto', '2026-11-27', '2026-11'), monto: 1000 }
    expect(aDatos({ ...f, categoriaId: 'zzz' }, TARJETAS, CATS)).toEqual({
      error: 'Elige una categoría válida',
    })
    expect(aDatos({ ...f, categoriaId: 'casa' }, TARJETAS, CATS)).toMatchObject({
      categoriaId: 'casa',
    })
  })
  it('fecha o mes inválidos → error', () => {
    const f = { ...formInicial('gasto', '2026-11-27', '2026-11'), monto: 1000 }
    expect(aDatos({ ...f, fecha: '2026-13-01' }, TARJETAS, CATS)).toHaveProperty('error')
    expect(aDatos({ ...f, mes: '2026-13' }, TARJETAS, CATS)).toHaveProperty('error')
  })
})

describe('formDesdeMovimiento', () => {
  it('copia los campos y marca mesManual si el mes difiere de la fecha', () => {
    const m: Movimiento = {
      id: 'm1',
      tipo: 'gasto',
      monto: 15000,
      categoriaId: 'casa',
      descripcion: 'Internet',
      fecha: '2026-11-03',
      mes: '2026-10',
      metodoPago: 'efectivo',
      tarjetaId: null,
      pagadoCon: null,
      liquidaTarjeta: null,
      abonoCapital: null,
      tipoIngreso: null,
      fuente: null,
      fijoId: 'f1',
      deudaId: null,
      metaId: null,
      creadoEn: '2026-11-03T10:00:00.000Z',
    }
    const f = formDesdeMovimiento(m)
    expect(f).toMatchObject({
      tipo: 'gasto',
      monto: 15000,
      categoriaId: 'casa',
      descripcion: 'Internet',
      mes: '2026-10',
      mesManual: true,
      tipoIngreso: null,
      fuente: '',
    })
  })

  it('un ingreso con tipoIngreso null se edita y se guarda sin inventarle tipo', () => {
    const m: Movimiento = {
      id: 'i1',
      tipo: 'ingreso',
      monto: 2_000_000,
      categoriaId: null,
      descripcion: 'Salario',
      fecha: '2026-11-01',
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
      creadoEn: '2026-11-01T10:00:00.000Z',
    }
    const f = formDesdeMovimiento(m)
    expect(f.tipoIngreso).toBeNull()
    expect(aDatos({ ...f, monto: 2_100_000 }, TARJETAS, CATS)).toMatchObject({
      tipo: 'ingreso',
      monto: 2_100_000,
      tipoIngreso: null,
    })
    expect(aDatos({ ...f, tipoIngreso: 'fijo' }, TARJETAS, CATS)).toMatchObject({
      tipoIngreso: 'fijo',
    })
    expect(formDesdeMovimiento({ ...m, tipoIngreso: 'fijo' }).tipoIngreso).toBe('fijo')
  })
})

describe('formDesdeInterpretacion', () => {
  const base = {
    tipo: 'gasto' as const,
    monto: 40000 as number | null,
    descripcion: 'Almuerzo',
    categoriaId: 'comida' as string | null,
    metodoPago: 'tc' as const,
    tarjetaId: 't1' as string | null,
    fecha: '2026-12-10',
    entendido: { monto: true, categoria: 'nombre' as const },
  }
  it('rellena monto, categoría, descripción, método, tarjeta y fecha', () => {
    const f = formDesdeInterpretacion(base, '2026-12')
    expect(f).toMatchObject({
      tipo: 'gasto',
      monto: 40000,
      categoriaId: 'comida',
      descripcion: 'Almuerzo',
      metodoPago: 'tc',
      tarjetaId: 't1',
      fecha: '2026-12-10',
      mes: '2026-12',
      mesManual: false,
    })
  })
  it('sin monto ni categoría: 0 y Varios', () => {
    const f = formDesdeInterpretacion({ ...base, monto: null, categoriaId: null }, '2026-12')
    expect(f.monto).toBe(0)
    expect(f.categoriaId).toBe('varios')
  })
})
