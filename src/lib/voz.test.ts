import { describe, expect, it } from 'vitest'
import { interpretarFrase, resumenInterpretacion, type Interpretacion } from './voz'
import type { Categoria, Movimiento, Tarjeta } from './tipos'

const cat = (id: string, nombre: string, orden: number): Categoria => ({
  id,
  nombre,
  icono: 'receipt',
  color: 'gris',
  presupuesto: null,
  avisos: [],
  sistema: id === 'varios' ? 'varios' : null,
  orden,
})
const categorias = [cat('varios', 'Varios', 0), cat('comida', 'Comida', 1), cat('transporte', 'Transporte', 2)]
const tarjetas: Tarjeta[] = [
  { id: 't-visa', nombre: 'Visa' },
  { id: 't-master', nombre: 'Master' },
]
const HOY = '2026-12-11'

function gasto(descripcion: string, categoriaId: string): Movimiento {
  return {
    id: `m-${descripcion}`,
    tipo: 'gasto',
    monto: 1000,
    categoriaId,
    descripcion,
    fecha: '2026-12-01',
    mes: '2026-12',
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
    creadoEn: '2026-12-01T10:00:00.000Z',
  }
}

const decir = (frase: string, movimientos: Movimiento[] = []): Interpretacion =>
  interpretarFrase(frase, { categorias, tarjetas, movimientos, hoy: HOY })

describe('interpretarFrase', () => {
  it('1. cuarenta mil en almuerzo con tarjeta', () => {
    const i = decir('cuarenta mil en almuerzo con tarjeta')
    expect(i).toEqual({
      tipo: 'gasto',
      monto: 40000,
      descripcion: 'Almuerzo',
      categoriaId: 'varios',
      metodoPago: 'tc',
      tarjetaId: null,
      fecha: HOY,
      entendido: { monto: true, categoria: 'ninguna' },
    })
  })

  it('1b. con movimientos previos, la categoría es aprendida', () => {
    const i = decir('cuarenta mil en almuerzo con tarjeta', [gasto('Almuerzo', 'comida')])
    expect(i.categoriaId).toBe('comida')
    expect(i.entendido.categoria).toBe('aprendida')
  })

  it('2. gaste 25 mil en comida -> categoría por nombre, sin descripción', () => {
    const i = decir('gaste 25 mil en comida')
    expect(i).toMatchObject({ tipo: 'gasto', monto: 25000, categoriaId: 'comida', descripcion: '' })
    expect(i.entendido.categoria).toBe('nombre')
  })

  it('3. taxi 15 lucas con la visa', () => {
    expect(decir('taxi 15 lucas con la visa')).toMatchObject({
      monto: 15000,
      descripcion: 'Taxi',
      metodoPago: 'tc',
      tarjetaId: 't-visa',
    })
  })

  it('4. me pagaron dos millones de nomina -> ingreso en efectivo', () => {
    const i = decir('me pagaron dos millones de nomina')
    expect(i).toMatchObject({
      tipo: 'ingreso',
      monto: 2000000,
      descripcion: 'Nomina',
      metodoPago: 'efectivo',
      tarjetaId: null,
      categoriaId: null,
    })
  })

  it('5. ayer 12.500 de transporte en efectivo', () => {
    expect(decir('ayer 12.500 de transporte en efectivo')).toMatchObject({
      monto: 12500,
      fecha: '2026-12-10',
      categoriaId: 'transporte',
      metodoPago: 'efectivo',
      descripcion: '',
    })
  })

  it('6. el lunes pague 80 mil del gimnasio', () => {
    expect(decir('el lunes pague 80 mil del gimnasio')).toMatchObject({
      monto: 80000,
      fecha: '2026-12-07',
      descripcion: 'Gimnasio',
    })
  })

  it('7. almuerzo (sin monto)', () => {
    const i = decir('almuerzo')
    expect(i.monto).toBeNull()
    expect(i.entendido.monto).toBe(false)
    expect(i.descripcion).toBe('Almuerzo')
  })

  it('8. 20 mil y 30 mil -> gana el primero', () => {
    expect(decir('20 mil y 30 mil').monto).toBe(20000)
  })

  it('9. mercado 230.000 nequi -> efectivo', () => {
    expect(decir('mercado 230.000 nequi')).toMatchObject({
      monto: 230000,
      metodoPago: 'efectivo',
      descripcion: 'Mercado',
    })
  })

  it('10. cafe con la master 8 mil', () => {
    expect(decir('cafe con la master 8 mil')).toMatchObject({
      monto: 8000,
      metodoPago: 'tc',
      tarjetaId: 't-master',
      descripcion: 'Cafe',
    })
  })

  it('11. ingreso 500 mil freelance', () => {
    expect(decir('ingreso 500 mil freelance')).toMatchObject({
      tipo: 'ingreso',
      monto: 500000,
      descripcion: 'Freelance',
    })
  })

  it('12. antier 10 mil parqueadero', () => {
    expect(decir('antier 10 mil parqueadero')).toMatchObject({
      monto: 10000,
      fecha: '2026-12-09',
      descripcion: 'Parqueadero',
    })
  })

  it('13. mayúsculas', () => {
    expect(decir('CUARENTA MIL EN ALMUERZO')).toEqual({
      ...decir('cuarenta mil en almuerzo'),
      metodoPago: 'efectivo',
    })
    expect(decir('CUARENTA MIL EN ALMUERZO')).toMatchObject({ monto: 40000, descripcion: 'Almuerzo', metodoPago: 'efectivo' })
  })

  it('14. un millón doscientos mil arriendo (con tilde)', () => {
    expect(decir('un millón doscientos mil arriendo')).toMatchObject({ monto: 1200000, descripcion: 'Arriendo' })
  })

  it('15. gasto de 5 mil pesos en chicles', () => {
    expect(decir('gasto de 5 mil pesos en chicles')).toMatchObject({ tipo: 'gasto', monto: 5000, descripcion: 'Chicles' })
  })

  it('16. transferencia y debito -> efectivo', () => {
    expect(decir('arriendo 900 mil transferencia')).toMatchObject({ metodoPago: 'efectivo', descripcion: 'Arriendo' })
    expect(decir('cine 30 mil debito')).toMatchObject({ metodoPago: 'efectivo', descripcion: 'Cine' })
  })

  it('17. credito y con tc -> tc sin tarjeta', () => {
    expect(decir('ropa 120 mil credito')).toMatchObject({ metodoPago: 'tc', tarjetaId: null, descripcion: 'Ropa' })
    expect(decir('ropa 120 mil con tc')).toMatchObject({ metodoPago: 'tc', tarjetaId: null, descripcion: 'Ropa' })
  })

  it('18. nombre de tarjeta sin la palabra tarjeta -> tc', () => {
    expect(decir('visa 50 mil gasolina')).toMatchObject({ metodoPago: 'tc', tarjetaId: 't-visa', descripcion: 'Gasolina' })
  })

  it('19. hoy explícito', () => {
    expect(decir('hoy 7 mil empanadas')).toMatchObject({ fecha: HOY, monto: 7000, descripcion: 'Empanadas' })
  })

  it('20. el domingo -> último domingo pasado', () => {
    expect(decir('el domingo 60 mil asado')).toMatchObject({ fecha: '2026-12-06', descripcion: 'Asado' })
  })

  it('21. un millon / mil pesos / 3 mil quinientos', () => {
    expect(decir('un millon de prima').monto).toBe(1000000)
    expect(decir('parqueadero mil pesos').monto).toBe(1000)
    expect(decir('tinto 3 mil quinientos').monto).toBe(3500)
  })

  it('22. frase vacía', () => {
    expect(decir('')).toMatchObject({
      tipo: 'gasto',
      monto: null,
      descripcion: '',
      categoriaId: 'varios',
      metodoPago: 'efectivo',
      fecha: HOY,
      entendido: { monto: false, categoria: 'ninguna' },
    })
  })

  it('23. solo un número', () => {
    expect(decir('40000')).toMatchObject({ monto: 40000, descripcion: '', entendido: { monto: true, categoria: 'ninguna' } })
  })

  it('24. verbos de ingreso: recibi, cobre, me entro', () => {
    expect(decir('recibi 300 mil de un cliente')).toMatchObject({ tipo: 'ingreso', monto: 300000, descripcion: 'Cliente' })
    expect(decir('cobre 1.5 millones de sueldo')).toMatchObject({ tipo: 'ingreso', monto: 1500000, descripcion: 'Sueldo' })
    expect(decir('me entro 200 mil')).toMatchObject({ tipo: 'ingreso', monto: 200000, descripcion: '' })
  })

  it('27. las cifras ganan a los numerales en palabras', () => {
    expect(decir('dos cafes 10 mil')).toMatchObject({ monto: 10000, descripcion: 'Dos cafes' })
  })

  it('25. un artículo "un" no es el monto', () => {
    expect(decir('un almuerzo 20 mil')).toMatchObject({ monto: 20000, descripcion: 'Almuerzo' })
  })

  it('26. "hoy" / palabras de fecha no ensucian la descripción de un gasto con día de la semana', () => {
    expect(decir('pague el viernes 15 mil de taxi')).toMatchObject({ fecha: '2026-12-04', descripcion: 'Taxi' })
  })
})

describe('resumenInterpretacion', () => {
  it('gasto con categoría, descripción y tarjeta', () => {
    const i = decir('cuarenta mil en almuerzo con tarjeta en comida')
    expect(resumenInterpretacion(i, categorias)).toBe('Gasto de $ 40.000 en Comida · Almuerzo · Tarjeta')
  })
  it('ingreso en efectivo, y sin monto', () => {
    expect(resumenInterpretacion(decir('me pagaron dos millones de nomina'), categorias)).toBe('Ingreso de $ 2.000.000 · Nomina')
    expect(resumenInterpretacion(decir('almuerzo'), categorias)).toBe('Gasto sin monto en Varios · Almuerzo')
  })
})
