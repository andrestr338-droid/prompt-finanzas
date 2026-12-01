// Aviso de presupuesto flotante (spec v2.1 §5.6 AvisoFlotante): uno visible a la vez,
// se cierra solo a los 4.000 ms. Uno nuevo reemplaza al actual y reinicia el temporizador.
import { create } from 'zustand'
import type { Mes } from '../lib/fechas'

export interface Aviso {
  id: number
  titulo: string
  cuerpo: string
  categoriaId: string
  icono: string
  mes: Mes // mes del gasto que lo disparó: al tocarlo se abre Gastos de ese mes
}

export interface EstadoAvisos {
  actual: Aviso | null
  mostrar(aviso: Omit<Aviso, 'id'>): void
  cerrar(): void
}

export const DURACION_AVISO_MS = 4000

type IdTemporizador = ReturnType<typeof globalThis.setTimeout>
type ProgramarTimer = (fn: () => void, ms: number) => IdTemporizador
type CancelarTimer = (id: IdTemporizador) => void

let programarTimer: ProgramarTimer = (fn, ms) => globalThis.setTimeout(fn, ms)
let cancelarTimer: CancelarTimer = (id) => globalThis.clearTimeout(id)
let timer: IdTemporizador | null = null
let siguienteId = 1

// Para pruebas: inyecta otro temporizador.
export function configurarTemporizador(setTimeout: ProgramarTimer, clearTimeout: CancelarTimer) {
  programarTimer = setTimeout
  cancelarTimer = clearTimeout
}

function cancelar(): void {
  if (timer !== null) cancelarTimer(timer)
  timer = null
}

export const useAvisos = create<EstadoAvisos>()((set) => ({
  actual: null,
  mostrar(aviso) {
    cancelar()
    set({ actual: { ...aviso, id: siguienteId++ } })
    timer = programarTimer(() => {
      timer = null
      set({ actual: null })
    }, DURACION_AVISO_MS)
  },
  cerrar() {
    cancelar()
    set({ actual: null })
  },
}))
