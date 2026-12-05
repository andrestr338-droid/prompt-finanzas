// Store zustand del almacén v3: solo cableado. Las reglas viven en lib/acciones.ts.
import { create } from 'zustand'
import * as acc from '../lib/acciones'
import { ErrorAccion } from '../lib/acciones'
import {
  CATEGORIA_VARIOS,
  categoriaPorId,
  categoriasElegibles,
  categoriasIniciales,
  normalizarAvisos,
} from '../lib/categorias'
import type { DatosCategoria } from '../lib/categorias'
import { mesActual } from '../lib/fechas'
import type { Mes } from '../lib/fechas'
import { mensajeAviso, podarAvisosDisparados, porcentajesCruzados } from '../lib/presupuestos'
import { notificarPresupuesto } from '../lib/notificaciones'
import { gastadoPorCategoria } from '../lib/selectores'
import { almacenVacio } from '../lib/tipos'
import type { Almacen, Categoria, Movimiento, PorcentajeAviso } from '../lib/tipos'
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
import { useAvisos } from './avisos'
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
  'categorias',
  'avisosDisparados',
  'pagosTarjeta',
  'corteTarjeta',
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
  | 'deshacerPagoTarjeta'
  | 'actualizarConfig'

export interface OpcionesAviso {
  tag: string
  silent: boolean
}

export type AccionesAlmacen = {
  [K in Exclude<NombreAccion, 'corregirSaldoDeuda'>]: SinAlmacen<(typeof acc)[K]>
} & {
  // true si se aplicó; false si la acción falló (el toast ya avisó).
  // Mes nuevo → { movimiento: null, pago }; mes antiguo → { movimiento, pago: null }. undefined si falló.
  pagarTarjeta(tarjetaId: string, mes: Mes, ctx?: acc.Ctx): acc.ResultadoPagoTarjeta | undefined
  corregirSaldoDeuda(...args: Parameters<SinAlmacen<typeof acc.corregirSaldoDeuda>>): boolean
  agregarCategoria(datos: DatosCategoria): boolean
  editarCategoria(id: string, datos: DatosCategoria): boolean
  // Cuántos movimientos y fijos pasaron a Varios; undefined si falló (el toast ya avisó).
  eliminarCategoria(id: string): { movimientos: number; fijos: number } | undefined
  contarUsoCategoria(id: string): { movimientos: number; fijos: number }
  reordenarCategorias(ids: string[]): boolean
  fijarAvisosPorDefecto(avisos: PorcentajeAviso[]): boolean
  // "Probar un aviso" (Ajustes): mismo camino que un aviso real, sin marcar avisosDisparados.
  probarAviso(): void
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
    categorias: estado.categorias,
    avisosDisparados: estado.avisosDisparados,
    pagosTarjeta: estado.pagosTarjeta,
    corteTarjeta: estado.corteTarjeta,
    config: estado.config,
  }
}

// ---------- estado del módulo (storage, persistor, hook de avisos) ----------

let storageActual: Storage | null = null
let persistor: Persistor | null = null
let desuscribir: (() => void) | null = null
let onAviso: ((titulo: string, cuerpo: string, opciones: OpcionesAviso) => void) | undefined

// iniciarAlmacen registra aquí notificarPresupuesto (lib/notificaciones).
export function registrarOnAviso(
  fn: (titulo: string, cuerpo: string, opciones: OpcionesAviso) => void,
): void {
  onAviso = fn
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

// Aviso flotante siempre; notificación del sistema solo con el interruptor encendido
// (notificarPresupuesto vuelve a revisarlo y decide por el permiso).
function dispararAviso(
  cat: Categoria,
  p: PorcentajeAviso,
  gastado: number,
  mes: Mes,
  config: Almacen['config'],
): void {
  const { titulo, cuerpo } = mensajeAviso(cat, p, gastado, mes)
  useAvisos.getState().mostrar({ titulo, cuerpo, categoriaId: cat.id, icono: cat.icono, mes })
  if (!config.notificacionesPresupuesto) return
  onAviso?.(titulo, cuerpo, {
    tag: `presupuesto-${cat.id}-${mes}-${p}`,
    silent: !config.sonidoAvisos,
  })
}

// Tras una acción que añade o sube un gasto: porcentajes cruzados de esa categoría y mes.
// Marca todos (y poda los meses viejos); muestra solo el mayor.
function evaluarAvisos(antes: Almacen, despues: Almacen, mes: Mes, categoriaId: string | null): void {
  if (categoriaId === null) return
  const cat = categoriaPorId(despues.categorias, categoriaId)
  if (!cat || cat.presupuesto === null || cat.presupuesto <= 0) return
  const gastadoAntes =
    gastadoPorCategoria(antes.movimientos, mes, despues.categorias)[categoriaId] ?? 0
  const gastadoDespues =
    gastadoPorCategoria(despues.movimientos, mes, despues.categorias)[categoriaId] ?? 0
  const ya = despues.avisosDisparados[mes]?.[categoriaId] ?? []
  const cruzados = porcentajesCruzados(
    gastadoAntes,
    gastadoDespues,
    cat.presupuesto,
    cat.avisos,
    ya,
  )
  if (cruzados.length === 0) return
  const nuevo = podarAvisosDisparados(
    {
      ...despues.avisosDisparados,
      [mes]: {
        ...(despues.avisosDisparados[mes] ?? {}),
        [categoriaId]: normalizarAvisos([...ya, ...cruzados]),
      },
    },
    mesActual(),
  )
  useAlmacen.setState({ avisosDisparados: nuevo })
  const p = cruzados.reduce((max, x) => (x > max ? x : max))
  dispararAviso(cat, p, gastadoDespues, mes, despues.config)
}

// Solo los gastos avisan; se evalúa la categoría y el mes del movimiento (el de destino al editar).
function evaluarMovimiento(antes: Almacen, despues: Almacen, m: Movimiento | undefined): void {
  if (m !== undefined && m.tipo === 'gasto') evaluarAvisos(antes, despues, m.mes, m.categoriaId)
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
      evaluarMovimiento(antes, r.almacen, r.movimiento)
      return r.movimiento
    },
    editarMovimiento: (id, cambios) => {
      const antes = actual()
      const despues = intentar(() => acc.editarMovimiento(antes, id, cambios))
      if (!despues) return
      set(despues)
      evaluarMovimiento(antes, despues, despues.movimientos.find((x) => x.id === id))
    },
    eliminarMovimiento: (...args) => ejecutar(acc.eliminarMovimiento, args),
    agregarFijo: (...args) => ejecutar(acc.agregarFijo, args),
    editarFijo: (...args) => ejecutar(acc.editarFijo, args),
    terminarFijo: (...args) => ejecutar(acc.terminarFijo, args),
    eliminarFijo: (...args) => ejecutar(acc.eliminarFijo, args),
    tildarFijo: (id, mes, ctx) => {
      const antes = actual()
      const despues = intentar(() => acc.tildarFijo(antes, id, mes, ctx))
      if (!despues) return
      set(despues)
      // El movimiento creado es el único de ese fijo en ese mes.
      const creado = despues.movimientos.find((m) => m.fijoId === id && m.mes === mes)
      evaluarMovimiento(antes, despues, creado)
    },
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
    pagarTarjeta: (tarjetaId, mes, ctx) => {
      const antes = actual()
      const r = intentar(() => acc.pagarTarjeta(antes, tarjetaId, mes, ctx))
      if (!r) return undefined
      set(r.almacen)
      // Ni la marca (mes nuevo) ni el pago antiguo cuentan en presupuestos: no mueven tarros ni disparan avisos.
      return r
    },
    deshacerPagoTarjeta: (...args) => ejecutar(acc.deshacerPagoTarjeta, args),
    actualizarConfig: (...args) => ejecutar(acc.actualizarConfig, args),

    agregarCategoria: (...args) => ejecutar(acc.agregarCategoria, args),
    editarCategoria: (...args) => ejecutar(acc.editarCategoria, args),
    eliminarCategoria: (id) => {
      const r = intentar(() => acc.eliminarCategoria(actual(), id))
      if (!r) return undefined
      set(r.almacen)
      return r.movidos
    },
    contarUsoCategoria: (id) => acc.contarUsoCategoria(actual(), id),
    reordenarCategorias: (...args) => ejecutar(acc.reordenarCategorias, args),
    fijarAvisosPorDefecto: (...args) => ejecutar(acc.fijarAvisosPorDefecto, args),
    probarAviso: () => {
      const a = actual()
      const mes = mesActual()
      const real = categoriasElegibles(a.categorias).find(
        (c) => c.presupuesto !== null && c.presupuesto > 0,
      )
      if (real) {
        dispararAviso(real, 80, Math.round((real.presupuesto ?? 0) * 0.8), mes, a.config)
        return
      }
      const varios =
        categoriaPorId(a.categorias, CATEGORIA_VARIOS) ??
        categoriasIniciales().find((c) => c.id === CATEGORIA_VARIOS)
      if (!varios) return
      dispararAviso({ ...varios, presupuesto: 700000 }, 80, 560000, mes, a.config)
    },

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

// Arranque: carga (v3 / migración / vacío), setea el estado y suscribe el persistor a los
// campos de datos. Se puede llamar varias veces (pruebas): destruye el persistor anterior.
export function iniciarAlmacen(
  storage: Storage = localStorage,
  ahora: Date = new Date(),
  opcionesPersistor: OpcionesPersistor = {},
): ResultadoCarga {
  desuscribir?.()
  persistor?.destruir()

  storageActual = storage
  registrarOnAviso((titulo, cuerpo, opciones) => {
    void notificarPresupuesto(titulo, cuerpo, opciones)
  })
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
