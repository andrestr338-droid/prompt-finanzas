// Persistencia del almacén v2 en localStorage (spec §5.1). Sin React ni zustand.
// Las claves v1 (fc_*) nunca se escriben ni se borran desde aquí.
import { hayDatosV1, leerDatosV1, migrarDesdeV1 } from '../lib/migracion'
import { VERSION_ALMACEN, almacenVacio } from '../lib/tipos'
import type { Almacen } from '../lib/tipos'

export const CLAVE_V2 = 'fc_v2'
export const CLAVE_MIGRADO = 'fc_v1_migrado'
export const CLAVE_RESPALDO_IMPORT = 'fc_v2_respaldo_importacion'
// Copia del fc_v2 vigente justo antes de Borrar todo o Rehacer migración.
export const CLAVE_RESPALDO_BORRADO = 'fc_v2_respaldo_borrado'
// Copia del texto crudo de un fc_v2 ilegible (JSON inválido u otra versión), antes de reemplazarlo.
export const CLAVE_V2_CORRUPTO = 'fc_v2_corrupto'

export const AVISO_CORRUPTO =
  'El almacén guardado no se pudo leer; se guardó una copia en fc_v2_corrupto y se empieza vacío'

export type ResultadoCarga = {
  almacen: Almacen
  origen: 'v2' | 'migrado' | 'vacio'
  avisos: string[]
  // Solo rehacerMigracion: no se pudo guardar la copia previa y no se tocó nada.
  copiaFallida?: true
}

// Escritura segura de cualquier clave: false si lanza (QuotaExceeded en Safari privado).
export function escribirSeguro(storage: Storage, clave: string, a: Almacen): boolean {
  try {
    storage.setItem(clave, JSON.stringify(a))
    return true
  } catch {
    return false
  }
}

// Copia el texto crudo de fc_v2 (si existe) a CLAVE_RESPALDO_BORRADO. false si no se pudo copiar.
function respaldarV2(storage: Storage): boolean {
  try {
    const crudo = storage.getItem(CLAVE_V2)
    if (crudo !== null) storage.setItem(CLAVE_RESPALDO_BORRADO, crudo)
    return true
  } catch {
    return false
  }
}

export function guardar(storage: Storage, a: Almacen): boolean {
  return escribirSeguro(storage, CLAVE_V2, a)
}

type Lectura =
  { tipo: 'ausente' } | { tipo: 'corrupto'; crudo: string } | { tipo: 'ok'; almacen: Almacen }

function leerV2(storage: Storage): Lectura {
  const crudo = storage.getItem(CLAVE_V2)
  if (crudo === null) return { tipo: 'ausente' }
  let valor: unknown
  try {
    valor = JSON.parse(crudo)
  } catch {
    return { tipo: 'corrupto', crudo }
  }
  if (typeof valor !== 'object' || valor === null || Array.isArray(valor)) {
    return { tipo: 'corrupto', crudo }
  }
  // Futuras migraciones v2 → vN se aplicarían aquí según `version`; hoy solo existe la 2.
  if ((valor as { version?: unknown }).version !== VERSION_ALMACEN)
    return { tipo: 'corrupto', crudo }
  return { tipo: 'ok', almacen: valor as Almacen }
}

export function cargarInicial(storage: Storage, ahora: Date = new Date()): ResultadoCarga {
  const avisos: string[] = []
  const lectura = leerV2(storage)
  if (lectura.tipo === 'ok') return { almacen: lectura.almacen, origen: 'v2', avisos }
  if (lectura.tipo === 'corrupto') {
    // Antes de cualquier escritura: fc_v2 puede ser la única copia (p. ej. un almacén v3).
    try {
      storage.setItem(CLAVE_V2_CORRUPTO, lectura.crudo)
    } catch {
      // Sin espacio: se sigue igual; nunca se propaga.
    }
    avisos.push(AVISO_CORRUPTO)
  }

  const datosV1 = storage.getItem(CLAVE_MIGRADO) === null ? leerDatosV1(storage) : null
  if (datosV1 !== null && hayDatosV1(storage)) {
    const almacen = migrarDesdeV1(datosV1, ahora, avisos)
    guardar(storage, almacen)
    try {
      storage.setItem(CLAVE_MIGRADO, ahora.toISOString())
    } catch {
      // Sin espacio: en el próximo arranque fc_v2 ya existe o se vuelve a migrar (idempotente).
    }
    return { almacen, origen: 'migrado', avisos }
  }

  const almacen = almacenVacio()
  guardar(storage, almacen)
  return { almacen, origen: 'vacio', avisos }
}

// Sin claves v1 no hay nada que re-migrar: no se borra nada y se devuelve la carga actual.
export function rehacerMigracion(storage: Storage, ahora: Date = new Date()): ResultadoCarga {
  if (!hayDatosV1(storage)) return cargarInicial(storage, ahora)
  if (!respaldarV2(storage)) return { ...cargarInicial(storage, ahora), copiaFallida: true }
  storage.removeItem(CLAVE_V2)
  storage.removeItem(CLAVE_MIGRADO)
  return cargarInicial(storage, ahora)
}

// null: no se pudo guardar la copia previa y no se borró nada.
export function borrarTodo(storage: Storage): Almacen | null {
  if (!respaldarV2(storage)) return null
  const almacen = almacenVacio()
  guardar(storage, almacen)
  return almacen
}

// ---------- persistor con debounce ----------

type IdTemporizador = ReturnType<typeof globalThis.setTimeout>

export interface VentanaEventos {
  addEventListener(tipo: string, fn: () => void): void
  removeEventListener(tipo: string, fn: () => void): void
}

export interface OpcionesPersistor {
  debounceMs?: number
  ventana?: VentanaEventos | null
  setTimeout?: (fn: () => void, ms: number) => IdTemporizador
  clearTimeout?: (id: IdTemporizador) => void
  // Se llama cada vez que una escritura falla (incluidas las del temporizador y los eventos).
  alFallar?: () => void
}

export interface Persistor {
  programar(a: Almacen): void
  vaciar(): boolean
  destruir(): void
}

export function crearPersistor(storage: Storage, opciones: OpcionesPersistor = {}): Persistor {
  const {
    debounceMs = 150,
    ventana = typeof window === 'undefined' ? null : window,
    setTimeout: programarTimer = (fn, ms) => globalThis.setTimeout(fn, ms),
    clearTimeout: cancelarTimer = (id) => globalThis.clearTimeout(id),
    alFallar,
  } = opciones

  let pendiente: Almacen | null = null
  let timer: IdTemporizador | null = null

  function cancelar(): void {
    if (timer !== null) cancelarTimer(timer)
    timer = null
  }

  function vaciar(): boolean {
    cancelar()
    if (pendiente === null) return true
    const a = pendiente
    pendiente = null
    const ok = guardar(storage, a)
    if (!ok) alFallar?.()
    return ok
  }

  function alOcultar(): void {
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') vaciar()
  }

  function alSalir(): void {
    vaciar()
  }

  ventana?.addEventListener('pagehide', alSalir)
  ventana?.addEventListener('visibilitychange', alOcultar)

  return {
    programar(a) {
      pendiente = a
      cancelar()
      timer = programarTimer(() => {
        timer = null
        vaciar()
      }, debounceMs)
    },
    vaciar,
    destruir() {
      cancelar()
      ventana?.removeEventListener('pagehide', alSalir)
      ventana?.removeEventListener('visibilitychange', alOcultar)
    },
  }
}
