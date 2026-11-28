import { describe, expect, it } from 'vitest'
import { esMontoValido, formatCOP, formatCOPInput, parseCOP } from './dinero'

describe('dinero', () => {
  it('formatea miles con punto y espacio tras el signo', () =>
    expect(formatCOP(1284500)).toBe('$ 1.284.500'))
  it('negativos con U+2212 delante', () => expect(formatCOP(-5000)).toBe('−$ 5.000'))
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
})
