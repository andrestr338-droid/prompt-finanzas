// Migraciones: v1 (claves fc_* en localStorage) → almacén v2 (spec v2 §5.2) → almacén v3
// (spec v2.1 §5.2) → almacén v4 (spec v2.2) → almacén v5 (spec v2.3). Puras y deterministas: no generan ids ni leen el reloj.
// No importa código v1: los literales de la demo están copiados en SEMILLA_V1.
import { categoriasIniciales, mapearCategoriaV1 } from './categorias'
import {
  compararMes,
  esFechaValida,
  esMesValido,
  hoy,
  mesActual,
  mesDe,
  sumarMeses,
} from './fechas'
import type { Fecha, Mes } from './fechas'
import { LISTA_PERSONAL } from './tipos'
import type {
  AlmacenArchivo,
  Config,
  DatosLista,
  Fijo,
  Movimiento,
  Pago,
  PagoTarjeta,
} from './tipos'

// ---------- Almacén v2 congelado (copia literal de los tipos de la v2; no cambiar) ----------

export type CategoriaGastoV2 = 'varios' | 'casa' | 'ahorro' | 'deuda'
export type CategoriaPresupuestoV2 = 'varios' | 'casa' | 'deuda'
type TipoDeuda = 'tarjeta' | 'bancario' | 'personal' | 'hipotecario' | 'vehiculo' | 'otro'
type EstrategiaDeuda = 'nieve' | 'avalancha'
type FrecuenciaAhorro = 'mensual' | 'quincenal' | 'semanal'

export interface MovimientoV2 {
  id: string
  tipo: 'gasto' | 'ingreso'
  monto: number
  categoria: CategoriaGastoV2 | null
  descripcion: string
  fecha: Fecha
  mes: Mes
  metodoPago: 'efectivo' | 'tc'
  tarjetaId: string | null
  pagadoCon: string | null
  liquidaTarjeta: Mes | null
  abonoCapital: number | null
  tipoIngreso: 'fijo' | 'variable' | null
  fuente: string | null
  fijoId: string | null
  deudaId: string | null
  metaId: string | null
  creadoEn: string
}

export interface PagoV2 {
  mes: Mes
  movimientoId: string | null
  fecha: Fecha
}

export interface FijoV2 {
  id: string
  nombre: string
  monto: number
  categoria: CategoriaGastoV2
  origen: 'manual' | 'deuda'
  deudaId: string | null
  desde: Mes
  hasta: Mes | null
  pagos: PagoV2[]
}

export interface DeudaV2 {
  id: string
  nombre: string
  tipo: TipoDeuda
  saldoTotal: number
  saldoRegistrado: number
  saldoRegistradoEn: string
  tasaInteres: number
  cuotaMensual: number
  cuotaManejo: number
  fechaInicio: Fecha
  notas: string
}

export interface MetaV2 {
  id: string
  nombre: string
  icono: string
  montoObjetivo: number
  montoInicial: number
  frecuenciaAhorro: FrecuenciaAhorro
  aporteMensual: number
  fechaLimite: Fecha | null
  prioridad: number
}

export interface TarjetaV2 {
  id: string
  nombre: string
}

export interface PresupuestoV2 {
  categoria: CategoriaPresupuestoV2
  montoMensual: number
}

export interface ConfigV2 {
  nombreUsuario: string
  ingresoMensualRef: number
  estrategiaDeuda: EstrategiaDeuda
  onboardingCompleto: boolean
  bannerInstalarCerrado: boolean
  notificacionesPresupuesto: boolean
}

export interface AlmacenV2 {
  version: 2
  movimientos: MovimientoV2[]
  fijos: FijoV2[]
  deudas: DeudaV2[]
  metas: MetaV2[]
  tarjetas: TarjetaV2[]
  presupuestos: PresupuestoV2[]
  config: ConfigV2
}

const CATEGORIAS_V2: readonly string[] = ['varios', 'casa', 'ahorro', 'deuda']
const CATEGORIAS_PRESUPUESTO_V2: readonly CategoriaPresupuestoV2[] = ['varios', 'casa', 'deuda']
const CONFIG_V2_VACIA: ConfigV2 = {
  nombreUsuario: '',
  ingresoMensualRef: 0,
  estrategiaDeuda: 'nieve',
  onboardingCompleto: false,
  bannerInstalarCerrado: false,
  notificacionesPresupuesto: false,
}

// Forma mínima de un almacén v2 (no valida cada registro).
export function esAlmacenV2(x: unknown): x is AlmacenV2 {
  if (!esRegistro(x) || x.version !== 2 || !esRegistro(x.config)) return false
  const colecciones = ['movimientos', 'fijos', 'deudas', 'metas', 'tarjetas', 'presupuestos']
  return colecciones.every((k) => Array.isArray(x[k]))
}

export type ClaveV1 =
  | 'fc_transacciones'
  | 'fc_deudas'
  | 'fc_metas'
  | 'fc_config'
  | 'fc_gastos_fijos'
  | 'fc_tarjetas'
  | 'fc_presupuesto'
  | 'fc_gastos_tarjeta'
  | 'fc_banner_dismissed'

export const CLAVES_V1: readonly ClaveV1[] = [
  'fc_transacciones',
  'fc_deudas',
  'fc_metas',
  'fc_config',
  'fc_gastos_fijos',
  'fc_tarjetas',
  'fc_presupuesto',
  'fc_gastos_tarjeta',
  'fc_banner_dismissed',
]

// Valores ya parseados (o el string crudo si no era JSON válido, o null si faltaba).
export type DatosV1 = Partial<Record<ClaveV1, unknown>>

// Literales de src/data/semilla.js (las fechas de la demo son relativas a "hoy": nunca se comparan).
export const SEMILLA_V1 = {
  transacciones: {
    '1': { descripcion: 'Salario abril', monto: 4200000 },
    '2': { descripcion: 'Proyecto diseño', monto: 800000 },
    '3': { descripcion: 'Arriendo', monto: 950000 },
    '4': { descripcion: 'Mercado', monto: 320000 },
    '5': { descripcion: 'Gasolina', monto: 85000 },
    '6': { descripcion: 'Netflix + Spotify', monto: 45000 },
    '7': { descripcion: 'Restaurantes', monto: 180000 },
    '8': { descripcion: 'Consulta médica', monto: 120000 },
    '9': { descripcion: 'Libro técnico', monto: 75000 },
    '10': { descripcion: 'Salario marzo', monto: 4200000 },
    '11': { descripcion: 'Regalo cumpleaños', monto: 350000 },
    '12': { descripcion: 'Arriendo', monto: 950000 },
    '13': { descripcion: 'Mercado', monto: 298000 },
    '14': { descripcion: 'Uber + gasolina', monto: 90000 },
    '15': { descripcion: 'Ropa trabajo', monto: 210000 },
    '16': { descripcion: 'Cine + snacks', monto: 55000 },
    '17': { descripcion: 'Salario febrero', monto: 4200000 },
    '18': { descripcion: 'Landing page', monto: 600000 },
    '19': { descripcion: 'Arriendo', monto: 950000 },
    '20': { descripcion: 'Mercado + domicilios', monto: 310000 },
    '21': { descripcion: 'Gasolina', monto: 95000 },
    '22': { descripcion: 'Medicamentos', monto: 145000 },
  } as Record<string, { descripcion: string; monto: number }>,
  deudas: { d1: 'Tarjeta Bancolombia', d2: 'Crédito Libre Inversión' } as Record<string, string>,
  metas: { m1: 'Fondo de emergencia', m2: 'Viaje a Cartagena' } as Record<string, string>,
} as const

const MESES_ES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
]
const RE_PAGO_TARJETA = /^Pago tarjeta (.+) — (\p{L}+) (\d{4})$/u
const TIPOS_DEUDA: readonly TipoDeuda[] = [
  'tarjeta',
  'bancario',
  'personal',
  'hipotecario',
  'vehiculo',
  'otro',
]
const FRECUENCIAS: readonly FrecuenciaAhorro[] = ['mensual', 'quincenal', 'semanal']

type Registro = Record<string, unknown>

// ---------- Lectura ----------

export function leerDatosV1(storage: Pick<Storage, 'getItem'>): DatosV1 | null {
  const datos: DatosV1 = {}
  let alguna = false
  for (const clave of CLAVES_V1) {
    const crudo = storage.getItem(clave)
    if (crudo === null) continue
    alguna = true
    try {
      datos[clave] = JSON.parse(crudo) as unknown
    } catch {
      datos[clave] = crudo
    }
  }
  return alguna ? datos : null
}

export function hayDatosV1(storage: Pick<Storage, 'getItem'>): boolean {
  return CLAVES_V1.some((clave) => storage.getItem(clave) !== null)
}

export function esRespaldoV1(x: unknown): x is { formato: 'fc-respaldo-v1'; datos: DatosV1 } {
  return esRegistro(x) && x.formato === 'fc-respaldo-v1' && esRegistro(x.datos)
}

// ---------- Utilidades de lectura defensiva ----------

function esRegistro(x: unknown): x is Registro {
  return typeof x === 'object' && x !== null && !Array.isArray(x)
}

function num(x: unknown, porDefecto = 0): number {
  if (typeof x === 'number' && Number.isFinite(x)) return x
  if (typeof x === 'string' && x.trim() !== '' && Number.isFinite(Number(x))) return Number(x)
  return porDefecto
}

function numONull(x: unknown): number | null {
  const n = num(x, Number.NaN)
  return Number.isNaN(n) ? null : n
}

function texto(x: unknown, porDefecto = ''): string {
  return typeof x === 'string' ? x : porDefecto
}

function textoONull(x: unknown): string | null {
  return typeof x === 'string' ? x : null
}

function idDe(x: unknown): string | null {
  if (typeof x === 'string' && x !== '') return x
  if (typeof x === 'number' && Number.isFinite(x)) return String(x)
  return null
}

function fechaDe(x: unknown, porDefecto: Fecha): Fecha {
  return typeof x === 'string' && esFechaValida(x) ? x : porDefecto
}

// Lee una colección v1: si no es array (JSON corrupto, otro tipo) queda vacía con aviso.
// Los elementos que no son objetos con id se descartan, también con aviso.
function coleccion(datos: DatosV1, clave: ClaveV1, avisos: string[]): Registro[] {
  const valor = datos[clave]
  if (valor === undefined || valor === null) return []
  if (!Array.isArray(valor)) {
    avisos.push(`${clave}: no es una lista válida (JSON inválido o tipo inesperado); se ignoró`)
    return []
  }
  const validos = valor.filter((r): r is Registro => esRegistro(r) && idDe(r.id) !== null)
  if (validos.length !== valor.length) {
    avisos.push(
      `${clave}: ${valor.length - validos.length} registro(s) sin id o mal formados; se ignoraron`,
    )
  }
  return validos
}

function objeto(datos: DatosV1, clave: ClaveV1, avisos: string[]): Registro | null {
  const valor = datos[clave]
  if (valor === undefined || valor === null) return null
  if (!esRegistro(valor)) {
    avisos.push(`${clave}: no es un objeto válido (JSON inválido o tipo inesperado); se ignoró`)
    return null
  }
  return valor
}

// ---------- Paso 1: quitar la demo (id + contenido, nunca por fecha) ----------

function esTransaccionDemo(t: Registro): boolean {
  const semilla = SEMILLA_V1.transacciones[idDe(t.id) ?? '']
  return !!semilla && t.descripcion === semilla.descripcion && num(t.monto, NaN) === semilla.monto
}

function esDeudaDemo(d: Registro): boolean {
  const nombre = SEMILLA_V1.deudas[idDe(d.id) ?? '']
  return nombre !== undefined && d.nombre === nombre
}

function esMetaDemo(m: Registro): boolean {
  const nombre = SEMILLA_V1.metas[idDe(m.id) ?? '']
  return nombre !== undefined && m.nombre === nombre
}

// Paso 2: fijos que la v1 creó para las deudas demo, solo si esa deuda demo se quitó en el
// paso 1 (si el usuario la editó, la deuda es suya y su fijo también se conserva).
function esFijoDemo(f: Registro, deudasDemoQuitadas: ReadonlySet<string>): boolean {
  const deudaId = idDe(f.deudaId)
  return deudaId !== null && deudasDemoQuitadas.has(deudaId)
}

// ---------- Paso 3: mapear colecciones ----------

function mapearMovimiento(t: Registro, ahora: Date): MovimientoV2 {
  const fecha = fechaDe(t.fecha, hoy(ahora))
  const esIngreso = t.tipo === 'ingreso'
  const tipoIngreso =
    t.tipoIngreso === 'fijo' || t.tipoIngreso === 'variable' ? t.tipoIngreso : null
  return {
    id: idDe(t.id) ?? '',
    tipo: esIngreso ? 'ingreso' : 'gasto',
    monto: num(t.monto),
    categoria: esIngreso ? null : mapearCategoriaV1(t.categoria),
    descripcion: texto(t.descripcion),
    fecha,
    mes: mesDe(fecha),
    metodoPago: !esIngreso && t.metodoPago === 'tc' ? 'tc' : 'efectivo',
    tarjetaId: idDe(t.tcId),
    pagadoCon: null,
    liquidaTarjeta: null,
    abonoCapital: null,
    tipoIngreso,
    fuente: textoONull(t.fuente),
    fijoId: null,
    deudaId: null,
    metaId: idDe(t.metaId),
    creadoEn: `${fecha}T12:00:00`,
  }
}

function mapearDeuda(d: Registro, ahora: Date): DeudaV2 {
  const tipo = TIPOS_DEUDA.find((t) => t === d.tipo) ?? 'otro'
  const saldoTotal = num(d.saldoTotal)
  return {
    id: idDe(d.id) ?? '',
    nombre: texto(d.nombre),
    tipo,
    saldoTotal,
    saldoRegistrado: numONull(d.saldoActual) ?? numONull(d.saldoTotal) ?? 0,
    saldoRegistradoEn: ahora.toISOString(), // instante, no fecha de calendario
    tasaInteres: num(d.tasaInteres),
    cuotaMensual: num(d.cuotaMensual),
    cuotaManejo: num(d.cuotaManejo),
    fechaInicio: fechaDe(d.fechaInicio, hoy(ahora)),
    notas: texto(d.notas),
  }
}

function mapearMeta(m: Registro, movimientos: MovimientoV2[], indice: number): MetaV2 {
  const id = idDe(m.id) ?? ''
  const aportes = movimientos.filter((t) => t.metaId === id).reduce((s, t) => s + t.monto, 0)
  return {
    id,
    nombre: texto(m.nombre),
    icono: 'target',
    montoObjetivo: num(m.montoObjetivo),
    montoInicial: Math.max(0, num(m.montoActual) - aportes),
    frecuenciaAhorro: FRECUENCIAS.find((f) => f === m.frecuenciaAhorro) ?? 'mensual',
    aporteMensual: num(m.aporteMensual),
    fechaLimite:
      typeof m.fechaLimite === 'string' && esFechaValida(m.fechaLimite) ? m.fechaLimite : null,
    prioridad: num(m.prioridad, indice + 1),
  }
}

function mapearTarjeta(t: Registro): TarjetaV2 {
  return { id: idDe(t.id) ?? '', nombre: texto(t.nombre) }
}

function mapearConfig(c: Registro | null, datos: DatosV1): ConfigV2 {
  const base = CONFIG_V2_VACIA
  const estrategia: EstrategiaDeuda = c?.estrategiaDeuda === 'avalancha' ? 'avalancha' : 'nieve'
  return {
    nombreUsuario: texto(c?.nombreUsuario, base.nombreUsuario),
    ingresoMensualRef: num(c?.ingresoMensualRef, base.ingresoMensualRef),
    estrategiaDeuda: estrategia,
    onboardingCompleto: c?.onboardingCompleto === true,
    bannerInstalarCerrado: !!datos.fc_banner_dismissed,
    notificacionesPresupuesto: false,
  }
}

// ---------- Paso 4: enlace pagos ↔ movimientos ----------

interface FijoV1 {
  fijo: FijoV2
  meses: Mes[]
  demo: boolean
}

// Para cada pago M busca el primer movimiento (por fecha) sin enlazar con mismo nombre,
// monto y categoría mapeada, y fecha en M o M+1. Fija mes = M, fijoId, deudaId.
function enlazarPagosFijos(
  fijos: FijoV1[],
  movimientos: MovimientoV2[],
  montoV1: Map<string, number>,
) {
  const enlazados = new Set<string>()
  const candidatos = movimientos
    .map((m, i) => ({ m, i }))
    .filter(({ m }) => m.tipo === 'gasto')
    .sort((a, b) => (a.m.fecha < b.m.fecha ? -1 : a.m.fecha > b.m.fecha ? 1 : a.i - b.i))
    .map(({ m }) => m)

  for (const f of fijos) {
    const monto = montoV1.get(f.fijo.id) ?? f.fijo.monto
    const pagos: PagoV2[] = []
    for (const mes of f.meses) {
      const siguiente = sumarMeses(mes, 1)
      const mov = candidatos.find(
        (m) =>
          !enlazados.has(m.id) &&
          m.descripcion === f.fijo.nombre &&
          m.monto === monto &&
          m.categoria === f.fijo.categoria &&
          (mesDe(m.fecha) === mes || mesDe(m.fecha) === siguiente),
      )
      if (mov) {
        enlazados.add(mov.id)
        mov.mes = mes
        mov.fijoId = f.fijo.id
        mov.deudaId = f.fijo.deudaId
        pagos.push({ mes, movimientoId: mov.id, fecha: mov.fecha })
      } else {
        pagos.push({ mes, movimientoId: null, fecha: `${mes}-01` })
      }
    }
    f.fijo.pagos = pagos
  }
}

// ---------- Paso 9: tarjetas (v1 de junio) ----------

function parsearPagoTarjeta(t: Registro): { nombre: string; mes: Mes } | null {
  if (t.categoria !== 'deuda' || typeof t.descripcion !== 'string') return null
  const r = RE_PAGO_TARJETA.exec(t.descripcion)
  if (!r) return null
  const indice = MESES_ES.indexOf((r[2] ?? '').toLowerCase())
  if (indice < 0) return null
  const mes = `${r[3]}-${String(indice + 1).padStart(2, '0')}`
  return esMesValido(mes) ? { nombre: (r[1] ?? '').trim(), mes } : null
}

function enlazarPagosTarjeta(
  transacciones: Registro[],
  movimientos: MovimientoV2[],
  itemsTarjeta: { item: Registro; mov: MovimientoV2 }[],
  tarjetas: TarjetaV2[],
) {
  const porId = new Map(movimientos.map((m) => [m.id, m]))
  for (const t of transacciones) {
    const pago = parsearPagoTarjeta(t)
    const mov = porId.get(idDe(t.id) ?? '')
    if (!pago || !mov) continue
    mov.liquidaTarjeta = pago.mes
    mov.tarjetaId = tarjetas.find((tj) => tj.nombre.trim() === pago.nombre)?.id ?? null
    if (mov.tarjetaId === null) continue
    for (const { item, mov: gasto } of itemsTarjeta) {
      if (
        item.pagado === true &&
        gasto.pagadoCon === null &&
        gasto.tarjetaId === mov.tarjetaId &&
        mesDe(gasto.fecha) === pago.mes
      ) {
        gasto.pagadoCon = mov.id
      }
    }
  }
  for (const { item, mov } of itemsTarjeta) {
    if (item.pagado === true && mov.pagadoCon === null) mov.pagadoCon = 'v1'
  }
}

function mapearItemTarjeta(g: Registro, ahora: Date): MovimientoV2 {
  const mov = mapearMovimiento({ ...g, tipo: 'gasto' }, ahora)
  return { ...mov, metodoPago: 'tc', tarjetaId: idDe(g.tcId) }
}

function migrarPresupuesto(p: Registro | null): PresupuestoV2[] {
  if (!p) return []
  const sumas = new Map<CategoriaPresupuestoV2, number>()
  for (const [catV1, monto] of Object.entries(p)) {
    const cat: CategoriaGastoV2 = mapearCategoriaV1(catV1)
    if (cat === 'ahorro') continue // ahorro no tiene presupuesto
    sumas.set(cat, (sumas.get(cat) ?? 0) + num(monto))
  }
  return CATEGORIAS_PRESUPUESTO_V2.filter((c) => (sumas.get(c) ?? 0) > 0).map((c) => ({
    categoria: c,
    montoMensual: sumas.get(c) ?? 0,
  }))
}

// ---------- Orquestación ----------

export function migrarDesdeV1(datos: DatosV1, ahora: Date, avisos: string[] = []): AlmacenV2 {
  // (1) quitar demo
  const transacciones = coleccion(datos, 'fc_transacciones', avisos).filter(
    (t) => !esTransaccionDemo(t),
  )
  const todasDeudasV1 = coleccion(datos, 'fc_deudas', avisos)
  const deudasDemoQuitadas = new Set(todasDeudasV1.filter(esDeudaDemo).map((d) => idDe(d.id) ?? ''))
  const deudasV1 = todasDeudasV1.filter((d) => !esDeudaDemo(d))
  const metasV1 = coleccion(datos, 'fc_metas', avisos).filter((m) => !esMetaDemo(m))
  const fijosV1 = coleccion(datos, 'fc_gastos_fijos', avisos)
  const itemsV1 = coleccion(datos, 'fc_gastos_tarjeta', avisos)
  const tarjetasV1 = coleccion(datos, 'fc_tarjetas', avisos)
  const configV1 = objeto(datos, 'fc_config', avisos)
  const presupuestoV1 = objeto(datos, 'fc_presupuesto', avisos)

  // (3) mapear colecciones
  const movimientos = transacciones.map((t) => mapearMovimiento(t, ahora))
  const deudas = deudasV1.map((d) => mapearDeuda(d, ahora))
  const tarjetas = tarjetasV1.map(mapearTarjeta)
  const deudaPorId = new Map(deudas.map((d) => [d.id, d]))

  // (5) fijos: desde = mes de migración − 1, hasta = null
  const desde = sumarMeses(mesActual(ahora), -1)
  const montoV1 = new Map<string, number>()
  const fijos: FijoV1[] = fijosV1.map((f) => {
    const origen = f.tipo === 'deuda' ? 'deuda' : 'manual'
    const id = idDe(f.id) ?? ''
    montoV1.set(id, num(f.monto))
    // La v1 agregaba el mes al tildarlo (orden de clic, con repetidos tras tildar/destildar):
    // se ordena cronológicamente y sin duplicados antes de enlazar.
    const meses = Array.isArray(f.pagos)
      ? [...new Set(f.pagos.filter((p): p is Mes => typeof p === 'string' && esMesValido(p)))].sort(
          compararMes,
        )
      : []
    return {
      demo: esFijoDemo(f, deudasDemoQuitadas),
      meses,
      fijo: {
        id,
        nombre: texto(f.nombre),
        monto: num(f.monto),
        categoria: origen === 'deuda' ? 'deuda' : mapearCategoriaV1(f.categoria),
        origen,
        deudaId: idDe(f.deudaId),
        desde,
        hasta: null,
        pagos: [],
      },
    }
  })

  // (4) enlace pagos ↔ movimientos (con el monto v1 del fijo, antes de sumar cuotaManejo)
  enlazarPagosFijos(fijos, movimientos, montoV1)

  // (2) quitar fijos de deudas demo y los movimientos enlazados a ellos
  const idsFijosDemo = new Set(fijos.filter((f) => f.demo).map((f) => f.fijo.id))
  const movimientosReales = movimientos.filter(
    (m) => m.fijoId === null || !idsFijosDemo.has(m.fijoId),
  )
  const fijosConDemo = fijos.filter((f) => !f.demo).map((f) => f.fijo)

  // Fijos de deuda huérfanos (su deuda no está en fc_deudas): no se podrían tildar ni borrar.
  // Se quitan y sus pagos quedan como gastos sueltos (como sincronizarFijosConDeudas).
  const huerfanos = new Set<string>()
  for (const f of fijosConDemo) {
    if (f.origen !== 'deuda' || (f.deudaId !== null && deudaPorId.has(f.deudaId))) continue
    huerfanos.add(f.id)
    avisos.push(
      `Se quitó el fijo "${f.nombre}" porque su deuda ya no existe; sus pagos quedan como gastos`,
    )
  }
  for (const m of movimientosReales) {
    if (m.fijoId === null || !huerfanos.has(m.fijoId)) continue
    m.fijoId = null
    m.deudaId = null
  }
  const fijosReales = fijosConDemo.filter((f) => !huerfanos.has(f.id))

  // (9) cuotaManejo: fijo de deuda = cuotaMensual + cuotaManejo. Las cuotas v1 enlazadas
  // quedan con abonoCapital = null: en la v1 el fijo era solo cuotaMensual (todo capital) y el
  // selector usa abonoCapital ?? monto.
  for (const f of fijosReales) {
    const deuda = f.deudaId ? deudaPorId.get(f.deudaId) : undefined
    if (f.origen !== 'deuda' || !deuda) continue
    f.monto = deuda.cuotaMensual + deuda.cuotaManejo
  }

  // (9) gastos de tarjeta y "Pago tarjeta"
  const itemsTarjeta = itemsV1.map((item) => ({ item, mov: mapearItemTarjeta(item, ahora) }))
  enlazarPagosTarjeta(transacciones, movimientosReales, itemsTarjeta, tarjetas)

  // (7) metas (aportes contados sobre los movimientos reales de fc_transacciones)
  const metas = metasV1.map((m, i) => mapearMeta(m, movimientosReales, i))

  return {
    version: 2,
    movimientos: [...movimientosReales, ...itemsTarjeta.map((x) => x.mov)],
    fijos: fijosReales,
    deudas,
    metas,
    tarjetas,
    presupuestos: migrarPresupuesto(presupuestoV1), // (9)
    config: mapearConfig(configV1, datos), // (8)
  }
}

// ---------- v2 → v3 (spec v2.1 §5.2) ----------

// ---------- Almacén v3 congelado (v4 sin pagosTarjeta ni corteTarjeta) ----------

// Almacén v4 congelado (el de la v2.2): v5 sin listas y con Fijo, Pago y Config de entonces.
export type PagoV4 = Omit<Pago, 'automatico'>
export type FijoV4 = Omit<
  Fijo,
  'automatico' | 'dia' | 'automaticoDesde' | 'omitidos' | 'pagos'
> & { pagos: PagoV4[] }
export type ConfigV4 = Omit<Config, 'modo'>
export type AlmacenV4 = Omit<DatosLista, 'fijos'> & {
  version: 4
  fijos: FijoV4[]
  config: ConfigV4
}

export type AlmacenV3 = Omit<AlmacenV4, 'version' | 'pagosTarjeta' | 'corteTarjeta'> & {
  version: 3
}

// Forma mínima de un almacén v3 (no valida cada registro).
export function esAlmacenV3(x: unknown): x is AlmacenV3 {
  if (!esRegistro(x) || x.version !== 3 || !esRegistro(x.config)) return false
  const colecciones = ['movimientos', 'fijos', 'deudas', 'metas', 'tarjetas', 'categorias']
  return colecciones.every((k) => Array.isArray(x[k]))
}

// Id v2 → id de categoría inicial; un valor fuera de las cuatro (no debería) va a 'varios'.
function categoriaIdV3(cat: string): { id: string; desconocida: boolean } {
  return CATEGORIAS_V2.includes(cat)
    ? { id: cat, desconocida: false }
    : { id: 'varios', desconocida: true }
}

export function migrarV2aV3(a: AlmacenV2, avisos: string[]): AlmacenV3 {
  const presupuestoDe = (c: string): number | null => {
    const p = a.presupuestos.find((x) => x.categoria === c)
    return p && p.montoMensual > 0 ? p.montoMensual : null
  }
  const categorias = categoriasIniciales().map((c) =>
    c.id === 'ahorro' ? c : { ...c, presupuesto: presupuestoDe(c.id) },
  )

  let desconocidas = 0
  const movimientos: Movimiento[] = a.movimientos.map(({ categoria, ...resto }) => {
    if (categoria === null) return { ...resto, categoriaId: null }
    const { id, desconocida } = categoriaIdV3(categoria)
    if (desconocida) desconocidas++
    return { ...resto, categoriaId: id }
  })
  if (desconocidas === 1) avisos.push('1 movimiento con categoría desconocida pasó a Varios')
  if (desconocidas > 1) {
    avisos.push(`${desconocidas} movimientos con categoría desconocida pasaron a Varios`)
  }

  const fijos: FijoV4[] = a.fijos.map(({ categoria, pagos, ...resto }) => ({
    ...resto,
    categoriaId: categoriaIdV3(categoria).id,
    pagos: pagos.map((p) => ({ ...p })),
  }))

  return {
    version: 3,
    movimientos,
    fijos,
    deudas: a.deudas.map((d) => ({ ...d })),
    metas: a.metas.map((m) => ({ ...m })),
    tarjetas: a.tarjetas.map((t) => ({ ...t })),
    categorias,
    avisosDisparados: {},
    config: { ...a.config, avisosPorDefecto: [80, 100], sonidoAvisos: true, tema: 'oscuro' },
  }
}

// Corte de la regla nueva de tarjeta: el primer mes posterior a todo lo ya liquidado, y nunca
// antes del mes actual. Así ningún mes con datos cambia de cifras al migrar.
export function calcularCorteTarjeta(
  movimientos: Pick<Movimiento, 'liquidaTarjeta'>[],
  ahora: Date,
): Mes {
  let corte = mesActual(ahora)
  for (const m of movimientos) {
    if (m.liquidaTarjeta === null) continue
    const siguiente = sumarMeses(m.liquidaTarjeta, 1)
    if (compararMes(siguiente, corte) > 0) corte = siguiente
  }
  return corte
}

// v3 → v4: solo añade los dos campos nuevos; no toca ningún movimiento.
export function migrarV3aV4(a: AlmacenV3, ahora: Date): AlmacenV4 {
  return {
    ...a,
    version: 4,
    pagosTarjeta: [],
    corteTarjeta: calcularCorteTarjeta(a.movimientos, ahora),
  }
}

// Cadena v1 → v2 → v3 → v4; la carga inicial y "Rehacer migración" la continúan con migrarV4aV5.
export function migrarCompleto(datos: DatosV1, ahora: Date, avisos: string[] = []): AlmacenV4 {
  return migrarV3aV4(migrarV2aV3(migrarDesdeV1(datos, ahora, avisos), avisos), ahora)
}

// ---------- v4 → v5 (spec v2.3 §5) ----------

// Forma mínima de un almacén v4 (spec v2.2): las siete colecciones, corteTarjeta y config.
export function esAlmacenV4(x: unknown): x is AlmacenV4 {
  if (!esRegistro(x) || x.version !== 4 || !esRegistro(x.config)) return false
  const colecciones = [
    'movimientos',
    'fijos',
    'deudas',
    'metas',
    'tarjetas',
    'categorias',
    'pagosTarjeta',
  ]
  return (
    colecciones.every((k) => Array.isArray(x[k])) &&
    typeof x.corteTarjeta === 'string' &&
    esMesValido(x.corteTarjeta) &&
    esRegistro(x.avisosDisparados)
  )
}

// Fecha de creación de la lista migrada: el instante dado o, sin él, el primer movimiento (puro).
function creadaEnDe(a: AlmacenV4, ahora: Date | undefined): string {
  if (ahora !== undefined) return ahora.toISOString()
  let primero = ''
  for (const m of a.movimientos) {
    if (typeof m.creadoEn === 'string' && (primero === '' || m.creadoEn < primero)) {
      primero = m.creadoEn
    }
  }
  return primero === '' ? '1970-01-01T00:00:00.000Z' : primero
}

// v4 → v5: una sola lista "Personal" con todos los datos; usuario existente → modo avanzada.
// Pura e idempotente: no muta la entrada y la misma entrada da siempre el mismo resultado.
export function migrarV4aV5(a: AlmacenV4, ahora?: Date): AlmacenArchivo {
  const { version: _version, config, fijos, ...datos } = a
  void _version
  return {
    version: 5,
    listas: [
      { id: LISTA_PERSONAL, nombre: 'Personal', icono: 'user', creadaEn: creadaEnDe(a, ahora) },
    ],
    listaActiva: LISTA_PERSONAL,
    datos: {
      [LISTA_PERSONAL]: {
        ...datos,
        fijos: fijos.map((f) => ({
          ...f,
          pagos: f.pagos.map((p) => ({ ...p, automatico: false })),
          automatico: false,
          dia: null,
          automaticoDesde: null,
          omitidos: [],
        })),
      },
    },
    config: { ...config, modo: 'avanzada' },
  }
}

export function esPagoTarjeta(e: unknown): e is PagoTarjeta {
  return (
    esRegistro(e) &&
    typeof e.id === 'string' &&
    typeof e.tarjetaId === 'string' &&
    typeof e.mes === 'string' &&
    typeof e.fecha === 'string'
  )
}

const COLECCIONES_LISTA = ['movimientos', 'fijos', 'deudas', 'metas', 'tarjetas', 'categorias']

function esDatosLista(x: unknown): x is DatosLista {
  if (!esRegistro(x)) return false
  for (const k of COLECCIONES_LISTA) {
    const v = x[k]
    if (!Array.isArray(v) || !v.every((e) => esRegistro(e) && typeof e.id === 'string')) {
      return false
    }
  }
  const fijosOk = (x.fijos as Registro[]).every(
    (f) => typeof f.automatico === 'boolean' && Array.isArray(f.omitidos) && Array.isArray(f.pagos),
  )
  return (
    fijosOk &&
    esRegistro(x.avisosDisparados) &&
    Array.isArray(x.pagosTarjeta) &&
    x.pagosTarjeta.every(esPagoTarjeta) &&
    typeof x.corteTarjeta === 'string' &&
    esMesValido(x.corteTarjeta)
  )
}

// Valida lo que se lee de fc_v2: listas, datos completos de cada una (las 9 colecciones,
// pagosTarjeta y corteTarjeta incluidos) y config con su modo.
export function esAlmacenArchivoV5(x: unknown): x is AlmacenArchivo {
  if (!esRegistro(x) || x.version !== 5 || !esRegistro(x.config)) return false
  if (x.config.modo !== 'simple' && x.config.modo !== 'avanzada') return false
  const { listas, listaActiva, datos } = x
  if (!Array.isArray(listas) || listas.length === 0 || typeof listaActiva !== 'string') return false
  if (!esRegistro(datos)) return false
  const ids = new Set<string>()
  for (const l of listas) {
    if (
      !esRegistro(l) ||
      typeof l.id !== 'string' ||
      typeof l.nombre !== 'string' ||
      typeof l.icono !== 'string' ||
      typeof l.creadaEn !== 'string' ||
      ids.has(l.id)
    ) {
      return false
    }
    ids.add(l.id)
  }
  if (!ids.has(listaActiva)) return false
  return [...ids].every((id) => esDatosLista(datos[id]))
}
