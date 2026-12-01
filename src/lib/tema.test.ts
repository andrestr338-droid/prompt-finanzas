import { describe, expect, it } from 'vitest'
import { aplicarTema, temaEfectivo } from './tema'

function docFalso() {
  const meta = { content: '' }
  const doc = {
    documentElement: { dataset: {} as Record<string, string> },
    querySelector: () => meta,
  }
  return { doc: doc as unknown as Document, meta, dataset: doc.documentElement.dataset }
}

describe('temaEfectivo', () => {
  it('resuelve auto según la preferencia del sistema', () => {
    expect(temaEfectivo('auto', true)).toBe('claro')
    expect(temaEfectivo('auto', false)).toBe('oscuro')
  })
  it('respeta la elección explícita', () => {
    expect(temaEfectivo('claro', false)).toBe('claro')
    expect(temaEfectivo('oscuro', true)).toBe('oscuro')
  })
})

describe('aplicarTema', () => {
  it('claro: dataset y theme-color', () => {
    const { doc, meta, dataset } = docFalso()
    aplicarTema('claro', doc)
    expect(dataset.tema).toBe('claro')
    expect(meta.content).toBe('#FAFAFC')
  })
  it('oscuro: dataset y theme-color', () => {
    const { doc, meta, dataset } = docFalso()
    aplicarTema('oscuro', doc)
    expect(dataset.tema).toBe('oscuro')
    expect(meta.content).toBe('#0E0F13')
  })
})
