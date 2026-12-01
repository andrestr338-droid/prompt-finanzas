import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DURACION_AVISO_MS, configurarTemporizador, useAvisos } from './avisos'

const comida = { titulo: 'Comida al 80 %', cuerpo: 'Llevas algo', categoriaId: 'comida', icono: 'utensils', mes: '2026-11' }
const casa = { titulo: 'Casa al 100 %', cuerpo: 'Llevas más', categoriaId: 'casa', icono: 'home', mes: '2026-11' }

beforeEach(() => {
  vi.useFakeTimers()
  configurarTemporizador(
    (fn, ms) => globalThis.setTimeout(fn, ms),
    (id) => globalThis.clearTimeout(id),
  )
  useAvisos.getState().cerrar()
})
afterEach(() => {
  vi.useRealTimers()
})

describe('useAvisos', () => {
  it('dura 4.000 ms', () => {
    expect(DURACION_AVISO_MS).toBe(4000)
  })

  it('mostrar pone el aviso con id y se cierra solo a los 4.000 ms', () => {
    useAvisos.getState().mostrar(comida)
    expect(useAvisos.getState().actual).toMatchObject(comida)
    expect(typeof useAvisos.getState().actual?.id).toBe('number')
    vi.advanceTimersByTime(3999)
    expect(useAvisos.getState().actual).not.toBeNull()
    vi.advanceTimersByTime(1)
    expect(useAvisos.getState().actual).toBeNull()
  })

  it('uno nuevo reemplaza al actual (id distinto) y reinicia el temporizador', () => {
    useAvisos.getState().mostrar(comida)
    const id1 = useAvisos.getState().actual?.id
    vi.advanceTimersByTime(3000)
    useAvisos.getState().mostrar(casa)
    expect(useAvisos.getState().actual).toMatchObject(casa)
    expect(useAvisos.getState().actual?.id).not.toBe(id1)
    vi.advanceTimersByTime(3000)
    expect(useAvisos.getState().actual?.titulo).toBe('Casa al 100 %')
    vi.advanceTimersByTime(1000)
    expect(useAvisos.getState().actual).toBeNull()
  })

  it('cerrar lo quita y cancela el temporizador', () => {
    useAvisos.getState().mostrar(comida)
    useAvisos.getState().cerrar()
    expect(useAvisos.getState().actual).toBeNull()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('usa el temporizador inyectado', () => {
    const programados: { fn: () => void; ms: number }[] = []
    const cancelar = vi.fn()
    configurarTemporizador(
      (fn, ms) => {
        programados.push({ fn, ms })
        return programados.length
      },
      cancelar,
    )
    useAvisos.getState().mostrar(comida)
    expect(programados.map((p) => p.ms)).toEqual([4000])
    useAvisos.getState().mostrar(casa)
    expect(cancelar).toHaveBeenCalledTimes(1)
    programados[1]?.fn()
    expect(useAvisos.getState().actual).toBeNull()
  })
})
