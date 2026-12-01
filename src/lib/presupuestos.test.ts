import { describe, expect, it } from 'vitest'
import { mensajeAviso, podarAvisosDisparados, porcentajesCruzados } from './presupuestos'
import type { Categoria } from './tipos'

describe('porcentajesCruzados', () => {
  it('cruza 80 y 100 de una vez, ascendente', () =>
    expect(porcentajesCruzados(500000, 720000, 700000, [80, 100], [])).toEqual([80, 100]))
  it('omite los ya disparados', () =>
    expect(porcentajesCruzados(500000, 720000, 700000, [80, 100], [80])).toEqual([100]))
  it('al bajar: vacío', () =>
    expect(porcentajesCruzados(720000, 600000, 700000, [80, 100], [])).toEqual([]))
  it('presupuesto 0: vacío', () => expect(porcentajesCruzados(0, 10, 0, [80], [])).toEqual([]))
  it('ordena aunque avisos vengan desordenados', () =>
    expect(porcentajesCruzados(0, 700000, 700000, [100, 50], [])).toEqual([50, 100]))
  it('ya estaba por encima: vacío', () =>
    expect(porcentajesCruzados(600000, 650000, 700000, [80], [])).toEqual([]))
})

describe('mensajeAviso', () => {
  it('arma título y cuerpo', () => {
    const cat: Categoria = {
      id: 'comida',
      nombre: 'Comida',
      icono: 'receipt',
      color: 'gris',
      presupuesto: 700000,
      avisos: [80],
      sistema: null,
      orden: 0,
    }
    expect(mensajeAviso(cat, 80, 562000, '2026-11')).toEqual({
      titulo: 'Comida al 80 %',
      cuerpo: 'Llevas $ 562.000 de $ 700.000 en noviembre',
    })
  })
})

describe('podarAvisosDisparados', () => {
  it('borra meses anteriores a mesActual − 3 y conserva el resto', () => {
    const x = { '2026-07': { a: [80 as const] }, '2026-08': { a: [100 as const] }, '2026-11': {} }
    const r = podarAvisosDisparados(x, '2026-11')
    expect(Object.keys(r)).toEqual(['2026-08', '2026-11'])
    expect(r).not.toBe(x)
    expect(Object.keys(x)).toHaveLength(3)
  })
})
