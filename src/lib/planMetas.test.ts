import { describe, expect, it } from 'vitest'
import { calcularPlanMetas, mesesParaMeta } from './planMetas'
import type { MetaConActual } from './planMetas'

function meta(p: Partial<MetaConActual> = {}): MetaConActual {
  return {
    id: 'm1',
    nombre: 'Viaje',
    icono: 'plane',
    montoObjetivo: 1_000_000,
    montoInicial: 0,
    frecuenciaAhorro: 'mensual',
    aporteMensual: 100_000,
    fechaLimite: null,
    prioridad: 1,
    montoActual: 0,
    ...p,
  }
}

describe('mesesParaMeta', () => {
  it('mensual: faltante / aporte, redondeado hacia arriba', () => {
    expect(mesesParaMeta(meta({ montoActual: 250_000 }))).toBe(8)
  })
  it('quincenal x2 y semanal x4', () => {
    expect(mesesParaMeta(meta({ frecuenciaAhorro: 'quincenal' }))).toBe(5)
    expect(mesesParaMeta(meta({ frecuenciaAhorro: 'semanal' }))).toBe(3)
  })
  it('completada: 0; sin aporte: null', () => {
    expect(mesesParaMeta(meta({ montoActual: 1_000_000 }))).toBe(0)
    expect(mesesParaMeta(meta({ aporteMensual: 0 }))).toBeNull()
  })
})

describe('calcularPlanMetas', () => {
  it('disponible = max(0, ingresos - gastos - cuotas)', () => {
    expect(calcularPlanMetas([], 1_000_000, 400_000, 100_000).disponible).toBe(500_000)
    expect(calcularPlanMetas([], 100_000, 400_000, 100_000).disponible).toBe(0)
  })

  it('reparte el 30 % del disponible por meta, por prioridad', () => {
    const a = meta({ id: 'a', prioridad: 2 })
    const b = meta({ id: 'b', prioridad: 1 })
    const plan = calcularPlanMetas([a, b], 1_000_000, 0, 0)
    expect(plan.distribucion.map((d) => d.meta.id)).toEqual(['b', 'a'])
    expect(plan.distribucion[0]?.aporte).toBe(300_000)
    expect(plan.distribucion[0]?.mesesRestantes).toBe(4)
    expect(plan.restante).toBe(400_000)
  })

  it('meta completada: aporte 0 y completada true', () => {
    const plan = calcularPlanMetas([meta({ montoActual: 1_000_000 })], 1_000_000, 0, 0)
    expect(plan.distribucion[0]).toMatchObject({ aporte: 0, completada: true })
    expect(plan.restante).toBe(1_000_000)
  })

  it('sin disponible: aporte 0 y mesesRestantes null', () => {
    const plan = calcularPlanMetas([meta()], 0, 0, 0)
    expect(plan.distribucion[0]).toMatchObject({
      aporte: 0,
      mesesRestantes: null,
      completada: false,
    })
  })
})
