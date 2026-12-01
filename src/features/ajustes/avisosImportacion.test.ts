import { describe, expect, it } from 'vitest'
import { textoAvisosImportacion } from './avisosImportacion'

describe('textoAvisosImportacion', () => {
  it('sin avisos no hay texto', () => {
    expect(textoAvisosImportacion([])).toBeNull()
    expect(textoAvisosImportacion(['  '])).toBeNull()
  })
  it('une los avisos con un punto medio', () => {
    expect(
      textoAvisosImportacion([
        '3 movimientos sin categoría pasaron a Varios',
        '1 fijo sin categoría pasó a Varios',
      ]),
    ).toBe('3 movimientos sin categoría pasaron a Varios · 1 fijo sin categoría pasó a Varios')
  })
})
