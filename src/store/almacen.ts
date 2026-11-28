// Store zustand del almacén v2: solo cableado. Las reglas viven en lib/acciones.ts.
import { create } from 'zustand'
import * as acc from '../lib/acciones'
import { ErrorAccion } from '../lib/acciones'
import { esCategoriaPresupuesto } from '../lib/categorias'
import { cruceUmbral, estadoPresupuesto, mensajeUmbral } from '../lib/presupuestos'
import { notificarPresupuesto } from '../lib/notificaciones'
import { gastadoPorCategoria } from '../lib/selectores'
import { almacenVacio } from '../lib/tipos'
import type { Almacen, Movimiento } from '../lib/tipos'
import {
  CLAVE_RESPALDO_IMPORT,
  borrarTodo as borrarTodoStorage,
  cargarInicial,
  crearPersistor,
  escribirSeguro,
  rehacerMigracion as rehacerMigracionStorage,
  tieneDatos,
} from './persistencia'
import type { OpcionesPersistor, Persistor, ResultadoCarga } from './persistencia'
import { useToasts } from './toasts'

export const MENSAJE_NO_GUARDADO = 'No se pudo guardar. Exporta un respaldo.'
export const MENSAJE_SIN_COPIA = 'No se pudo guardar la copia de seguridad. No se hizo nada.'
export const MENSAJE_SIN_RESPALDO = 'No se pudo guardar la copia de seguridad. No se importó nada.'

const CAMPOS_DATOS = [
  'version',
  'movimientos',
  'fijos',
  'deudas',
  'metas',
  'tarjetas',
  'presupuestos',
  'config',
] as const satisfies readonly (keyof Almacen)[]

// La acción pura sin su primer parámetro. Las que devuelven { almacen, movimiento }
// devuelven el Movimiento (o undefined si falló la validación).
type SinAlmacen<F> = F extends (a: Almacen, ...args: infer A) => infer R
  ? (...args: A) => R extends { movimiento: Movimiento } ? Movimiento | undefined : void
  : never

type NombreAccion =
  | 'agregarMovimiento'
  | 'editarMovimiento'
  | 'eliminarMovimiento'
  | 'agregarFijo'
  | 'editarFijo'
  | 'terminarFijo'
  | 'eliminarFijo'
  | 'tildarFijo'
  | 'destildarFijo'
  | 'sincronizarFijosConDeudas'
  | 'agregarDeuda'
  | 'editarDeuda'
  | 'corregirSaldoDeuda'
  | 'eliminarDeuda'
  | 'agregarMeta'
  | 'editarMeta'
  | 'aportarAMeta'
  | 'eliminarMeta'
  | 'agregarTarjeta'
  | 'editarTarjeta'
  | 'eliminarTarjeta'
  | 'pagarTarjeta'
  | 'fijarPresupuesto'
  | 'actualizarConfig'

export type AccionesAlmacen = {
  [K in Exclude<NombreAccion, 'corregirSaldoDeuda'>]: SinAlmacen<(typeof acc)[K]>
} & {
  // true si se aplicó; false si la acción falló (el toast ya avisó).
  corregirSaldoDeuda(...args: Parameters<SinAlmacen<typeof acc.corregirSaldoDeuda>>): boolean
}

export interface EstadoAlmacen extends Almacen, AccionesAlmacen {
  cargado: boolean
  origenCarga: ResultadoCarga['origen'] | null
  // Usado por importar: guarda el respaldo previo; si no puede, aborta y devuelve false.
  reemplazarAlmacen(a: Almacen): boolean
  rehacerMigracion(): boolean
  borrarTodo(): boolean
}

export function almacenActual(estado: Almacen): Almacen {
  return {
    version: estado.version,
    movimientos: estado.movimientos,
    fijos: estado.fijos,
    deudas: estado.deudas,
    metas: estado.metas,
    tarjetas: estado.tarjetas,
    presupuestos: estado.presupuestos,
    config: estado.config,
  }
}

// ---------- estado del módulo (storage, persistor, hook de umbral) ----------

let storageActual: Storage | null = null
let persistor: Persistor | null = null
let desuscribir: (() => void) | null = null
let onUmbral: ((mensaje: string) => void) | undefined

// iniciarAlmacen registra aquí notificarPresupuesto (lib/notificaciones).
export function registrarOnUmbral(fn: (mensaje: string) => void): void {
  onUmbral = fn
}

function exigirStorage(): Storage {
  if (storageActual === null) throw new Error('El almacén no se ha iniciado')
  return storageActual
}

// Ejecuta una acción pura; un ErrorAccion se muestra como toast de alerta y devuelve undefined.
function intentar<T>(fn: () => T): T | undefined {
  try {
    return fn()
  } catch (e) {
    if (e instanceof ErrorAccion) {
      useToasts.getState().mostrar(e.message, 'alerta')
      return undefined
    }
    throw e
  }
}

function avisarUmbral(antes: Almacen, despues: Almacen, m: Movimiento): void {
  const cat = m.categoria
  if (m.tipo !== 'gasto' || !esCategoriaPresupuesto(cat)) return
  const p = despues.presupuestos.find((x) => x.categoria === cat)
  if (!p) return
  const gastadoAntes = gastadoPorCategoria(antes.movimientos, m.mes)[cat]
  const gastadoDespues = gastadoPorCategoria(despues.movimientos, m.mes)[cat]
  if (cruceUmbral(gastadoAntes, gastadoDespues, p.montoMensual) === null) return
  const mensaje = mensajeUmbral(cat, estadoPresupuesto(p, gastadoDespues).pct, m.mes)
  useToasts.getState().mostrar(mensaje, 'alerta')
  onUmbral?.(mensaje)
}

export const useAlmacen = create<EstadoAlmacen>()((set, get) => {
  const actual = (): Almacen => almacenActual(get())

  function ejecutar<A extends unknown[]>(
    fn: (a: Almacen, ...args: A) => Almacen,
    args: A,
  ): boolean {
    const r = intentar(() => fn(actual(), ...args))
    if (!r) return false
    set(r)
    return true
  }

  function ejecutarConMov<A extends unknown[]>(
    fn: (a: Almacen, ...args: A) => { almacen: Almacen; movimiento: Movimiento },
    args: A,
  ): Movimiento | undefined {
    const r = intentar(() => fn(actual(), ...args))
    if (!r) return undefined
    set(r.almacen)
    return r.movimiento
  }

  return {
    ...almacenVacio(),
    cargado: false,
    origenCarga: null,

    agregarMovimiento: (datos, ctx) => {
      const antes = actual()
      const r = intentar(() => acc.agregarMovimiento(antes, datos, ctx))
      if (!r) return undefined
      set(r.almacen)
      avisarUmbral(antes, r.almacen, r.movimiento)
      return r.movimiento
    },
    editarMovimiento: (id, cambios) => {
      const antes = actual()
      const despues = intentar(() => acc.editarMovimiento(antes, id, cambios))
      if (!despues) return
      set(despues)
      const m = despues.movimientos.find((x) => x.id === id)
      if (m) avisarUmbral(antes, despues, m)
    },
    eliminarMovimiento: (...args) => ejecutar(acc.eliminarMovimiento, args),
    agregarFijo: (...args) => ejecutar(acc.agregarFijo, args),
    editarFijo: (...args) => ejecutar(acc.editarFijo, args),
    terminarFijo: (...args) => ejecutar(acc.terminarFijo, args),
    eliminarFijo: (...args) => ejecutar(acc.eliminarFijo, args),
    tildarFijo: (...args) => ejecutar(acc.tildarFijo, args),
    destildarFijo: (...args) => ejecutar(acc.destildarFijo, args),
    sincronizarFijosConDeudas: (...args) => ejecutar(acc.sincronizarFijosConDeudas, args),
    agregarDeuda: (...args) => ejecutar(acc.agregarDeuda, args),
    editarDeuda: (...args) => ejecutar(acc.editarDeuda, args),
    corregirSaldoDeuda: (...args) => ejecutar(acc.corregirSaldoDeuda, args),
    eliminarDeuda: (...args) => ejecutar(acc.eliminarDeuda, args),
    agregarMeta: (...args) => ejecutar(acc.agregarMeta, args),
    editarMeta: (...args) => ejecutar(acc.editarMeta, args),
    aportarAMeta: (...args) => ejecutarConMov(acc.aportarAMeta, args),
    eliminarMeta: (...args) => ejecutar(acc.eliminarMeta, args),
    agregarTarjeta: (...args) => ejecutar(acc.agregarTarjeta, args),
    editarTarjeta: (...args) => ejecutar(acc.editarTarjeta, args),
    eliminarTarjeta: (...args) => ejecutar(acc.eliminarTarjeta, args),
    pagarTarjeta: (...args) => ejecutarConMov(acc.pagarTarjeta, args),
    fijarPresupuesto: (...args) => ejecutar(acc.fijarPresupuesto, args),
    actualizarConfig: (...args) => ejecutar(acc.actualizarConfig, args),

    reemplazarAlmacen: (a) => {
      // Sin datos no hay nada que respaldar: no se pisa la copia de una importación anterior.
      const previo = actual()
      if (tieneDatos(previo) && !escribirSeguro(exigirStorage(), CLAVE_RESPALDO_IMPORT, previo)) {
        useToasts.getState().mostrar(MENSAJE_SIN_RESPALDO, 'alerta')
        return false
      }
      set(almacenActual(a))
      return true
    },
    rehacerMigracion: () => {
      const r = rehacerMigracionStorage(exigirStorage())
      if (r.copiaFallida) {
        useToasts.getState().mostrar(MENSAJE_SIN_COPIA, 'alerta')
        return false
      }
      set({ ...r.almacen, origenCarga: r.origen })
      return true
    },
    borrarTodo: () => {
      const vacio = borrarTodoStorage(exigirStorage())
      if (vacio === null) {
        useToasts.getState().mostrar(MENSAJE_SIN_COPIA, 'alerta')
        return false
      }
      set(vacio)
      return true
    },
  }
})

// Arranque: carga (v2 / migración / vacío), setea el estado y suscribe el persistor a los
// campos de datos. Se puede llamar varias veces (pruebas): destruye el persistor anterior.
export function iniciarAlmacen(
  storage: Storage = localStorage,
  ahora: Date = new Date(),
  opcionesPersistor: OpcionesPersistor = {},
): ResultadoCarga {
  desuscribir?.()
  persistor?.destruir()

  storageActual = storage
  registrarOnUmbral((mensaje) => void notificarPresupuesto(mensaje))
  const r = cargarInicial(storage, ahora)
  useAlmacen.setState({ ...r.almacen, cargado: true, origenCarga: r.origen })

  const p = crearPersistor(storage, {
    ...opcionesPersistor,
    alFallar: () => {
      opcionesPersistor.alFallar?.()
      useToasts.getState().mostrar(MENSAJE_NO_GUARDADO, 'alerta')
    },
  })
  persistor = p
  desuscribir = useAlmacen.subscribe((estado, previo) => {
    if (CAMPOS_DATOS.some((k) => estado[k] !== previo[k])) p.programar(almacenActual(estado))
  })
  return r
}
