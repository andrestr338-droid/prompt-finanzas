import { describe, expect, it } from 'vitest'
import { esMontoValido, formatConSigno, formatCOP, sinSigno, formatCOPCorto, formatCOPInput, formatCorto, parseCOP } from './dinero'

describe('dinero', () => {
  it('formatea miles con punto y espacio tras el signo', () =>
    expect(formatCOP(1284500)).toBe('$ 1.284.500'))
  it('negativos con U+2212 delante', () => expect(formatCOP(-5000)).toBe('−$ 5.000'))
  it('formatConSigno pone + o − (U+2212) con espacio', () => {
    expect(formatConSigno(1000)).toBe('+ $ 1.000')
    expect(formatConSigno(-1000)).toBe('− $ 1.000')
    expect(formatConSigno(0)).toBe('+ $ 0')
    expect(formatConSigno(NaN)).toBe('+ $ 0')
  })
  it('NaN y no finitos son $ 0', () => {
    expect(formatCOP(NaN)).toBe('$ 0')
    expect(formatCOP(Infinity)).toBe('$ 0')
  })
  it('formatCOPInput deja solo dígitos con miles', () => {
    expect(formatCOPInput('45a000')).toBe('45.000')
    expect(formatCOPInput('abc')).toBe('')
  })
  it('parseCOP lee lo que formatCOPInput escribe', () =>
    expect(parseCOP('1.284.500')).toBe(1284500))
  it('esMontoValido rechaza 0, negativos, decimales y NaN', () => {
    for (const v of [0, -1, 1.5, NaN, '5', null]) expect(esMontoValido(v)).toBe(false)
    expect(esMontoValido(45000)).toBe(true)
  })
  it('formatCOPCorto abrevia millones y miles', () => {
    expect(formatCOPCorto(11_200_000)).toBe('$ 11,2 M')
    expect(formatCOPCorto(1_000_000)).toBe('$ 1 M')
    expect(formatCOPCorto(850_000)).toBe('$ 850 mil')
    expect(formatCOPCorto(10_000)).toBe('$ 10 mil')
  })
  it('formatCOPCorto usa formatCOP bajo 10.000 y con negativos', () => {
    expect(formatCOPCorto(0)).toBe('$ 0')
    expect(formatCOPCorto(1_500)).toBe('$ 1.500')
    expect(formatCOPCorto(-2_500_000)).toBe('−$ 2,5 M')
    expect(formatCOPCorto(NaN)).toBe('$ 0')
  })
  it('formatCorto abrevia sin signo de moneda', () => {
    expect(formatCorto(812_000)).toBe('812k')
    expect(formatCorto(1_160_000)).toBe('1,16M')
    expect(formatCorto(1_000_000)).toBe('1M')
    expect(formatCorto(950)).toBe('950')
    expect(formatCorto(0)).toBe('0')
  })
  it('formatCorto en los bordes', () => {
    expect(formatCorto(999)).toBe('999')
    expect(formatCorto(1000)).toBe('1k')
    expect(formatCorto(999_999)).toBe('1M') // 1000k se redondea a millones
    expect(formatCorto(1_004_999)).toBe('1M')
    expect(formatCorto(1_005_000)).toBe('1,01M')
    expect(formatCorto(-1500)).toBe('−2k')
    expect(formatCorto(-950)).toBe('−950')
    expect(formatCorto(Number.NaN)).toBe('0')
    expect(formatCorto(Number.POSITIVE_INFINITY)).toBe('0')
  })
  it('sinSigno quita el símbolo y el signo', () => {
    expect(sinSigno(1284500)).toBe('1.284.500')
    expect(sinSigno(-5000)).toBe('5.000')
    expect(sinSigno(0)).toBe('0')
  })
})
