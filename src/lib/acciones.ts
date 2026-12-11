// Acciones puras sobre el almacén (spec §5.3). Toda escritura de datos pasa por aquí:
// (a, ...) => Almacen nuevo, sin mutar la entrada, síncrono y sin I/O.
// Entrada inválida → ErrorAccion con un mensaje en español para mostrar al usuario.
import {
  CATEGORIA_AHORRO,
  CATEGORIA_DEUDA,
  CATEGORIA_VARIOS,
  categoriaPorId,
  normalizarAvisos,
  validarCategoria,
} from './categorias'
import type { DatosCategoria } from './categorias'
import { esMontoValido } from './dinero'
import { compararMes, esFechaValida, esMesValido, hoy, mesActual, mesDe, nombreMes } from './fechas'
import type { Fecha, Mes } from './fechas'
import { esItemTarjeta, esMesAntiguo, fijoAplicaEn, pagoDe } from './selectores'
import type {
  Almacen,
  Categoria,
  Config,
  Deuda,
  Fijo,
  Meta,
  Movimiento,
  Pago,
  PagoTarjeta,
  PorcentajeAviso,
  TipoDeuda,
} from './tipos'

export class ErrorAccion extends Error {
  constructor(mensaje: string) {
    super(mensaje)
    this.name = 'ErrorAccion'
  }
}

export interface Ctx {
  ahora: Date
  nuevoId: () => string
}

export function ctxPorDefecto(): Ctx {
  return { ahora: new Date(), nuevoId: () => crypto.randomUUID() }
}

export type DatosMovimiento = Pick<
  Movimiento,
  | 'tipo'
  | 'monto'
  | 'categoriaId'
  | 'descripcion'
  | 'fecha'
  | 'mes'
  | 'metodoPago'
  | 'tarjetaId'
  | 'tipoIngreso'
  | 'fuente'
>

const CAMPOS_MOVIMIENTO = [
  'tipo',
  'monto',
  'categoriaId',
  'descripcion',
  'fecha',
  'mes',
  'metodoPago',
  'tarjetaId',
  'tipoIngreso',
  'fuente',
] as const satisfies readonly (keyof DatosMovimiento)[]

// Un item de tarjeta ya pagado (o un pago de tarjeta) no puede cambiar esto.
const CAMPOS_BLOQUEADOS_TARJETA = ['monto', 'mes', 'tarjetaId', 'metodoPago'] as const

const TIPOS_DEUDA: readonly TipoDeuda[] = [
  'tarjeta',
  'bancario',
  'personal',
  'hipotecario',
  'vehiculo',
  'otro',
]
const FRECUENCIAS: readonly Meta['frecuenciaAhorro'][] = ['mensual', 'quincenal', 'semanal']

// ---------- utilidades internas ----------

function falla(mensaje: string): never {
  throw new ErrorAccion(mensaje)
}

function buscar<T extends { id: string }>(lista: T[], id: string, mensaje: string): T {
  return lista.find((x) => x.id === id) ?? falla(mensaje)
}

function reemplazar<T extends { id: string }>(lista: T[], id: string, fn: (x: T) => T): T[] {
  return lista.map((x) => (x.id === id ? fn(x) : x))
}

// Copia solo las claves permitidas cuyo valor no es undefined.
function tomar<T extends object, K extends keyof T>(obj: T, claves: readonly K[]): Partial<T> {
  const r: Partial<T> = {}
  for (const k of claves) if (obj[k] !== undefined) r[k] = obj[k]
  return r
}

const esEnteroNoNegativo = (n: unknown): n is number =>
  typeof n === 'number' && Number.isInteger(n) && n >= 0

function exigirTexto(s: unknown, mensaje: string): string {
  if (typeof s !== 'string' || s.trim() === '') falla(mensaje)
  return s.trim()
}

function exigirMes(mes: unknown): Mes {
  if (typeof mes !== 'string' || !esMesValido(mes)) falla('El mes no es válido')
  return mes
}

function exigirFecha(fecha: unknown): Fecha {
  if (typeof fecha !== 'string' || !esFechaValida(fecha)) falla('La fecha no es válida')
  return fecha
}

function exigirMonto(monto: unknown): number {
  if (!esMontoValido(monto)) falla('El monto debe ser un número entero mayor que 0')
  return monto
}

// Un gasto o un fijo debe apuntar a una categoría que exista en el almacén.
function exigirCategoria(a: Almacen, id: unknown): string {
  if (typeof id !== 'string' || categoriaPorId(a.categorias, id) === undefined) {
    falla('Elige una categoría válida')
  }
  return id
}

// ---------- movimientos ----------

function movimientoNuevo(
  ctx: Ctx,
  datos: DatosMovimiento,
  extra: Partial<Movimiento> = {},
): Movimiento {
  return {
    id: ctx.nuevoId(),
    ...(tomar(datos, CAMPOS_MOVIMIENTO) as DatosMovimiento),
    pagadoCon: null,
    liquidaTarjeta: null,
    abonoCapital: null,
    fijoId: null,
    deudaId: null,
    metaId: null,
    creadoEn: ctx.ahora.toISOString(),
    ...extra,
  }
}

// Valida y normaliza un movimiento completo. `revisarTarjeta`: exigir que tarjetaId exista
// (al crear, o al editar metodoPago/tarjetaId; un item cuya tarjeta se borró sigue editable).
function normalizarMovimiento(a: Almacen, m: Movimiento, revisarTarjeta: boolean): Movimiento {
  if (m.tipo !== 'gasto' && m.tipo !== 'ingreso') falla('El tipo de movimiento no es válido')
  exigirMonto(m.monto)
  exigirFecha(m.fecha)
  exigirMes(m.mes)
  if (typeof m.descripcion !== 'string') falla('La descripción no es válida')
  if (m.tipo === 'ingreso') {
    if (m.tipoIngreso !== null && m.tipoIngreso !== 'fijo' && m.tipoIngreso !== 'variable') {
      falla('El tipo de ingreso no es válido')
    }
    return { ...m, categoriaId: null, metodoPago: 'efectivo', tarjetaId: null, pagadoCon: null }
  }
  exigirCategoria(a, m.categoriaId)
  const g = { ...m, tipoIngreso: null, fuente: null }
  if (m.metodoPago === 'tc') {
    if (revisarTarjeta && !a.tarjetas.some((t) => t.id === m.tarjetaId)) {
      falla('Elige una tarjeta registrada')
    }
    return g
  }
  if (m.metodoPago !== 'efectivo') falla('El método de pago no es válido')
  // En efectivo, tarjetaId solo tiene sentido en un pago de tarjeta (la tarjeta pagada).
  return { ...g, tarjetaId: m.liquidaTarjeta === null ? null : m.tarjetaId, pagadoCon: null }
}

export function agregarMovimiento(
  a: Almacen,
  datos: DatosMovimiento,
  ctx: Ctx = ctxPorDefecto(),
): { almacen: Almacen; movimiento: Movimiento } {
  const movimiento = normalizarMovimiento(a, movimientoNuevo(ctx, datos), true)
  return { almacen: { ...a, movimientos: [...a.movimientos, movimiento] }, movimiento }
}

export function editarMovimiento(
  a: Almacen,
  id: string,
  cambios: Partial<DatosMovimiento>,
): Almacen {
  const actual = buscar(a.movimientos, id, 'No se encontró el movimiento')
  const c = tomar(cambios, CAMPOS_MOVIMIENTO)
  const cambia = (k: keyof DatosMovimiento): boolean => k in c && c[k] !== actual[k]
  if (cambia('tipo')) falla('No se puede cambiar el tipo de un movimiento')
  if (esItemTarjeta(actual) && actual.pagadoCon !== null) {
    if (CAMPOS_BLOQUEADOS_TARJETA.some(cambia)) falla('Ya está incluido en un pago de tarjeta')
  }
  if (actual.liquidaTarjeta !== null && CAMPOS_BLOQUEADOS_TARJETA.some(cambia)) {
    falla('Es un pago de tarjeta: bórralo y vuelve a pagar para cambiarlo')
  }
  let nuevo = normalizarMovimiento(
    a,
    { ...actual, ...c },
    cambia('metodoPago') || cambia('tarjetaId'),
  )
  if (nuevo.deudaId !== null && nuevo.abonoCapital !== null && nuevo.monto !== actual.monto) {
    const manejo = a.deudas.find((d) => d.id === nuevo.deudaId)?.cuotaManejo ?? 0
    nuevo = { ...nuevo, abonoCapital: Math.max(0, nuevo.monto - manejo) }
  }
  let fijos = a.fijos
  const fijoId = actual.fijoId
  if (fijoId !== null && (nuevo.mes !== actual.mes || nuevo.fecha !== actual.fecha)) {
    fijos = reemplazar(a.fijos, fijoId, (f) => {
      if (f.pagos.some((p) => p.mes === nuevo.mes && p.movimientoId !== id)) {
        falla(`${f.nombre} ya está pagado en ${nombreMes(nuevo.mes)}`)
      }
      const pagos = f.pagos.map((p) =>
        p.movimientoId === id ? { ...p, mes: nuevo.mes, fecha: nuevo.fecha } : p,
      )
      return { ...f, pagos }
    })
  }
  return { ...a, movimientos: reemplazar(a.movimientos, id, () => nuevo), fijos }
}

export function eliminarMovimiento(a: Almacen, id: string): Almacen {
  const m = buscar(a.movimientos, id, 'No se encontró el movimiento')
  // 'v1' = pagado en la app v1 sin movimiento de pago enlazado: nada depende de él, se puede
  // borrar (p. ej. un registro migrado por error). Con un pago real enlazado, no.
  if (esItemTarjeta(m) && m.pagadoCon !== null && m.pagadoCon !== 'v1') {
    falla('Ya está incluido en un pago de tarjeta')
  }
  const esPago = m.liquidaTarjeta !== null
  const movimientos = a.movimientos
    .filter((x) => x.id !== id)
    .map((x) => (esPago && x.pagadoCon === id ? { ...x, pagadoCon: null } : x))
  const fijoId = m.fijoId
  const fijos =
    fijoId === null
      ? a.fijos
      : reemplazar(a.fijos, fijoId, (f) => ({
          ...f,
          pagos: f.pagos.filter((p) => p.movimientoId !== id),
        }))
  return { ...a, movimientos, fijos }
}

// ---------- fijos ----------

export type DatosFijo = Pick<Fijo, 'nombre' | 'monto' | 'categoriaId' | 'desde'> &
  Partial<Pick<Fijo, 'automatico' | 'dia'>>

function validarFijo(a: Almacen, f: Fijo): Fijo {
  const nombre = exigirTexto(f.nombre, 'Escribe un nombre para el fijo')
  exigirMonto(f.monto)
  exigirCategoria(a, f.categoriaId)
  exigirMes(f.desde)
  if (f.hasta !== null) {
    exigirMes(f.hasta)
    if (compararMes(f.hasta, f.desde) < 0) falla('El último mes no puede ser antes del primero')
  }
  // Automático: el día del mes es obligatorio (1..31); si no, no hay día.
  if (f.automatico) {
    if (f.dia === null) falla('Elige el día del mes')
    if (!Number.isInteger(f.dia) || f.dia < 1 || f.dia > 31) falla('Elige un día entre 1 y 31')
  } else if (f.dia !== null) {
    return { ...f, nombre, dia: null }
  }
  return { ...f, nombre }
}

export function agregarFijo(a: Almacen, datos: DatosFijo, ctx: Ctx = ctxPorDefecto()): Almacen {
  const fijo = validarFijo(a, {
    id: ctx.nuevoId(),
    nombre: datos.nombre,
    monto: datos.monto,
    categoriaId: datos.categoriaId,
    origen: 'manual',
    deudaId: null,
    desde: datos.desde,
    hasta: null,
    pagos: [],
    automatico: datos.automatico ?? false,
    dia: datos.dia ?? null,
    // Al activar el automático solo se registra de aquí en adelante, no el pasado.
    automaticoDesde: datos.automatico ? mesActual(ctx.ahora) : null,
    omitidos: [],
  })
  return { ...a, fijos: [...a.fijos, fijo] }
}

export function editarFijo(
  a: Almacen,
  id: string,
  cambios: Partial<DatosFijo & Pick<Fijo, 'hasta'>>,
  ctx: Ctx = ctxPorDefecto(),
): Almacen {
  const f = buscar(a.fijos, id, 'No se encontró el fijo')
  const c = tomar(cambios, [
    'nombre',
    'monto',
    'categoriaId',
    'desde',
    'hasta',
    'automatico',
    'dia',
  ] as const)
  const soloDeLaDeuda = (['nombre', 'monto', 'categoriaId'] as const).some(
    (k) => k in c && c[k] !== f[k],
  )
  if (f.origen === 'deuda' && soloDeLaDeuda) {
    falla('Este fijo viene de una deuda: cambia el nombre o la cuota desde la deuda')
  }
  const siguiente = { ...f, ...c }
  // Cada vez que el automático pasa de apagado a encendido se reinicia el "desde":
  // reactivar meses después nunca rellena los meses intermedios.
  if (siguiente.automatico && (!f.automatico || siguiente.automaticoDesde === null)) {
    siguiente.automaticoDesde = mesActual(ctx.ahora)
  }
  return { ...a, fijos: reemplazar(a.fijos, id, () => validarFijo(a, siguiente)) }
}

export function terminarFijo(a: Almacen, id: string, hasta: Mes): Almacen {
  return editarFijo(a, id, { hasta: exigirMes(hasta) })
}

export function eliminarFijo(a: Almacen, id: string): Almacen {
  const f = buscar(a.fijos, id, 'No se encontró el fijo')
  // Un fijo de deuda solo se borra si su deuda ya no existe (huérfano): sus pagos quedan
  // como gastos sueltos, igual que en sincronizarFijosConDeudas.
  const huerfano = f.origen === 'deuda' && !a.deudas.some((d) => d.id === f.deudaId)
  if (f.origen === 'deuda' && !huerfano) {
    falla('Este fijo viene de una deuda: termínalo o borra la deuda')
  }
  return {
    ...a,
    fijos: a.fijos.filter((x) => x.id !== id),
    movimientos: a.movimientos.map((m) =>
      m.fijoId === id ? { ...m, fijoId: null, ...(huerfano ? { deudaId: null } : {}) } : m,
    ),
  }
}

export interface OpcionesTildar {
  // Registro hecho por la app (fijo automático): marca el pago y usa la fecha del día elegido.
  automatico?: boolean
  fecha?: Fecha
}

export function tildarFijo(
  a: Almacen,
  id: string,
  mes: Mes,
  ctx: Ctx = ctxPorDefecto(),
  opciones: OpcionesTildar = {},
): Almacen {
  const f = buscar(a.fijos, id, 'No se encontró el fijo')
  exigirMes(mes)
  if (!fijoAplicaEn(f, mes)) falla(`${f.nombre} no aplica en ${nombreMes(mes)}`)
  if (pagoDe(f, mes)) falla(`${f.nombre} ya está pagado en ${nombreMes(mes)}`)
  let deudaId: string | null = null
  let abonoCapital: number | null = null
  if (f.origen === 'deuda') {
    const d = a.deudas.find((x) => x.id === f.deudaId) ?? falla('No se encontró la deuda del fijo')
    deudaId = d.id
    abonoCapital = Math.max(0, f.monto - d.cuotaManejo)
  }
  const fecha = opciones.fecha ?? hoy(ctx.ahora)
  const movimiento = movimientoNuevo(
    ctx,
    {
      tipo: 'gasto',
      monto: f.monto,
      categoriaId: f.categoriaId,
      descripcion: f.nombre,
      fecha,
      mes,
      metodoPago: 'efectivo',
      tarjetaId: null,
      tipoIngreso: null,
      fuente: null,
    },
    { fijoId: f.id, deudaId, abonoCapital },
  )
  const pago: Pago = { mes, movimientoId: movimiento.id, fecha, automatico: opciones.automatico ?? false }
  return {
    ...a,
    movimientos: [...a.movimientos, movimiento],
    // Pagarlo a mano en un mes que se había omitido lo vuelve a la normalidad.
    fijos: reemplazar(a.fijos, id, (x) => ({
      ...x,
      pagos: [...x.pagos, pago],
      omitidos: x.omitidos.filter((m) => m !== mes),
    })),
  }
}

export function destildarFijo(a: Almacen, id: string, mes: Mes): Almacen {
  const f = buscar(a.fijos, id, 'No se encontró el fijo')
  const pago = pagoDe(f, mes) ?? falla(`${f.nombre} no está pagado en ${nombreMes(mes)}`)
  const movimientoId = pago.movimientoId
  // El borrado pasa por eliminarMovimiento para respetar sus reglas (p. ej. el bloqueo de un
  // item ya incluido en un pago de tarjeta). Ya quita el pago si el movimiento conserva fijoId;
  // el filtro por mes de abajo es idempotente y cubre enlaces rotos o movimientos sin fijoId.
  const base =
    movimientoId !== null && a.movimientos.some((m) => m.id === movimientoId)
      ? eliminarMovimiento(a, movimientoId)
      : a
  return {
    ...base,
    fijos: reemplazar(base.fijos, id, (x) => ({
      ...x,
      pagos: x.pagos.filter((p) => p.mes !== mes),
      // Deshacer un registro automático lo omite: la app no lo vuelve a registrar solo.
      omitidos:
        pago.automatico && !x.omitidos.includes(mes) ? [...x.omitidos, mes].sort() : x.omitidos,
    })),
  }
}

// ---------- deudas ----------

const sumaCuotas = (d: Deuda): number => d.cuotaMensual + d.cuotaManejo

function validarDeuda(d: Deuda): Deuda {
  const nombre = exigirTexto(d.nombre, 'Escribe un nombre para la deuda')
  if (!TIPOS_DEUDA.includes(d.tipo)) falla('El tipo de deuda no es válido')
  const enteros = [d.saldoTotal, d.saldoRegistrado, d.cuotaMensual, d.cuotaManejo]
  if (!enteros.every(esEnteroNoNegativo)) {
    falla('Saldos y cuotas deben ser números enteros mayores o iguales a 0')
  }
  if (typeof d.tasaInteres !== 'number' || !Number.isFinite(d.tasaInteres) || d.tasaInteres < 0) {
    falla('La tasa de interés no es válida')
  }
  exigirFecha(d.fechaInicio)
  if (typeof d.notas !== 'string') falla('Las notas no son válidas')
  return { ...d, nombre }
}

const esFijoDe = (f: Fijo, deudaId: string): boolean =>
  f.origen === 'deuda' && f.deudaId === deudaId

// Vigente: aplica en el mes actual o después (no terminó antes de este mes).
const esVigente = (f: Fijo, mes: Mes): boolean => f.hasta === null || compararMes(f.hasta, mes) >= 0

function fijoDeDeuda(d: Deuda, desde: Mes, ctx: Ctx): Fijo {
  return {
    id: ctx.nuevoId(),
    nombre: d.nombre,
    monto: sumaCuotas(d),
    categoriaId: CATEGORIA_DEUDA,
    origen: 'deuda',
    deudaId: d.id,
    desde,
    hasta: null,
    pagos: [],
    automatico: false,
    dia: null,
    automaticoDesde: null,
    omitidos: [],
  }
}

// Deja los fijos de origen 'deuda' coherentes con las deudas:
// - deuda inexistente → su fijo se borra y sus movimientos quedan sin fijoId/deudaId;
// - cuota+manejo > 0 → el fijo vigente toma nombre y monto; si la deuda no tiene ningún
//   fijo, se crea desde el mes actual (uno que el usuario terminó antes se respeta);
// - cuota+manejo = 0 → el fijo vigente termina en el mes actual (se conserva el historial).
export function sincronizarFijosConDeudas(a: Almacen, ctx: Ctx = ctxPorDefecto()): Almacen {
  const mes = mesActual(ctx.ahora)
  const quitados = new Set(
    a.fijos
      .filter((f) => f.origen === 'deuda' && !a.deudas.some((d) => d.id === f.deudaId))
      .map((f) => f.id),
  )
  const fijos = a.fijos
    .filter((f) => !quitados.has(f.id))
    .map((f): Fijo => {
      const d = f.origen === 'deuda' ? a.deudas.find((x) => x.id === f.deudaId) : undefined
      if (d === undefined || !esVigente(f, mes)) return f
      const monto = sumaCuotas(d)
      if (monto === 0) return f.hasta === mes ? f : { ...f, hasta: mes }
      if (f.nombre === d.nombre && f.monto === monto && f.categoriaId === CATEGORIA_DEUDA) return f
      return { ...f, nombre: d.nombre, monto, categoriaId: CATEGORIA_DEUDA }
    })
  const nuevos = a.deudas
    .filter((d) => sumaCuotas(d) > 0 && !fijos.some((f) => esFijoDe(f, d.id)))
    .map((d) => fijoDeDeuda(d, mes, ctx))
  const movimientos =
    quitados.size === 0
      ? a.movimientos
      : a.movimientos.map((m) =>
          m.fijoId !== null && quitados.has(m.fijoId) ? { ...m, fijoId: null, deudaId: null } : m,
        )
  return { ...a, fijos: [...fijos, ...nuevos], movimientos }
}

export function agregarDeuda(
  a: Almacen,
  datos: Omit<Deuda, 'id' | 'saldoRegistradoEn'>,
  ctx: Ctx = ctxPorDefecto(),
): Almacen {
  const deuda = validarDeuda({
    id: ctx.nuevoId(),
    nombre: datos.nombre,
    tipo: datos.tipo,
    saldoTotal: datos.saldoTotal,
    saldoRegistrado: datos.saldoRegistrado,
    saldoRegistradoEn: ctx.ahora.toISOString(),
    tasaInteres: datos.tasaInteres,
    cuotaMensual: datos.cuotaMensual,
    cuotaManejo: datos.cuotaManejo,
    fechaInicio: datos.fechaInicio,
    notas: datos.notas,
  })
  return sincronizarFijosConDeudas({ ...a, deudas: [...a.deudas, deuda] }, ctx)
}

export function editarDeuda(
  a: Almacen,
  id: string,
  cambios: Partial<Omit<Deuda, 'id' | 'saldoRegistrado' | 'saldoRegistradoEn'>>,
  ctx: Ctx = ctxPorDefecto(),
): Almacen {
  const d = buscar(a.deudas, id, 'No se encontró la deuda')
  const c = tomar(cambios, [
    'nombre',
    'tipo',
    'saldoTotal',
    'tasaInteres',
    'cuotaMensual',
    'cuotaManejo',
    'fechaInicio',
    'notas',
  ] as const)
  const nueva = validarDeuda({ ...d, ...c })
  let fijos = a.fijos
  // La cuota pasa de 0 a > 0: el fijo vigente (terminado este mes) se reabre; si terminó
  // antes, se crea uno nuevo desde el mes actual para no dejar meses intermedios pendientes.
  if (sumaCuotas(d) === 0 && sumaCuotas(nueva) > 0) {
    const mes = mesActual(ctx.ahora)
    const vigente = fijos.find((f) => esFijoDe(f, id) && esVigente(f, mes))
    fijos = vigente
      ? reemplazar(fijos, vigente.id, (f) => ({ ...f, hasta: null }))
      : [...fijos, fijoDeDeuda(nueva, mes, ctx)]
  }
  return sincronizarFijosConDeudas(
    { ...a, deudas: reemplazar(a.deudas, id, () => nueva), fijos },
    ctx,
  )
}

export function corregirSaldoDeuda(
  a: Almacen,
  id: string,
  saldo: number,
  ctx: Ctx = ctxPorDefecto(),
): Almacen {
  buscar(a.deudas, id, 'No se encontró la deuda')
  if (!esEnteroNoNegativo(saldo)) falla('El saldo debe ser un número entero mayor o igual a 0')
  const deudas = reemplazar(a.deudas, id, (d) => ({
    ...d,
    saldoRegistrado: saldo,
    saldoRegistradoEn: ctx.ahora.toISOString(),
  }))
  return { ...a, deudas }
}

export function eliminarDeuda(a: Almacen, id: string, ctx: Ctx = ctxPorDefecto()): Almacen {
  buscar(a.deudas, id, 'No se encontró la deuda')
  return sincronizarFijosConDeudas(
    {
      ...a,
      deudas: a.deudas.filter((d) => d.id !== id),
      movimientos: a.movimientos.map((m) => (m.deudaId === id ? { ...m, deudaId: null } : m)),
    },
    ctx,
  )
}

// ---------- metas ----------

function validarMeta(m: Meta): Meta {
  const nombre = exigirTexto(m.nombre, 'Escribe un nombre para la meta')
  if (typeof m.icono !== 'string') falla('El icono no es válido')
  if (!esMontoValido(m.montoObjetivo)) falla('El objetivo debe ser un número entero mayor que 0')
  if (!esEnteroNoNegativo(m.montoInicial) || !esEnteroNoNegativo(m.aporteMensual)) {
    falla('Los montos deben ser números enteros mayores o iguales a 0')
  }
  if (!FRECUENCIAS.includes(m.frecuenciaAhorro)) falla('La frecuencia de ahorro no es válida')
  if (m.fechaLimite !== null) exigirFecha(m.fechaLimite)
  if (!Number.isInteger(m.prioridad) || m.prioridad < 1) falla('La prioridad no es válida')
  return { ...m, nombre }
}

export function agregarMeta(
  a: Almacen,
  datos: Omit<Meta, 'id' | 'prioridad'>,
  ctx: Ctx = ctxPorDefecto(),
): Almacen {
  const meta = validarMeta({
    id: ctx.nuevoId(),
    nombre: datos.nombre,
    icono: datos.icono,
    montoObjetivo: datos.montoObjetivo,
    montoInicial: datos.montoInicial,
    frecuenciaAhorro: datos.frecuenciaAhorro,
    aporteMensual: datos.aporteMensual,
    fechaLimite: datos.fechaLimite,
    prioridad: a.metas.length + 1,
  })
  return { ...a, metas: [...a.metas, meta] }
}

export function editarMeta(a: Almacen, id: string, cambios: Partial<Omit<Meta, 'id'>>): Almacen {
  const m = buscar(a.metas, id, 'No se encontró la meta')
  const c = tomar(cambios, [
    'nombre',
    'icono',
    'montoObjetivo',
    'montoInicial',
    'frecuenciaAhorro',
    'aporteMensual',
    'fechaLimite',
    'prioridad',
  ] as const)
  return { ...a, metas: reemplazar(a.metas, id, () => validarMeta({ ...m, ...c })) }
}

export function aportarAMeta(
  a: Almacen,
  id: string,
  monto: number,
  fecha: Fecha,
  ctx: Ctx = ctxPorDefecto(),
): { almacen: Almacen; movimiento: Movimiento } {
  const meta = buscar(a.metas, id, 'No se encontró la meta')
  exigirMonto(monto)
  exigirFecha(fecha)
  const movimiento = movimientoNuevo(
    ctx,
    {
      tipo: 'gasto',
      monto,
      categoriaId: CATEGORIA_AHORRO,
      descripcion: `Aporte a ${meta.nombre}`,
      fecha,
      mes: mesDe(fecha),
      metodoPago: 'efectivo',
      tarjetaId: null,
      tipoIngreso: null,
      fuente: null,
    },
    { metaId: meta.id },
  )
  return { almacen: { ...a, movimientos: [...a.movimientos, movimiento] }, movimiento }
}

// Los aportes quedan como gastos de ahorro sin meta; las prioridades se renumeran 1..n.
export function eliminarMeta(a: Almacen, id: string): Almacen {
  buscar(a.metas, id, 'No se encontró la meta')
  const metas = a.metas
    .filter((m) => m.id !== id)
    .sort((x, y) => x.prioridad - y.prioridad)
    .map((m, i) => (m.prioridad === i + 1 ? m : { ...m, prioridad: i + 1 }))
  return {
    ...a,
    metas,
    movimientos: a.movimientos.map((m) => (m.metaId === id ? { ...m, metaId: null } : m)),
  }
}

// ---------- tarjetas ----------

export function agregarTarjeta(a: Almacen, nombre: string, ctx: Ctx = ctxPorDefecto()): Almacen {
  const limpio = exigirTexto(nombre, 'Escribe un nombre para la tarjeta')
  return { ...a, tarjetas: [...a.tarjetas, { id: ctx.nuevoId(), nombre: limpio }] }
}

export function editarTarjeta(a: Almacen, id: string, nombre: string): Almacen {
  buscar(a.tarjetas, id, 'No se encontró la tarjeta')
  const limpio = exigirTexto(nombre, 'Escribe un nombre para la tarjeta')
  return { ...a, tarjetas: reemplazar(a.tarjetas, id, (t) => ({ ...t, nombre: limpio })) }
}

// Items y pagos quedan con tarjetaId null (los pendientes pasan al grupo "Sin tarjeta").
// Las marcas de la tarjeta se borran y sus compras vuelven a pagadoCon null.
export function eliminarTarjeta(a: Almacen, id: string): Almacen {
  buscar(a.tarjetas, id, 'No se encontró la tarjeta')
  const marcas = new Set(a.pagosTarjeta.filter((p) => p.tarjetaId === id).map((p) => p.id))
  return {
    ...a,
    tarjetas: a.tarjetas.filter((t) => t.id !== id),
    pagosTarjeta: a.pagosTarjeta.filter((p) => p.tarjetaId !== id),
    movimientos: a.movimientos.map((m) => {
      const pagadoCon = m.pagadoCon !== null && marcas.has(m.pagadoCon) ? null : m.pagadoCon
      return m.tarjetaId === id ? { ...m, tarjetaId: null, pagadoCon } : { ...m, pagadoCon }
    }),
  }
}

// Exactamente uno de movimiento (mes antiguo: pago en Deuda) o pago (mes nuevo: marca) no es null.
export interface ResultadoPagoTarjeta {
  almacen: Almacen
  movimiento: Movimiento | null
  pago: PagoTarjeta | null
}

export function pagarTarjeta(
  a: Almacen,
  tarjetaId: string,
  mes: Mes,
  ctx: Ctx = ctxPorDefecto(),
): ResultadoPagoTarjeta {
  const tarjeta = buscar(a.tarjetas, tarjetaId, 'No se encontró la tarjeta')
  exigirMes(mes)
  const pendientes = a.movimientos.filter(
    (m) => esItemTarjeta(m) && m.tarjetaId === tarjetaId && m.mes === mes && m.pagadoCon === null,
  )
  if (pendientes.length === 0) {
    falla(`No hay compras pendientes de ${tarjeta.nombre} en ${nombreMes(mes)}`)
  }
  const ids = new Set(pendientes.map((m) => m.id))
  if (!esMesAntiguo(a.corteTarjeta, mes)) {
    const pago: PagoTarjeta = { id: ctx.nuevoId(), tarjetaId, mes, fecha: hoy(ctx.ahora) }
    const movimientos = a.movimientos.map((m) => (ids.has(m.id) ? { ...m, pagadoCon: pago.id } : m))
    return {
      almacen: { ...a, movimientos, pagosTarjeta: [...a.pagosTarjeta, pago] },
      movimiento: null,
      pago,
    }
  }
  const movimiento = movimientoNuevo(
    ctx,
    {
      tipo: 'gasto',
      monto: pendientes.reduce((acc, m) => acc + m.monto, 0),
      categoriaId: CATEGORIA_DEUDA,
      descripcion: `Pago tarjeta ${tarjeta.nombre} — ${nombreMes(mes)}`,
      fecha: hoy(ctx.ahora),
      mes,
      metodoPago: 'efectivo',
      tarjetaId,
      tipoIngreso: null,
      fuente: null,
    },
    { liquidaTarjeta: mes },
  )
  const movimientos = a.movimientos.map((m) =>
    ids.has(m.id) ? { ...m, pagadoCon: movimiento.id } : m,
  )
  return { almacen: { ...a, movimientos: [...movimientos, movimiento] }, movimiento, pago: null }
}

// Quita una marca de pago de tarjeta; sus compras vuelven a pendientes.
export function deshacerPagoTarjeta(a: Almacen, pagoId: string): Almacen {
  buscar(a.pagosTarjeta, pagoId, 'No se encontró el pago')
  return {
    ...a,
    pagosTarjeta: a.pagosTarjeta.filter((p) => p.id !== pagoId),
    movimientos: a.movimientos.map((m) => (m.pagadoCon === pagoId ? { ...m, pagadoCon: null } : m)),
  }
}

// ---------- categorías ----------

// Ahorro y Deuda van siempre al final (en ese orden); el resto conserva su orden relativo.
const rangoFinal = (c: Categoria): number =>
  c.sistema === 'ahorro' ? 1 : c.sistema === 'deuda' ? 2 : 0

// Ordena según la regla de arriba y renumera `orden` 0..n−1.
function normalizarOrden(cs: Categoria[]): Categoria[] {
  return [...cs]
    .sort((x, y) => rangoFinal(x) - rangoFinal(y) || x.orden - y.orden)
    .map((c, i) => (c.orden === i ? c : { ...c, orden: i }))
}

function exigirDatosCategoria(a: Almacen, datos: DatosCategoria, idActual?: string): void {
  const mensaje = validarCategoria(datos, a.categorias, idActual)
  if (mensaje !== null) falla(mensaje)
}

// Quita los avisos ya disparados de una categoría en todos los meses (y los meses que quedan vacíos).
function sinAvisosDe(avisos: Almacen['avisosDisparados'], id: string): Almacen['avisosDisparados'] {
  const r: Almacen['avisosDisparados'] = {}
  for (const [mes, porCategoria] of Object.entries(avisos)) {
    const resto = Object.fromEntries(Object.entries(porCategoria).filter(([cid]) => cid !== id))
    if (Object.keys(resto).length > 0) r[mes] = resto
  }
  return r
}

// Campos editables de una categoría, ya limpios (nombre sin espacios, avisos normalizados).
function camposDe(
  datos: DatosCategoria,
): Pick<Categoria, 'nombre' | 'icono' | 'color' | 'presupuesto' | 'avisos'> {
  return {
    nombre: datos.nombre.trim(),
    icono: datos.icono,
    color: datos.color,
    presupuesto: datos.presupuesto,
    avisos: normalizarAvisos(datos.avisos),
  }
}

export function agregarCategoria(a: Almacen, datos: DatosCategoria): Almacen {
  exigirDatosCategoria(a, datos)
  const nueva: Categoria = {
    id: crypto.randomUUID(),
    ...camposDe(datos),
    sistema: null,
    orden: Math.max(-1, ...a.categorias.map((c) => c.orden)) + 1,
  }
  return { ...a, categorias: normalizarOrden([...a.categorias, nueva]) }
}

export function editarCategoria(a: Almacen, id: string, datos: DatosCategoria): Almacen {
  const actual = buscar(a.categorias, id, 'Esa categoría no existe')
  exigirDatosCategoria(a, datos, id)
  if (actual.sistema === 'ahorro' && datos.presupuesto !== null) {
    falla('El ahorro no lleva presupuesto')
  }
  const editada: Categoria = { ...actual, ...camposDe(datos) }
  return {
    ...a,
    categorias: reemplazar(a.categorias, id, () => editada),
    avisosDisparados:
      datos.presupuesto === null ? sinAvisosDe(a.avisosDisparados, id) : a.avisosDisparados,
  }
}

// Cuántos movimientos (de todos los meses) y fijos usan la categoría; para la confirmación.
export function contarUsoCategoria(a: Almacen, id: string): { movimientos: number; fijos: number } {
  return {
    movimientos: a.movimientos.filter((m) => m.categoriaId === id).length,
    fijos: a.fijos.filter((f) => f.categoriaId === id).length,
  }
}

// Sus movimientos y fijos pasan a Varios; sus avisos disparados se borran.
export function eliminarCategoria(
  a: Almacen,
  id: string,
): { almacen: Almacen; movidos: { movimientos: number; fijos: number } } {
  const c = buscar(a.categorias, id, 'Esa categoría no existe')
  if (c.sistema !== null || c.id === CATEGORIA_VARIOS) falla('Esa categoría no se puede eliminar')
  const almacen: Almacen = {
    ...a,
    categorias: normalizarOrden(a.categorias.filter((x) => x.id !== id)),
    movimientos: a.movimientos.map((m) =>
      m.categoriaId === id ? { ...m, categoriaId: CATEGORIA_VARIOS } : m,
    ),
    fijos: a.fijos.map((f) => (f.categoriaId === id ? { ...f, categoriaId: CATEGORIA_VARIOS } : f)),
    avisosDisparados: sinAvisosDe(a.avisosDisparados, id),
  }
  return { almacen, movidos: contarUsoCategoria(a, id) }
}

// `ids`: permutación de Varios y las del usuario; Ahorro y Deuda quedan al final igual.
export function reordenarCategorias(a: Almacen, ids: string[]): Almacen {
  const movibles = a.categorias.filter((c) => rangoFinal(c) === 0)
  const valido =
    ids.length === movibles.length &&
    new Set(ids).size === ids.length &&
    ids.every((id) => movibles.some((c) => c.id === id))
  if (!valido) falla('Orden de categorías inválido')
  const categorias = a.categorias.map((c) => {
    const i = ids.indexOf(c.id)
    return { ...c, orden: i === -1 ? ids.length + c.orden : i }
  })
  return { ...a, categorias: normalizarOrden(categorias) }
}

// ---------- config ----------

// Avisos que reciben las categorías nuevas; [] = sin avisos por defecto.
export function fijarAvisosPorDefecto(a: Almacen, avisos: PorcentajeAviso[]): Almacen {
  return { ...a, config: { ...a.config, avisosPorDefecto: normalizarAvisos(avisos) } }
}

export function actualizarConfig(a: Almacen, cambios: Partial<Config>): Almacen {
  const c = Object.fromEntries(Object.entries(cambios).filter(([, v]) => v !== undefined))
  return { ...a, config: { ...a.config, ...c } }
}
