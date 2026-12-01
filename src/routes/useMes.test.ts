import { describe, expect, it } from 'vitest'
import { parsearMes, urlConMes } from './useMes'

function partes(url: string) {
  const [ruta = '', consulta = ''] = url.split('?')
  return { ruta, params: Object.fromEntries(new URLSearchParams(consulta)) }
}

describe('urlConMes', () => {
  it('cambia el mes y conserva el resto de la consulta', () => {
    expect(partes(urlConMes('/gastos', '?mes=2026-10&filtro=gastos', '2026-09', '2026-11'))).toEqual({
      ruta: '/gastos',
      params: { mes: '2026-09', filtro: 'gastos' },
    })
  })
  it('quita mes si es el actual y no deja consulta vacía', () => {
    expect(urlConMes('/gastos', '?mes=2026-10', '2026-11', '2026-11')).toBe('/gastos')
  })
  it('agrega mes a una consulta existente', () => {
    expect(partes(urlConMes('/', '?cat=comida', '2026-10', '2026-11'))).toEqual({
      ruta: '/',
      params: { cat: 'comida', mes: '2026-10' },
    })
  })
})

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
