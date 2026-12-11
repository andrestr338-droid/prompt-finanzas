// Persistencia del almacén v5 (clave fc_v2) en localStorage (spec v2.3 §5). Sin React ni zustand.
// Las claves v1 (fc_*) nunca se escriben ni se borran desde aquí.
import {
  esAlmacenV2,
  esAlmacenArchivoV5,
  esAlmacenV3,
  esAlmacenV4,
  hayDatosV1,
  leerDatosV1,
  migrarCompleto,
  migrarV2aV3,
  migrarV3aV4,
  migrarV4aV5,
} from '../lib/migracion'
import { almacenVacio, archivoDesdeVista, vistaDesdeArchivo } from '../lib/tipos'
import type { Almacen, AlmacenArchivo, DatosLista } from '../lib/tipos'

export const CLAVE_V2 = 'fc_v2'
export const CLAVE_MIGRADO = 'fc_v1_migrado'
export const CLAVE_RESPALDO_IMPORT = 'fc_v2_respaldo_importacion'
// Copia del fc_v2 vigente justo antes de Borrar todo o Rehacer migración.
export const CLAVE_RESPALDO_BORRADO = 'fc_v2_respaldo_borrado'
// Copia del texto crudo de un fc_v2 ilegible (JSON inválido u otra versión), antes de reemplazarlo.
export const CLAVE_V2_CORRUPTO = 'fc_v2_corrupto'
// Copia íntegra de un fc_v2 en versión 2 antes de migrarlo (nunca se sobreescribe).
export const CLAVE_RESPALDO_V3 = 'fc_v2_respaldo_v3'
// Copia íntegra de un fc_v2 en versión 3 antes de migrarlo a v4 (nunca se sobreescribe).
export const CLAVE_RESPALDO_V4 = 'fc_v2_respaldo_v4'
// Copia íntegra de un fc_v2 en versión 2, 3 o 4 antes de migrarlo a v5 (nunca se sobreescribe).
export const CLAVE_RESPALDO_V5 = 'fc_v2_respaldo_v5'

export const AVISO_CORRUPTO =
  'El almacén guardado no se pudo leer; se guardó una copia en fc_v2_corrupto y se empieza vacío'
export const AVISO_CORRUPTO_SIN_COPIA =
  'El almacén guardado no se pudo leer ni copiar; no se escribió nada. Exporta un respaldo.'
export const MENSAJE_SIN_COPIA_MIGRACION =
  'No se pudo guardar la copia de seguridad. Exporta un respaldo.'
export const AVISO_MIGRACION_SIN_GUARDAR =
  'No se pudo guardar la migración; se volverá a intentar al abrir la app'

export type ResultadoCarga = {
  almacen: Almacen // la lista activa (vista)
  otras: Record<string, DatosLista> // datos de las listas NO activas
  origen: 'v2' | 'migrado' | 'vacio'
  avisos: string[]
  // Solo rehacerMigracion: no se pudo guardar la copia previa y no se tocó nada.
  copiaFallida?: true
}

// Escritura segura de cualquier clave: false si lanza (QuotaExceeded en Safari privado).
export function escribirSeguro(
  storage: Storage,
  clave: string,
  a: Almacen | AlmacenArchivo,
  otras: Record<string, DatosLista> = {},
): boolean {
  try {
    const archivo = 'datos' in a ? a : archivoDesdeVista(a, otras)
    storage.setItem(clave, JSON.stringify(archivo))
    return true
  } catch {
    return false
  }
}

const COLECCIONES = [
  'movimientos',
  'fijos',
  'deudas',
  'metas',
  'tarjetas',
  'categorias',
] as const satisfies readonly (keyof DatosLista)[]

// Categoría que se aparta de las iniciales: con presupuesto o creada por el usuario.
function categoriaPropia(c: unknown): boolean {
  if (typeof c !== 'object' || c === null) return false
  const { id, presupuesto, sistema } = c as {
    id?: unknown
    presupuesto?: unknown
    sistema?: unknown
  }
  return (presupuesto !== null && presupuesto !== undefined) || (sistema == null && id !== 'casa')
}

// true si el almacén tiene al menos un registro en alguna colección o categorías propias. Una
// copia de un almacén vacío no protege nada y pisaría la copia anterior (p. ej. dos "Borrar
// todo" seguidos).
export function tieneDatos(a: Partial<Record<(typeof COLECCIONES)[number], unknown>>): boolean {
  return COLECCIONES.some((k) => {
    const v = a[k]
    if (!Array.isArray(v)) return false
    return k === 'categorias' ? v.some(categoriaPropia) : v.length > 0
  })
}

// Un fc_v2 ilegible cuenta como "con datos": no se sabe qué contiene.
function crudoTieneDatos(crudo: string): boolean {
  try {
    const v: unknown = JSON.parse(crudo)
    if (typeof v !== 'object' || v === null || Array.isArray(v)) return true
    // v5: los datos viven en datos[listaId]; versiones anteriores: en la raíz.
    const datos = (v as { datos?: unknown }).datos
    if (typeof datos === 'object' && datos !== null && !Array.isArray(datos)) {
      return (Object.values(datos) as unknown[]).some((d) =>
        typeof d === 'object' && d !== null ? tieneDatos(d) : true,
      )
    }
    return tieneDatos(v)
  } catch {
    return true
  }
}

// Copia el texto crudo de fc_v2 a CLAVE_RESPALDO_BORRADO si tiene datos (si está vacío o no
// existe no se copia y se sigue). false solo si se intentó copiar y falló.
function respaldarV2(storage: Storage): boolean {
  try {
    const crudo = storage.getItem(CLAVE_V2)
    if (crudo !== null && crudoTieneDatos(crudo)) storage.setItem(CLAVE_RESPALDO_BORRADO, crudo)
    return true
  } catch {
    return false
  }
}

export function guardar(storage: Storage, a: Almacen, otras: Record<string, DatosLista>): boolean {
  return escribirSeguro(storage, CLAVE_V2, a, otras)
}

// Archivo → vista de la lista activa + datos de las demás.
function separar(archivo: AlmacenArchivo): { almacen: Almacen; otras: Record<string, DatosLista> } {
  const otras = { ...archivo.datos }
  delete otras[archivo.listaActiva]
  return { almacen: vistaDesdeArchivo(archivo), otras }
}

type Lectura =
  | { tipo: 'ausente' }
  | { tipo: 'corrupto'; crudo: string }
  | { tipo: 'ok'; almacen: Almacen; otras: Record<string, DatosLista> }

// Copia el crudo a la clave de respaldo si no hay una (nunca la pisa). false si no se pudo.
function copiarSiFalta(storage: Storage, clave: string, crudo: string): boolean {
  try {
    if (storage.getItem(clave) === null) storage.setItem(clave, crudo)
    return true
  } catch {
    return false
  }
}

// Un fc_v2 en versión 2, 3 o 4 se copia a su clave de respaldo (si no hay copia) y a
// fc_v2_respaldo_v5, se migra a v5 y se reescribe de inmediato; si algo no se puede escribir,
// sigue el v5 en memoria con un aviso. Un v5 inválido es corrupto.
function leerV2(storage: Storage, avisos: string[], ahora: Date): Lectura {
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
  let migrado: AlmacenArchivo | null = null
  let escrito = true
  if (esAlmacenV2(valor)) {
    escrito = copiarSiFalta(storage, CLAVE_RESPALDO_V3, crudo)
    migrado = migrarV4aV5(migrarV3aV4(migrarV2aV3(valor, avisos), ahora), ahora)
  } else if (esAlmacenV3(valor)) {
    escrito = copiarSiFalta(storage, CLAVE_RESPALDO_V4, crudo)
    migrado = migrarV4aV5(migrarV3aV4(valor, ahora), ahora)
  } else if (esAlmacenV4(valor)) {
    migrado = migrarV4aV5(valor, ahora)
  }
  if (migrado !== null) {
    if (!copiarSiFalta(storage, CLAVE_RESPALDO_V5, crudo)) escrito = false
    if (!escribirSeguro(storage, CLAVE_V2, migrado)) escrito = false
    if (!escrito) avisos.push(MENSAJE_SIN_COPIA_MIGRACION)
    return { tipo: 'ok', ...separar(migrado) }
  }
  if (!esAlmacenArchivoV5(valor)) return { tipo: 'corrupto', crudo }
  return { tipo: 'ok', ...separar(valor) }
}

export function cargarInicial(storage: Storage, ahora: Date = new Date()): ResultadoCarga {
  const avisos: string[] = []
  const lectura = leerV2(storage, avisos, ahora)
  if (lectura.tipo === 'ok') {
    return { almacen: lectura.almacen, otras: lectura.otras, origen: 'v2', avisos }
  }
  // Si fc_v2 es ilegible y no se pudo copiar, fc_v2 sigue siendo la única copia: en este
  // arranque no se escribe nada (ni fc_v2 ni fc_v1_migrado). El persistor escribirá en el
  // próximo cambio y avisará si falla.
  let soloMemoria = false
  if (lectura.tipo === 'corrupto') {
    // Antes de cualquier escritura: fc_v2 puede ser la única copia (p. ej. un almacén v3).
    try {
      storage.setItem(CLAVE_V2_CORRUPTO, lectura.crudo)
      avisos.push(AVISO_CORRUPTO)
    } catch {
      soloMemoria = true
      avisos.push(AVISO_CORRUPTO_SIN_COPIA)
    }
  }

  const datosV1 = storage.getItem(CLAVE_MIGRADO) === null ? leerDatosV1(storage) : null
  if (datosV1 !== null && hayDatosV1(storage)) {
    const almacen = vistaDesdeArchivo(migrarV4aV5(migrarCompleto(datosV1, ahora, avisos), ahora))
    const otras: Record<string, DatosLista> = {}
    if (soloMemoria) return { almacen, otras, origen: 'migrado', avisos }
    // Sin fc_v2 guardado no se marca la migración: en el próximo arranque se vuelve a migrar.
    if (!guardar(storage, almacen, otras)) {
      avisos.push(AVISO_MIGRACION_SIN_GUARDAR)
      return { almacen, otras, origen: 'migrado', avisos }
    }
    try {
      storage.setItem(CLAVE_MIGRADO, ahora.toISOString())
    } catch {
      // Sin espacio: en el próximo arranque fc_v2 ya existe (se lee y no se re-migra).
    }
    return { almacen, otras, origen: 'migrado', avisos }
  }

  const almacen = almacenVacio(ahora)
  if (!soloMemoria) guardar(storage, almacen, {})
  return { almacen, otras: {}, origen: 'vacio', avisos }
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
export function borrarTodo(storage: Storage, ahora: Date = new Date()): Almacen | null {
  if (!respaldarV2(storage)) return null
  const almacen = almacenVacio(ahora)
  guardar(storage, almacen, {})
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
  programar(a: Almacen, otras: Record<string, DatosLista>): void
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

  let pendiente: { a: Almacen; otras: Record<string, DatosLista> } | null = null
  let timer: IdTemporizador | null = null

  function cancelar(): void {
    if (timer !== null) cancelarTimer(timer)
    timer = null
  }

  function vaciar(): boolean {
    cancelar()
    if (pendiente === null) return true
    const { a, otras } = pendiente
    pendiente = null
    const ok = guardar(storage, a, otras)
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
    programar(a, otras) {
      pendiente = { a, otras }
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
