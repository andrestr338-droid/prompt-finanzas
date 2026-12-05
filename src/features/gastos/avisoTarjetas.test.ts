import { describe, expect, it } from 'vitest'
import type { Tarjeta } from '../../lib/tipos'
import { avisoTarjetas } from './avisoTarjetas'

const t = (nombre: string) => ({ id: nombre, nombre }) satisfies Tarjeta

describe('avisoTarjetas', () => {
  it('con tarjetas sin pagar avisa en tono alerta y conserva el orden', () => {
    expect(avisoTarjetas([t('Visa'), t('Master')], [t('Visa'), t('Master')])).toEqual({
      texto: 'Sin pagar: Visa, Master',
      tono: 'alerta',
    })
  })
  it('sin deuda pero con compras: tarjetas pagadas', () => {
    expect(avisoTarjetas([], [t('Visa')])).toEqual({ texto: 'Tarjetas pagadas', tono: 'normal' })
  })
  it('sin compras: nada', () => {
    expect(avisoTarjetas([], [])).toBeNull()
  })
})
