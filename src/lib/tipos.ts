// Tipos del almacén v4 (spec v2.2; v3 en spec v2.1 §5.1). Dinero en pesos enteros; ids con crypto.randomUUID().
// Ciclo con categorias.ts: seguro, categoriasIniciales solo se llama dentro de almacenVacio().
import { categoriasIniciales } from './categorias'
import { type Fecha, type Mes, mesActual } from './fechas'

// Categorías libres (spec v2.1 §5.1): entidades del usuario con presupuesto y avisos propios.
export type ColorCategoria = 'gris' | 'amarillo' | 'durazno' | 'rosa' | 'menta' | 'azul' | 'cian'
export type PorcentajeAviso = 50 | 70 | 80 | 90 | 100
export const PORCENTAJES_AVISO: readonly PorcentajeAviso[] = [50, 70, 80, 90, 100]

export interface Categoria {
  id: string // 'varios' | 'ahorro' | 'deuda' | 'casa' las migradas; UUID las nuevas
  nombre: string // 1-24 caracteres, sin espacios en los extremos, único sin distinguir mayúsculas
  icono: string // clave de ICONOS_CATEGORIA (lucide, nunca emoji)
  color: ColorCategoria
  presupuesto: number | null // pesos enteros > 0, o null = sin presupuesto
  avisos: PorcentajeAviso[] // ascendente, sin repetidos; ignorados si presupuesto === null
  sistema: 'varios' | 'ahorro' | 'deuda' | null // las de sistema no se eliminan
  orden: number // posición en listas y chips (0..n)
}

export type TipoDeuda = 'tarjeta' | 'bancario' | 'personal' | 'hipotecario' | 'vehiculo' | 'otro'
export type EstrategiaDeuda = 'nieve' | 'avalancha'
export type FrecuenciaAhorro = 'mensual' | 'quincenal' | 'semanal'
export type MetodoPago = 'efectivo' | 'tc'

export interface Movimiento {
  id: string
  tipo: 'gasto' | 'ingreso'
  monto: number
  categoriaId: string | null // null en ingresos
  descripcion: string // '' permitido
  fecha: Fecha // cuándo se pagó / recibió
  mes: Mes // a qué mes pertenece (por defecto el de fecha)
  metodoPago: MetodoPago // gastos; ingresos siempre 'efectivo'
  tarjetaId: string | null // tc: tarjeta de la compra; pago de tarjeta: tarjeta pagada
  pagadoCon: string | null // solo tc: id del "Pago tarjeta" que lo liquidó; null = pendiente; 'v1' = pagado en v1 sin enlace
  liquidaTarjeta: Mes | null // solo en "Pago tarjeta": mes de tarjeta que liquida
  abonoCapital: number | null // solo cuotas de deuda: parte que baja el saldo (monto − cuotaManejo)
  tipoIngreso: 'fijo' | 'variable' | null
  fuente: string | null
  fijoId: string | null // creado al tildar un fijo
  deudaId: string | null // cuota de deuda (vía fijo)
  metaId: string | null // aporte a una meta
  creadoEn: string // ISO completo, solo para ordenar/depurar
}

export interface Pago {
  mes: Mes
  movimientoId: string | null
  fecha: Fecha
}

export interface Fijo {
  id: string
  nombre: string
  monto: number
  categoriaId: string
  origen: 'manual' | 'deuda'
  deudaId: string | null
  desde: Mes // primer mes en que aplica
  hasta: Mes | null // último mes (null = sigue vigente)
  pagos: Pago[]
}

// saldoActual es DERIVADO (selector, no campo).
export interface Deuda {
  id: string
  nombre: string
  tipo: TipoDeuda
  saldoTotal: number // saldo original informativo
  saldoRegistrado: number // lo que el usuario escribió la última vez
  saldoRegistradoEn: string // ISO completo de esa edición
  tasaInteres: number // % mensual, decimal permitido
  cuotaMensual: number // parte que baja el saldo
  cuotaManejo: number // solo tarjetas: se paga cada mes, NO baja el saldo; 0 si no aplica
  fechaInicio: Fecha
  notas: string
}

// montoActual es DERIVADO (suma de aportes + montoInicial), no se guarda.
export interface Meta {
  id: string
  nombre: string
  icono: string // nombre de icono de línea (ver DESIGN.md)
  montoObjetivo: number
  montoInicial: number // "ya tengo ahorrado" al crearla
  frecuenciaAhorro: FrecuenciaAhorro
  aporteMensual: number
  fechaLimite: Fecha | null
  prioridad: number
}

export interface Tarjeta {
  id: string
  nombre: string
}

export interface Config {
  nombreUsuario: string
  ingresoMensualRef: number
  estrategiaDeuda: EstrategiaDeuda
  onboardingCompleto: boolean
  bannerInstalarCerrado: boolean
  notificacionesPresupuesto: boolean // el usuario activó el toggle en Ajustes
  avisosPorDefecto: PorcentajeAviso[] // avisos que reciben las categorías nuevas
  sonidoAvisos: boolean
  tema: 'oscuro' | 'claro' | 'auto'
}

// Marca de "tarjeta pagada" de un mes (v4): vale para los meses desde corteTarjeta.
export interface PagoTarjeta {
  id: string
  tarjetaId: string
  mes: Mes
  fecha: Fecha
}

export const VERSION_ALMACEN = 4 as const

export interface Almacen {
  version: typeof VERSION_ALMACEN
  movimientos: Movimiento[]
  fijos: Fijo[]
  deudas: Deuda[]
  metas: Meta[]
  tarjetas: Tarjeta[]
  categorias: Categoria[]
  avisosDisparados: Record<Mes, Record<string, PorcentajeAviso[]>> // porcentajes ya avisados, por mes y categoría
  pagosTarjeta: PagoTarjeta[]
  corteTarjeta: Mes // desde este mes la tarjeta cuenta el día de la compra; antes, al pagarla
  config: Config
}

export function almacenVacio(ahora: Date = new Date()): Almacen {
  return {
    version: VERSION_ALMACEN,
    movimientos: [],
    fijos: [],
    deudas: [],
    metas: [],
    tarjetas: [],
    categorias: categoriasIniciales(),
    avisosDisparados: {},
    pagosTarjeta: [],
    corteTarjeta: mesActual(ahora),
    config: {
      nombreUsuario: '',
      ingresoMensualRef: 0,
      estrategiaDeuda: 'nieve',
      onboardingCompleto: false,
      bannerInstalarCerrado: false,
      notificacionesPresupuesto: false,
      avisosPorDefecto: [80, 100],
      sonidoAvisos: true,
      tema: 'oscuro',
    },
  }
}
