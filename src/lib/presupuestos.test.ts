import { describe, expect, it } from 'vitest'
import { cruceUmbral, estadoPresupuesto, mensajeUmbral } from './presupuestos'

describe('estadoPresupuesto', () => {
  it('calcula pct entero y alerta desde 80', () => {
    expect(estadoPresupuesto({ categoria: 'varios', montoMensual: 500000 }, 420000)).toEqual({
      pct: 84,
      alerta: true,
    })
    expect(estadoPresupuesto({ categoria: 'varios', montoMensual: 500000 }, 100000)).toEqual({
      pct: 20,
      alerta: false,
    })
  })
  it('pct 0 si el monto mensual es 0', () => {
    expect(estadoPresupuesto({ categoria: 'casa', montoMensual: 0 }, 5000)).toEqual({
      pct: 0,
      alerta: false,
    })
  })
})

describe('cruceUmbral', () => {
  it('cruza 80', () => expect(cruceUmbral(390000, 420000, 500000)).toBe(80))
  it('cruza 100', () => expect(cruceUmbral(490000, 510000, 500000)).toBe(100))
  it('cruza ambos y devuelve el mayor', () => expect(cruceUmbral(300000, 510000, 500000)).toBe(100))
  it('baja: null', () => expect(cruceUmbral(420000, 390000, 500000)).toBeNull())
  it('monto 0: null', () => expect(cruceUmbral(0, 10, 0)).toBeNull())
  it('no cruza: null', () => expect(cruceUmbral(100000, 200000, 500000)).toBeNull())
  it('ya estaba por encima: null', () => expect(cruceUmbral(420000, 450000, 500000)).toBeNull())
})

describe('mensajeUmbral', () => {
  it('arma el mensaje', () => {
    expect(mensajeUmbral('varios', 84, '2026-11')).toBe(
      'Varios: llevas el 84 % del presupuesto de noviembre',
    )
  })
})
