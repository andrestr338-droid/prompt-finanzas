// Tipos del almacén v2 (spec §5.2). Dinero en pesos enteros; ids con crypto.randomUUID().
import type { Fecha, Mes } from './fechas'

// Cuatro categorías, las cuatro elegibles en el formulario. Las cuotas de deuda y los
// pagos de tarjeta llevan 'deuda' automáticamente. Los ingresos no llevan categoría.
export type CategoriaGasto = 'varios' | 'casa' | 'ahorro' | 'deuda'
export type CategoriaElegible = CategoriaGasto
// 'ahorro' no tiene presupuesto (ahorrar no es un tope)
export type CategoriaPresupuesto = 'varios' | 'casa' | 'deuda'

export type TipoDeuda = 'tarjeta' | 'bancario' | 'personal' | 'hipotecario' | 'vehiculo' | 'otro'
export type EstrategiaDeuda = 'nieve' | 'avalancha'
export type FrecuenciaAhorro = 'mensual' | 'quincenal' | 'semanal'
export type MetodoPago = 'efectivo' | 'tc'

export interface Movimiento {
  id: string
  tipo: 'gasto' | 'ingreso'
  monto: number
  categoria: CategoriaGasto | null // null en ingresos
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
  categoria: CategoriaGasto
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

export interface Presupuesto {
  categoria: CategoriaPresupuesto
  montoMensual: number // mismo valor cada mes hasta que se cambie
}

export interface Config {
  nombreUsuario: string
  ingresoMensualRef: number
  estrategiaDeuda: EstrategiaDeuda
  onboardingCompleto: boolean
  bannerInstalarCerrado: boolean
  notificacionesPresupuesto: boolean // el usuario activó el toggle en Ajustes
}

export const VERSION_ALMACEN = 2 as const

export interface Almacen {
  version: typeof VERSION_ALMACEN
  movimientos: Movimiento[]
  fijos: Fijo[]
  deudas: Deuda[]
  metas: Meta[]
  tarjetas: Tarjeta[]
  presupuestos: Presupuesto[]
  config: Config
}

export function almacenVacio(): Almacen {
  return {
    version: VERSION_ALMACEN,
    movimientos: [],
    fijos: [],
    deudas: [],
    metas: [],
    tarjetas: [],
    presupuestos: [],
    config: {
      nombreUsuario: '',
      ingresoMensualRef: 0,
      estrategiaDeuda: 'nieve',
      onboardingCompleto: false,
      bannerInstalarCerrado: false,
      notificacionesPresupuesto: false,
    },
  }
}
