import { describe, expect, it } from 'vitest'
import {
  MODOS,
  columnasPorModo,
  columnasSinPresupuesto,
  descripcionModo,
  frenteAlMesAnterior,
  masOpcionesAbiertas,
  muestraAvisos,
  muestraNotificaciones,
  muestraPresupuestos,
} from './modo'
import type { Categoria } from './tipos'

const cat = (id: string, orden: number, presupuesto: number | null = null): Categoria => ({
  id,
  nombre: id,
  icono: 'tag',
  color: 'gris',
  presupuesto,
  avisos: [80, 100],
  sistema: null,
  orden,
})

describe('modo', () => {
  it('Simple oculta presupuestos, avisos y notificaciones; Avanzada los muestra', () => {
    for (const f of [muestraPresupuestos, muestraAvisos, muestraNotificaciones]) {
      expect(f('simple')).toBe(false)
      expect(f('avanzada')).toBe(true)
    }
  })

  it('textos de los modos', () => {
    expect(MODOS.map((m) => m.nombre)).toEqual(['Simple', 'Avanzada'])
    expect(descripcionModo('simple')).toBe('Solo te muestra lo que necesitas')
    expect(descripcionModo('avanzada')).toBe('Presupuestos, avisos, tarjetas y reportes completos')
  })
})

describe('columnasSinPresupuesto', () => {
  const cats = [cat('a', 0, 500), cat('b', 1), cat('c', 2)]

  it('gastos 100/50/0 → alturas 1, 0.5, 0 y sin porcentaje ni presupuesto', () => {
    const cols = columnasSinPresupuesto(cats, { a: 100, b: 50, c: 0 })
    expect(cols.map((c) => c.alturaTarro)).toEqual([1, 0.5, 0])
    for (const c of cols) {
      expect(c.presupuesto).toBeNull()
      expect(c.pct).toBe(0)
      expect(c.alerta).toBe(false)
      expect(c.excedido).toBe(false)
    }
  })

  it('ordena por gasto y todo en cero no divide por cero', () => {
    expect(columnasSinPresupuesto(cats, { b: 10, c: 30 }).map((c) => c.etiqueta)).toEqual([
      'c',
      'b',
      'a',
    ])
    expect(columnasSinPresupuesto(cats, {}).map((c) => c.alturaTarro)).toEqual([0, 0, 0])
  })

  it('máximo 8 columnas', () => {
    const muchas = Array.from({ length: 12 }, (_, i) => cat(`k${i}`, i))
    expect(columnasSinPresupuesto(muchas, {})).toHaveLength(8)
  })
})

describe('columnasPorModo', () => {
  const cats = [cat('a', 0, 500), cat('b', 1), cat('c', 2)]
  const gastado = { a: 100, b: 50, c: 0 }

  it('Simple: solo categorías con gasto, sin presupuesto', () => {
    const cols = columnasPorModo('simple', cats, gastado, true)
    expect(cols.map((c) => c.etiqueta)).toEqual(['a', 'b'])
    expect(cols.every((c) => c.presupuesto === null)).toBe(true)
  })

  it('Avanzada: usa los tarros con presupuesto', () => {
    const cols = columnasPorModo('avanzada', cats, gastado, false)
    expect(cols.map((c) => c.etiqueta)).toEqual(['a'])
    expect(cols[0]?.presupuesto).toBe(500)
  })
})

describe('frenteAlMesAnterior', () => {
  const f = (n: number): string => `$${n}`
  it('más, menos, igual y sin gastos', () => {
    expect(frenteAlMesAnterior(150, 100, f)).toEqual({
      diferencia: 50,
      texto: 'Gastaste $50 más que el mes anterior',
    })
    expect(frenteAlMesAnterior(60, 100, f).texto).toBe('Gastaste $40 menos que el mes anterior')
    expect(frenteAlMesAnterior(100, 100, f).texto).toBe('Gastaste lo mismo que el mes anterior')
    expect(frenteAlMesAnterior(0, 0, f).texto).toBe('Sin gastos en este mes ni en el anterior')
  })
})

describe('masOpcionesAbiertas', () => {
  const base = { metodoPago: 'efectivo', mesManual: false, tipoIngreso: 'variable' as const }
  it('cerrado por defecto', () => {
    expect(masOpcionesAbiertas(base)).toBe(false)
    expect(masOpcionesAbiertas({ ...base, tipoIngreso: null })).toBe(false)
  })
  it('abierto con tarjeta, mes manual o ingreso fijo', () => {
    expect(masOpcionesAbiertas({ ...base, metodoPago: 'tc' })).toBe(true)
    expect(masOpcionesAbiertas({ ...base, mesManual: true })).toBe(true)
    expect(masOpcionesAbiertas({ ...base, tipoIngreso: 'fijo' })).toBe(true)
  })
})
