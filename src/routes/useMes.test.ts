import { describe, expect, it } from 'vitest'
import { parsearMes } from './useMes'

describe('parsearMes', () => {
  const hoy = '2026-11'

  it('un mes inválido cae al actual', () => {
    expect(parsearMes('2026-13', hoy)).toBe('2026-11')
  })

  it('texto basura cae al actual', () => {
    expect(parsearMes('hola', hoy)).toBe('2026-11')
  })

  it('sin parámetro cae al actual', () => {
    expect(parsearMes(null, hoy)).toBe('2026-11')
  })

  it('un mes válido se respeta', () => {
    expect(parsearMes('2025-02', hoy)).toBe('2025-02')
  })
})
