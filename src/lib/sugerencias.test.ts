import { describe, expect, it } from 'vitest'
import { sugerirCategoria } from './sugerencias'
import type { Movimiento } from './tipos'

let n = 0
function mov(p: Partial<Movimiento>): Movimiento {
  n += 1
  return {
    id: `m${n}`,
    tipo: 'gasto',
    monto: 1000,
    categoriaId: 'varios',
    descripcion: '',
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
    creadoEn: `2026-12-01T10:00:${String(n % 60).padStart(2, '0')}.000Z`,
    ...p,
  }
}

describe('sugerirCategoria', () => {
  const cafes = [
    mov({ descripcion: 'Starbucks', categoriaId: 'cafe' }),
    mov({ descripcion: 'Starbucks', categoriaId: 'cafe' }),
    mov({ descripcion: 'starbucks', categoriaId: 'cafe' }),
    mov({ descripcion: 'Starbucks', categoriaId: 'varios' }),
  ]

  it('devuelve la categoría más frecuente de la misma descripción', () => {
    expect(sugerirCategoria('Starbucks', cafes)).toBe('cafe')
  })
  it('también si el texto contiene la descripción', () => {
    expect(sugerirCategoria('starbucks centro', cafes)).toBe('cafe')
  })
  it('también si la descripción contiene todas las palabras del texto', () => {
    expect(sugerirCategoria('starbucks', [mov({ descripcion: 'Starbucks centro', categoriaId: 'cafe' })])).toBe('cafe')
  })
  it('sin coincidencias o texto vacío -> null', () => {
    expect(sugerirCategoria('gimnasio', cafes)).toBeNull()
    expect(sugerirCategoria('', cafes)).toBeNull()
  })
  it('empate -> la más reciente (creadoEn)', () => {
    const lista = [
      mov({ descripcion: 'Taxi', categoriaId: 'a', creadoEn: '2026-12-01T10:00:00.000Z' }),
      mov({ descripcion: 'Taxi', categoriaId: 'b', creadoEn: '2026-12-05T10:00:00.000Z' }),
    ]
    expect(sugerirCategoria('taxi', lista)).toBe('b')
  })
  it('solo mira los 20 más recientes que coinciden', () => {
    const dia = (i: number): string => `2026-${i < 15 ? '01' : '11'}-${String((i % 15) + 1).padStart(2, '0')}T10:00:00.000Z`
    // 15 de 'a' en enero y 10 de 'b' en noviembre: sin corte ganaría 'a' (15 a 10);
    // con los 20 más recientes quedan 10 'b' y 10 'a' -> empate -> gana la más reciente ('b').
    const lista = Array.from({ length: 25 }, (_, i) =>
      mov({ descripcion: 'Pan', categoriaId: i < 15 ? 'a' : 'b', creadoEn: dia(i) }),
    )
    expect(sugerirCategoria('pan', lista)).toBe('b')
  })
  it('los ingresos no cuentan', () => {
    const lista = [
      mov({ descripcion: 'Freelance', tipo: 'ingreso', categoriaId: null }),
      mov({ descripcion: 'Freelance', tipo: 'ingreso', categoriaId: 'x' }),
    ]
    expect(sugerirCategoria('freelance', lista)).toBeNull()
  })
})
