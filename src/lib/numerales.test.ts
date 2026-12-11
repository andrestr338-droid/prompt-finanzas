import { describe, expect, it } from 'vitest'
import { extraerMonto, normalizar, palabrasANumero } from './numerales'

const monto = (t: string): number | null => extraerMonto(t)?.monto ?? null

describe('normalizar', () => {
  it('minúsculas, sin tildes, espacios colapsados', () => {
    expect(normalizar('  Un  MILLÓN   Ñandú ')).toBe('un millon nandu')
  })
  it('quita signos salvo . y , dentro de números', () => {
    expect(normalizar('¡Café, con leche! $ 40.000, ya.')).toBe('cafe con leche 40.000 ya')
    expect(normalizar('8700,00')).toBe('8700,00')
    expect(normalizar('1.5 millones')).toBe('1.5 millones')
  })
})

describe('extraerMonto: cifras', () => {
  it.each([
    ['40.000', 40000],
    ['40,000', 40000],
    ['$ 40.000', 40000],
    ['40k', 40000],
    ['40 mil', 40000],
    ['15 lucas', 15000],
    ['1.5 millones', 1500000],
    ['8700,00', 8700],
    ['40000', 40000],
    ['3 mil quinientos', 3500],
    ['20 mil y 30 mil', 20000],
    ['dos cafes 10 mil', 10000],
    ['dos pasajes 5 mil', 5000],
  ])('%s -> %i', (texto, esperado) => {
    expect(monto(texto)).toBe(esperado)
  })
})

describe('extraerMonto: palabras', () => {
  it.each([
    ['cuarenta mil', 40000],
    ['cuarenta y cinco mil quinientos', 45500],
    ['un millon doscientos mil', 1200000],
    ['dos millones y medio', 2500000],
    ['mil quinientos', 1500],
    ['doscientos', 200],
    ['ciento veinte mil', 120000],
  ])('%s -> %i', (texto, esperado) => {
    expect(monto(texto)).toBe(esperado)
  })

  it('sin monto -> null', () => {
    expect(extraerMonto('almuerzo')).toBeNull()
    expect(extraerMonto('')).toBeNull()
  })

  it('1.2.3 no es un monto (no finito)', () => {
    expect(extraerMonto('1.2.3')).toBeNull()
  })

  it('un "un" suelto no es monto', () => {
    expect(monto('un almuerzo 20 mil')).toBe(20000)
  })

  it('desde/hasta delimitan el monto en el texto normalizado', () => {
    const t = normalizar('pague cuarenta mil en almuerzo')
    const r = extraerMonto(t)
    expect(r && t.slice(r.desde, r.hasta)).toBe('cuarenta mil')
  })
})

describe('palabrasANumero', () => {
  it('compone números en palabras', () => {
    expect(palabrasANumero(['cuarenta', 'y', 'cinco', 'mil', 'quinientos'])).toBe(45500)
    expect(palabrasANumero(['novecientos', 'noventa', 'y', 'nueve', 'millones'])).toBe(999000000)
    expect(palabrasANumero(['veintiun', 'mil'])).toBe(21000)
  })
  it('null si no es número o está vacío', () => {
    expect(palabrasANumero([])).toBeNull()
    expect(palabrasANumero(['hola'])).toBeNull()
    expect(palabrasANumero(['constructor'])).toBeNull()
  })
})
