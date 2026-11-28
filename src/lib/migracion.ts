// Migración v1 (claves fc_* en localStorage) → almacén v2 (spec §5.2).
// Pura y determinista: no genera ids ni lee el reloj; todos los ids vienen de la v1.
// No importa código v1: los literales de la demo están copiados en SEMILLA_V1.
import { CATEGORIAS_PRESUPUESTO, esCategoriaPresupuesto, mapearCategoriaV1 } from './categorias'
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
import { almacenVacio } from './tipos'
import type {
  Almacen,
  CategoriaGasto,
  CategoriaPresupuesto,
  Config,
  Deuda,
  EstrategiaDeuda,
  FrecuenciaAhorro,
  Fijo,
  Meta,
  Movimiento,
  Pago,
  Tarjeta,
  TipoDeuda,
} from './tipos'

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

function mapearMovimiento(t: Registro, ahora: Date): Movimiento {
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

function mapearDeuda(d: Registro, ahora: Date): Deuda {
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

function mapearMeta(m: Registro, movimientos: Movimiento[], indice: number): Meta {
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

function mapearTarjeta(t: Registro): Tarjeta {
  return { id: idDe(t.id) ?? '', nombre: texto(t.nombre) }
}

function mapearConfig(c: Registro | null, datos: DatosV1): Config {
  const base = almacenVacio().config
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
  fijo: Fijo
  meses: Mes[]
  demo: boolean
}

// Para cada pago M busca el primer movimiento (por fecha) sin enlazar con mismo nombre,
// monto y categoría mapeada, y fecha en M o M+1. Fija mes = M, fijoId, deudaId.
function enlazarPagosFijos(
  fijos: FijoV1[],
  movimientos: Movimiento[],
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
    const pagos: Pago[] = []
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
  movimientos: Movimiento[],
  itemsTarjeta: { item: Registro; mov: Movimiento }[],
  tarjetas: Tarjeta[],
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

function mapearItemTarjeta(g: Registro, ahora: Date): Movimiento {
  const mov = mapearMovimiento({ ...g, tipo: 'gasto' }, ahora)
  return { ...mov, metodoPago: 'tc', tarjetaId: idDe(g.tcId) }
}

function migrarPresupuesto(p: Registro | null): Almacen['presupuestos'] {
  if (!p) return []
  const sumas = new Map<CategoriaPresupuesto, number>()
  for (const [catV1, monto] of Object.entries(p)) {
    const cat: CategoriaGasto = mapearCategoriaV1(catV1)
    if (!esCategoriaPresupuesto(cat)) continue // ahorro no tiene presupuesto
    sumas.set(cat, (sumas.get(cat) ?? 0) + num(monto))
  }
  return CATEGORIAS_PRESUPUESTO.filter((c) => (sumas.get(c) ?? 0) > 0).map((c) => ({
    categoria: c,
    montoMensual: sumas.get(c) ?? 0,
  }))
}

// ---------- Orquestación ----------

export function migrarDesdeV1(datos: DatosV1, ahora: Date, avisos: string[] = []): Almacen {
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
    ...almacenVacio(),
    movimientos: [...movimientosReales, ...itemsTarjeta.map((x) => x.mov)],
    fijos: fijosReales,
    deudas,
    metas,
    tarjetas,
    presupuestos: migrarPresupuesto(presupuestoV1), // (9)
    config: mapearConfig(configV1, datos), // (8)
  }
}
