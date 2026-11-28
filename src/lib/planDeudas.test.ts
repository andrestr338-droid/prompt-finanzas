import { describe, expect, it } from 'vitest'
import { calcularPlanDeudas } from './planDeudas'
import type { DeudaConSaldo } from './planDeudas'

function deuda(p: Partial<DeudaConSaldo> = {}): DeudaConSaldo {
  return {
    id: 'd1',
    nombre: 'Deuda',
    tipo: 'bancario',
    saldoTotal: 1_000_000,
    saldoRegistrado: 1_000_000,
    saldoRegistradoEn: '2026-01-01T00:00:00.000Z',
    tasaInteres: 0,
    cuotaMensual: 100_000,
    cuotaManejo: 0,
    fechaInicio: '2026-01-01',
    notas: '',
    saldoActual: 1_000_000,
    ...p,
  }
}

describe('calcularPlanDeudas', () => {
  it('una deuda sin interés: 10 meses', () => {
    const plan = calcularPlanDeudas([deuda()], 'nieve')
    expect(plan.mesesTotal).toBe(10)
    expect(plan.orden).toHaveLength(1)
    expect(plan.orden[0]?.mesPago).toBe(10)
    expect(plan.totalInteresesPagados).toBe(0)
    expect(plan.timeline).toHaveLength(10)
  })

  it('nieve ordena por saldo ascendente, avalancha por tasa descendente', () => {
    const a = deuda({ id: 'a', saldoActual: 500_000, tasaInteres: 1 })
    const b = deuda({ id: 'b', saldoActual: 2_000_000, tasaInteres: 3 })
    const nieve = calcularPlanDeudas([b, a], 'nieve')
    expect(nieve.orden.map((d) => d.id)).toEqual(['a', 'b'])
    const avalancha = calcularPlanDeudas([a, b], 'avalancha')
    expect(avalancha.orden.map((d) => d.id)).toEqual(['b', 'a'])
  })

  it('extraMensual reduce los meses totales', () => {
    const sin = calcularPlanDeudas([deuda()], 'nieve')
    const con = calcularPlanDeudas([deuda()], 'nieve', 100_000)
    expect(con.mesesTotal).toBeLessThan(sin.mesesTotal)
    expect(con.mesesTotal).toBe(5)
  })

  it('sin deudas activas: orden vacío', () => {
    expect(calcularPlanDeudas([], 'nieve').orden).toEqual([])
    const plan = calcularPlanDeudas([deuda({ saldoActual: 0 })], 'avalancha')
    expect(plan.orden).toEqual([])
    expect(plan.mesesTotal).toBe(0)
    expect(plan.timeline).toEqual([])
  })

  it('la timeline identifica las deudas por id aunque el nombre se repita', () => {
    const a = deuda({ id: 'a', nombre: 'Tarjeta', saldoActual: 100_000 })
    const b = deuda({ id: 'b', nombre: 'Tarjeta', saldoActual: 300_000 })
    const plan = calcularPlanDeudas([a, b], 'nieve')
    expect(plan.timeline[0]?.deudas.map((d) => d.id)).toEqual(['a', 'b'])
    expect(plan.orden.find((d) => d.id === 'a')?.mesPago).toBe(1)
    expect(plan.orden.find((d) => d.id === 'b')?.mesPago).toBe(3)
  })

  it('con intereses que superan la cuota se detiene en 360 meses', () => {
    const plan = calcularPlanDeudas(
      [deuda({ saldoActual: 1_000_000, tasaInteres: 2, cuotaMensual: 10_000 })],
      'avalancha',
    )
    expect(plan.mesesTotal).toBe(360)
    expect(plan.totalInteresesPagados).toBeGreaterThan(0)
  })
})
