// Un solo toast visible a la vez; se cierra solo a los 2.500 ms. Uno nuevo reemplaza al actual.
import { create } from 'zustand'

export type TipoToast = 'normal' | 'alerta'

export interface Toast {
  id: number
  mensaje: string
  tipo: TipoToast
  accion?: AccionToast
}

// Enlace dentro del toast (p. ej. "Ver" → '/fijos').
export interface AccionToast {
  texto: string
  to: string
}

export interface EstadoToasts {
  actual: Toast | null
  mostrar(mensaje: string, tipo?: TipoToast, accion?: AccionToast): void
  cerrar(): void
}

export const DURACION_TOAST_MS = 2500
// Un toast con acción ("Ver") da más tiempo para tocarla.
export const DURACION_TOAST_ACCION_MS = 5000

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

export const useToasts = create<EstadoToasts>()((set) => ({
  actual: null,
  mostrar(mensaje, tipo = 'normal', accion) {
    cancelar()
    set({ actual: { id: siguienteId++, mensaje, tipo, ...(accion ? { accion } : {}) } })
    timer = programarTimer(
      () => {
        timer = null
        set({ actual: null })
      },
      accion ? DURACION_TOAST_ACCION_MS : DURACION_TOAST_MS,
    )
  },
  cerrar() {
    cancelar()
    set({ actual: null })
  },
}))
